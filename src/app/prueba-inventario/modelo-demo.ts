// In-memory, fictional preview. Never imports or writes production services.
import { factorPrecio, precioFinal, precioValido, type Compra, type Precio } from "./precios-demo"
export type { Compra, CompraNueva, Precio } from "./precios-demo"
export type Unidad = "g" | "ml" | "u"
export type TipoInsumo = "Materia prima" | "Excipiente" | "Envase" | "Otro"
export type InsumoBase = { codigo: string; nombre: string; tipo: TipoInsumo; unidad: Unidad; stock: number | null; minimo: number | null; referencia: Precio | null }
export type Insumo = InsumoBase & { costo: number | null }
export type Componente = { insumoCodigo: string; cantidad: number }
export type Formula = { codigo: string; nombre: string; lote: number; unidad: Unidad; componentes: Componente[]; revisada: boolean }
export type Presentacion = { codigo: string; nombre: string; formulaCodigo: string; cantidad: number; unidad: Unidad; envaseCodigo: string; unidadesEnvase: number; vinculada: boolean; revisada: boolean }
export type Movimiento = { insumo: string; tipo: string; cantidad: number; saldo: number; motivo: string }

export const TIPOS: TipoInsumo[] = ["Materia prima", "Excipiente", "Envase", "Otro"]
export const UNIDADES: Unidad[] = ["g", "ml", "u"]
export const UNIDAD_LABEL: Record<Unidad, string> = { g: "Gramos (g)", ml: "Mililitros (ml)", u: "Unidades (u)" }

export function datosIniciales() {
    const bases: InsumoBase[] = [
        { codigo: "DEMO-I01", nombre: "Insumo de muestra A", tipo: "Materia prima", unidad: "g", stock: 750, minimo: 200, referencia: null },
        { codigo: "DEMO-I02", nombre: "Envase pequeño de muestra", tipo: "Envase", unidad: "u", stock: 8, minimo: 10, referencia: {precio:550,iva:21,incluyeIva:true} },
        { codigo: "DEMO-I03", nombre: "Insumo de muestra B", tipo: "Excipiente", unidad: "ml", stock: null, minimo: 100, referencia: null },
        { codigo: "DEMO-I04", nombre: "Envase grande de muestra", tipo: "Envase", unidad: "u", stock: 20, minimo: 5, referencia: {precio:700,iva:21,incluyeIva:true} },
    ]
    const formulas: Formula[] = [
        { codigo: "DEMO-F01", nombre: "Preparación ficticia A", lote: 30, unidad: "g", componentes: [{ insumoCodigo: "DEMO-I01", cantidad: 30 }], revisada: true },
    ]
    const presentaciones: Presentacion[] = [
        { codigo: "DEMO-P01", nombre: "Preparación ficticia A · 30 g", formulaCodigo: "DEMO-F01", cantidad: 30, unidad: "g", envaseCodigo: "DEMO-I02", unidadesEnvase: 1, revisada: true, vinculada: false },
        { codigo: "DEMO-P02", nombre: "Preparación ficticia A · 60 g", formulaCodigo: "DEMO-F01", cantidad: 60, unidad: "g", envaseCodigo: "DEMO-I04", unidadesEnvase: 1, revisada: true, vinculada: false },
    ]
    const proveedores = ["Proveedor de prueba A", "Proveedor de prueba B"]
    const compras: Compra[] = [
        {insumo:"DEMO-I01",proveedor:proveedores[0],fecha:"2026-12-20",ingresoStock:false,precio:11000,iva:21,incluyeIva:true,cantidad:0.5},
        {insumo:"DEMO-I01",proveedor:proveedores[1],fecha:"2026-12-18",ingresoStock:false,precio:12000,iva:21,incluyeIva:true,cantidad:1},
        {insumo:"DEMO-I01",proveedor:proveedores[0],fecha:"2026-12-05",ingresoStock:false,precio:10000,iva:21,incluyeIva:true,cantidad:0.25},
    ]
    return { bases, insumos: insumosConCosto(bases,compras), compras, formulas, presentaciones, proveedores }
}

export const money = (n: number | null) => n == null || !Number.isFinite(n) ? "Pendiente" : n.toLocaleString("es-AR", { style: "currency", currency: "ARS" })
export function insumosConCosto(bases: InsumoBase[], compras: Compra[]): Insumo[] {
    // The inventory only needs the maximum: one pass, no sorting of purchase histories.
    const maximos = new Map<string,number>()
    for(const c of compras) {
        if(!precioValido(c))continue
        const precio=precioFinal(c),actual=maximos.get(c.insumo)
        if(actual===undefined||precio>actual)maximos.set(c.insumo,precio)
    }
    return bases.map(i => {
        const precioCompra=maximos.get(i.codigo)
        const inicio=i.referencia&&precioValido(i.referencia)?precioFinal(i.referencia):null
        const maximo=precioCompra===undefined?inicio:inicio===null?precioCompra:Math.max(precioCompra,inicio)
        return {...i,costo:maximo===null?null:maximo/factorPrecio(i.unidad)}
    })
}
export const cantidad = (n: number | null) => n == null ? "Sin contar" : n.toLocaleString("es-AR", { maximumFractionDigits: 6 })

export function numeroValido(n: number, unidad?: Unidad, cero = false) {
    return Number.isFinite(n) && (cero ? n >= 0 : n > 0) && n < 1e12 && (unidad !== "u" || Number.isInteger(n))
}

// Codes are stable across edits, and the demo never uses real identifiers.
export function siguienteCodigo(prefix: string, registros: { codigo: string }[]) {
    let n = 1
    while (registros.some(r => r.codigo === `DEMO-${prefix}${String(n).padStart(2, "0")}`)) n++
    return `DEMO-${prefix}${String(n).padStart(2, "0")}`
}

export function validarFormula(f: Formula, insumos: Insumo[]) {
    if (!f.nombre.trim() || !UNIDADES.includes(f.unidad) || !numeroValido(f.lote, f.unidad) || !f.componentes.length)
        return "Completá el nombre, el tamaño habitual y al menos un insumo."
    const codigos = new Set<string>()
    for (const c of f.componentes) {
        const i = insumos.find(x => x.codigo === c.insumoCodigo)
        if (!i || i.tipo === "Envase" || !numeroValido(c.cantidad, i.unidad)) return "Elegí un insumo y una cantidad válida en su unidad."
        if (codigos.has(c.insumoCodigo)) return "No repitas un insumo: sumá sus cantidades en una sola línea."
        codigos.add(c.insumoCodigo)
    }
    return null
}

export function costoLote(f: Formula, insumos: Insumo[]): number | null {
    if (!f.revisada || validarFormula(f, insumos)) return null
    let total = 0
    for (const c of f.componentes) {
        const i = insumos.find(i => i.codigo === c.insumoCodigo)!
        if (i.costo == null || !numeroValido(i.costo, undefined, true)) return null
        total += c.cantidad * i.costo
    }
    return total
}

export function validarPresentacion(p: Presentacion, formulas: Formula[], insumos: Insumo[]) {
    const f = formulas.find(f => f.codigo === p.formulaCodigo)
    const e = insumos.find(i => i.codigo === p.envaseCodigo)
    if (!p.nombre.trim() || !f || !numeroValido(p.cantidad, p.unidad)) return "Completá el nombre, la fórmula y el tamaño."
    if (p.unidad !== f.unidad) return "Todos los tamaños deben expresarse en la misma unidad."
    if (!e || e.tipo !== "Envase" || e.unidad !== "u" || !numeroValido(p.unidadesEnvase, "u")) return "Elegí un envase y su cantidad por presentación."
    return null
}

export function desglosarCosto(p: Presentacion, formulas: Formula[], insumos: Insumo[]): { materiales: number | null; envase: number | null; total: number | null } {
    const f = formulas.find(f => f.codigo === p.formulaCodigo)
    const e = insumos.find(i => i.codigo === p.envaseCodigo)
    const lote = f ? costoLote(f, insumos) : null
    const materiales = lote != null && f && f.unidad === p.unidad && numeroValido(p.cantidad, p.unidad) ? lote * p.cantidad / f.lote : null
    const envase = e?.tipo === "Envase" && e.unidad === "u" && e.costo != null && numeroValido(p.unidadesEnvase, "u") ? e.costo * p.unidadesEnvase : null
    return { materiales, envase, total: p.revisada && !validarPresentacion(p, formulas, insumos) && materiales != null && envase != null ? materiales + envase : null }
}

// A single product card saves the common composition and all of its sizes together.
export function validarFicha(f: Formula, presentaciones: Presentacion[], insumos: Insumo[]) {
    const error = validarFormula(f, insumos)
    if (error) return error
    if (!presentaciones.length) return "Agregá al menos un tamaño."
    const codigos = new Set<string>()
    for (const p of presentaciones) {
        if (p.formulaCodigo !== f.codigo || codigos.has(p.codigo)) return "Revisá los tamaños de este preparado."
        codigos.add(p.codigo)
        const invalid = validarPresentacion(p,[f],insumos)
        if (invalid) return invalid
    }
    return null
}
