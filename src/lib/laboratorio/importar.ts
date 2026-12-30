import type { Prisma } from "@prisma/client"
import { claveProveedor, LabError } from "./calculos"
import { leerExcelOriginal } from "./importar-original"

type Fila = Record<string, string | number | boolean | null>
type FilaOrigen = { fila: number; datos: Fila }
const limpio = (v: unknown) => v == null ? "" : String(v).trim()
const codigo = (v: unknown) => {
    const s = limpio(v)
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(s)) throw new LabError("Hay un código de Excel inválido o vacío.")
    return s
}
const nombre = (v: unknown) => {
    const s = limpio(v)
    if (!s || s.length > 300) throw new LabError("Hay un nombre de Excel vacío o demasiado largo.")
    return s
}
const valor = (v: unknown) => {
    if (v == null || v === "") return null
    const n = Number(v)
    if (!Number.isFinite(n) || n < 0 || n >= 1e12) throw new LabError("Hay una cantidad o un importe de Excel inválido.")
    return n
}
const redondear = (v: unknown, scale: number) => {
    const n = valor(v)
    return n === null ? null : n.toFixed(scale)
}
function fecha(v: unknown) {
    const s = limpio(v).slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new LabError("Hay una fecha de compra inválida.")
    const d = new Date(s + "T00:00:00Z")
    if (!Number.isFinite(+d) || d.toISOString().slice(0, 10) !== s) throw new LabError("Hay una fecha de compra inválida.")
    return d
}
// Bound both compressed size and declared expanded size before asking ExcelJS to unpack it.
export function validarZip(buffer: Buffer) {
    if (buffer.length > 4_000_000 || buffer.length < 22) throw new LabError("El Excel debe pesar menos de 4 MB.")
    let end = -1
    for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
        if (buffer.readUInt32LE(i) === 0x06054b50 && i + 22 + buffer.readUInt16LE(i + 20) === buffer.length) { end = i; break }
    }
    if (end < 0 || buffer.readUInt16LE(end + 4) !== 0 || buffer.readUInt16LE(end + 6) !== 0) throw new LabError("El archivo no es un Excel XLSX válido.")
    const n = buffer.readUInt16LE(end + 10)
    let pos = buffer.readUInt32LE(end + 16), total = 0
    if (n > 2500 || pos >= end) throw new LabError("El Excel contiene demasiados archivos.")
    for (let j = 0; j < n; j++) {
        if (pos + 46 > end || buffer.readUInt32LE(pos) !== 0x02014b50) throw new LabError("El archivo Excel está dañado.")
        total += buffer.readUInt32LE(pos + 24)
        if (total > 80_000_000) throw new LabError("El Excel descomprimido supera el límite permitido.")
        pos += 46 + buffer.readUInt16LE(pos + 28) + buffer.readUInt16LE(pos + 30) + buffer.readUInt16LE(pos + 32)
    }
    if (pos !== end) throw new LabError("El archivo Excel está dañado.")
}
export async function leerExcel(buffer: Buffer) {
    validarZip(buffer)
    const ExcelJS = await import("exceljs")
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0])
    if (workbook.getWorksheet("COMPRA DROGAS") && workbook.getWorksheet("COMPRA ENVASES")) return leerExcelOriginal(workbook)
    function hoja(name: string, keys: string[]) {
        const sheet = workbook.getWorksheet(name)
        if (!sheet || sheet.rowCount > 5000 || sheet.columnCount > 80) throw new LabError(`No se encontró la hoja ${name} o excede el límite de filas.`)
        const headers = new Map<number, string>()
        sheet.getRow(3).eachCell((cell, i) => headers.set(i, cell.text.trim()))
        if (!keys.every(k => [...headers.values()].includes(k))) throw new LabError(`La hoja ${name} no tiene las columnas esperadas.`)
        const rows: FilaOrigen[] = []
        const primerCol = [...headers].find(([, k]) => k === keys[0])![0]
        for (let i = 4; i <= sheet.rowCount; i++) {
            const row = sheet.getRow(i)
            if (!limpio(row.getCell(primerCol).text)) continue
            const datos: Fila = {}
            for (const [j, key] of headers) {
                if (!key || key.length > 100) continue
                const v = row.getCell(j).value
                const result = v && typeof v === "object" && "result" in v ? v.result : v
                datos[key] = result == null ? null : result instanceof Date ? result.toISOString() : typeof result === "number" || typeof result === "boolean" || typeof result === "string" ? result : typeof v === "object" && v && "formula" in v ? null : row.getCell(j).text
                if (typeof datos[key] === "string" && (datos[key] as string).length > 5000) throw new LabError("Hay una celda demasiado larga.")
            }
            rows.push({ fila: i, datos })
        }
        return rows
    }
    const insumos: Prisma.LabInsumoCreateManyInput[] = hoja("Insumos", ["ID", "Insumo", "Cantidad", "Unitario", "Origen"]).map(({ datos: d, fila }) => ({
        codigo: codigo(d.ID), nombre: nombre(d.Insumo),
        tipo: d.Origen === "Envases" ? "ENVASE" : d.Origen === "Drogas" ? "MATERIA_PRIMA" : "OTRO",
        // The source does NOT specify a per-item unit for the purchase denominator.
        unidad: null, stock: null, minimo: null, referenciaExcel: redondear(d.Unitario, 8), cantidadExcel: redondear(d.Cantidad, 6),
        notas: limpio(d.Notas) || null, origen: { fila, datos: d }
    }))
    const formulas: Prisma.LabFormulaCreateManyInput[] = hoja("Fórmulas", ["ID", "Formula", "Lote", "Unidad", "Esperados"]).map(({ datos: d, fila }) => ({
        codigo: codigo(d.ID), nombre: nombre(d.Formula), lote: redondear(d.Lote, 6), unidad: limpio(d.Unidad) || null,
        esperados: valor(d.Esperados), notas: limpio(d.Notas) || null, revisada: false, origen: { fila, datos: d }
    }))
    const ids = <T extends {codigo: string}>(rows: T[], label: string) => {
        const set = new Set(rows.map(r => r.codigo))
        if (set.size !== rows.length || !set.size) throw new LabError(`${label}: códigos repetidos o sin registros.`)
        return set
    }
    const iIds = ids(insumos, "Insumos"), fIds = ids(formulas, "Fórmulas")
    const ref = (v: unknown, set: Set<string>, required = false) => {
        if (!limpio(v) && !required) return null
        const s = codigo(v)
        if (!set.has(s)) throw new LabError(`El código ${s} apunta a una ficha inexistente.`)
        return s
    }
    const componentes: Prisma.LabComponenteCreateManyInput[] = hoja("Detalle", ["Formula", "Insumo", "Modo", "Cantidad", "Tipo"]).map(({ datos: d, fila }) => ({
        formulaCodigo: ref(d.Formula, fIds, true)!, insumoCodigo: ref(d.Insumo, iIds), nombreReferencia: limpio(d.Nombre) || null,
        tipo: limpio(d.Tipo) || "Insumo", modo: limpio(d.Modo) || "Referencia", cantidad: redondear(d.Cantidad, 6), validado: false,
        notas: limpio(d.Notas) || null, origen: { fila, datos: d }
    }))
    const proveedores = new Map<string, { clave: string; nombre: string }>()
    const compras = hoja("Compras", ["Insumo", "Fecha", "Importe", "Proveedor"]).map(({ datos: d, fila }) => {
        const insumoCodigo = ref(d.Insumo, iIds, true)!
        const proveedor = limpio(d.Proveedor)
        // Packaging rows use the article number in the supplier column; never fabricate a supplier.
        const clave = proveedor && /\p{L}/u.test(proveedor) ? claveProveedor(proveedor) : null
        if (clave && !proveedores.has(clave)) proveedores.set(clave, { clave, nombre: proveedor })
        const importe = redondear(d.Importe, 2)
        if (importe == null) throw new LabError("Hay una compra sin importe.")
        return { insumoCodigo, claveProveedor: clave, fecha: fecha(d.Fecha), importe,
            cantidad: insumos.find(i => i.codigo === insumoCodigo)?.cantidadExcel ?? null,
            historica: true, origen: { fila, datos: d } }
    })
    const envaseRows = hoja("Envases", ["ID", "Costo", "PiezaA", "PiezaB", "PiezaC"])
    const envases: Prisma.LabEnvaseCreateManyInput[] = envaseRows.map(({ datos: d, fila }) => ({
        codigo: codigo(d.ID), nombre: limpio(d.NombreA) || codigo(d.ID), notas: limpio(d.Notas) || null,
        referenciaExcel: redondear(d.Costo, 2), origen: { fila, datos: d }
    }))
    const eIds = ids(envases, "Envases")
    const piezas: Prisma.LabEnvasePiezaCreateManyInput[] = envaseRows.flatMap(({ datos: d }) =>
        ["PiezaA", "PiezaB", "PiezaC"].filter(k => limpio(d[k])).map(k => ({
            envaseCodigo: codigo(d.ID), insumoCodigo: ref(d[k], iIds, true)!, cantidad: 1, validado: false
        })))
    const presentaciones: Prisma.LabPresentacionCreateManyInput[] = hoja("Catálogo", ["ID", "Producto", "Variante", "Final", "Formula", "Envase", "Conocido", "Estado"]).map(({ datos: d, fila }) => ({
        codigo: codigo(d.ID), nombre: nombre(d.Producto), variante: limpio(d.Variante) || null, cantidad: redondear(d.Final, 6),
        unidad: limpio(d.Unidad) || null, formulaCodigo: ref(d.Formula, fIds), envaseCodigo: ref(d.Envase, eIds),
        referenciaExcel: redondear(d.Conocido, 2), estadoExcel: limpio(d.Estado) || null, notas: limpio(d.Observaciones) || null, origen: { fila, datos: d }
    }))
    const pIds = ids(presentaciones, "Catálogo")
    const kits: Prisma.LabKitPiezaCreateManyInput[] = hoja("Kits", ["Kit", "Producto", "Unidades"]).map(({ datos: d, fila }) => ({
        kitCodigo: ref(d.Kit, pIds, true)!, piezaCodigo: ref(d.Producto, pIds, true)!, cantidad: redondear(d.Unidades, 6) ?? "1", origen: { fila, datos: d }
    }))
    return { insumos, formulas, componentes, proveedores: [...proveedores.values()], compras, envases, piezas, presentaciones, kits }
}
export type Importacion = Awaited<ReturnType<typeof leerExcel>>
export function resumenImportacion(data: Importacion) {
    return { insumos: data.insumos.length, proveedores: data.proveedores.length, compras: data.compras.length, formulas: data.formulas.length, componentes: data.componentes.length, envases: data.envases.length, piezas: data.piezas.length, presentaciones: data.presentaciones.length, kits: data.kits.length }
}

export function advertenciasImportacion(data: Importacion) {
    return {comprasSinPrecioFinal:data.compras.filter(c=>("precioNeto" in c)&&("precioFinal" in c)&&c.precioFinal==null).length, comprasSinProveedor:data.compras.filter(c=>!c.claveProveedor).length, componentesSinInsumo:data.componentes.filter(c=>!c.insumoCodigo).length}
}
