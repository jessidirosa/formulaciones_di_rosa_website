import { Prisma } from "@prisma/client"

export const UNIDADES = ["g", "ml", "u"] as const
export const TIPOS = ["MATERIA_PRIMA", "EXCIPIENTE", "ENVASE", "OTRO"] as const
export const TIPOS_LABEL: Record<string, string> = { MATERIA_PRIMA: "Materia prima", EXCIPIENTE: "Excipiente", ENVASE: "Envase y accesorios", OTRO: "Otro / revisar" }
export type Decimal = Prisma.Decimal
export const dec = (v: string | number | Decimal) => new Prisma.Decimal(v)
export class LabError extends Error {}
export const claveProveedor = (s: string) => s.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ")

export function numero(value: unknown, label: string, opts: { optional?: boolean; positive?: boolean; scale?: number } = {}): Decimal | null {
    if (value === null || value === undefined || value === "") {
        if (opts.optional) return null
        throw new LabError(`Completá ${label}.`)
    }
    const s = String(value).trim().replace(",", ".")
    const scale = opts.scale ?? 6
    if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)) throw new LabError(`${label}: ingresá un número válido sin separador de miles.`)
    const d = dec(s)
    if (d.decimalPlaces() > scale || d.gte("1000000000000") || (opts.positive && d.lte(0))) throw new LabError(`${label}: cantidad fuera de rango.`)
    return d
}
export function unidadValida(u: unknown): u is typeof UNIDADES[number] { return typeof u === "string" && (UNIDADES as readonly string[]).includes(u) }
export function cantidadValida(unidad: string, n: Decimal) {
    if (unidad === "u" && !n.isInteger()) throw new LabError("Para unidades ingresá cantidades enteras.")
}
export function calcularMovimiento(stock: Decimal | null, tipo: string, cantidad: Decimal) {
    if (!cantidad.isFinite() || cantidad.lt(0)) throw new LabError("Cantidad inválida.")
    if (tipo === "CONTEO") return cantidad
    if (tipo !== "ENTRADA" && tipo !== "SALIDA") throw new LabError("Movimiento inválido.")
    if (stock == null) throw new LabError("Registrá primero un conteo físico del insumo.")
    if (cantidad.lte(0)) throw new LabError("La cantidad debe ser mayor a cero.")
    const saldo = tipo === "ENTRADA" ? stock.plus(cantidad) : stock.minus(cantidad)
    if (saldo.lt(0)) throw new LabError("La salida supera el stock disponible.")
    if (saldo.gte("1000000000000")) throw new LabError("El saldo supera la capacidad admitida.")
    return saldo
}
export function precioUnitario(importe: Decimal, cantidad: Decimal) {
    if (importe.lt(0) || cantidad.lte(0)) throw new LabError("Importe o cantidad inválidos.")
    const unitario = importe.div(cantidad).toDecimalPlaces(8)
    if (unitario.gte("1000000000000")) throw new LabError("El costo unitario supera el límite permitido.")
    return unitario
}
export function estadoStock(i: { stock: Decimal | null; minimo: Decimal | null }) {
    if (i.stock == null) return "Sin contar"
    if (i.stock.eq(0)) return "Agotado"
    if (i.minimo != null && i.stock.lte(i.minimo)) return "Bajo mínimo"
    return "Disponible"
}
type CostoInsumo = { unidad: string | null; costoUnitario: Decimal | null; activo: boolean }
type Componente = { tipo: string; validado: boolean; cantidad: Decimal | null; unidad: string | null; insumo: CostoInsumo | null }
export function costoFormula(f: { revisada: boolean; lote: Decimal | null; unidad: string | null; esperados: number | null; componentes: Componente[] }) {
    const componentes = f.componentes.filter(c => c.tipo === "Insumo")
    let conocido = dec(0), faltantes = 0
    for (const c of componentes) {
        if (!c.validado || !c.cantidad?.gt(0) || !c.insumo?.activo || c.unidad !== c.insumo.unidad || c.insumo.costoUnitario == null) faltantes++
        else conocido = conocido.plus(c.cantidad.mul(c.insumo.costoUnitario))
    }
    const completo = !!(f.revisada && f.lote?.gt(0) && unidadValida(f.unidad) && componentes.length > 0 && f.esperados === componentes.length && faltantes === 0)
    return { conocido, faltantes, completo }
}
export function costoPresentacion(p: { revisada: boolean; cantidad: Decimal | null; unidad: string | null; formula: (Parameters<typeof costoFormula>[0]) | null; envase: { revisado: boolean; extraConfirmado: Decimal | null; piezas: { validado: boolean; cantidad: Decimal; insumo: CostoInsumo }[] } | null; componentesKit: unknown[] }) {
    if (!p.revisada || p.componentesKit.length || !p.formula || !p.cantidad?.gt(0) || p.unidad !== p.formula.unidad) return null
    const formula = costoFormula(p.formula)
    if (!formula.completo || !p.formula.lote || !p.envase?.revisado || p.envase.extraConfirmado == null || !p.envase.piezas.length) return null
    if (p.envase.piezas.some(c => !c.validado || c.insumo.unidad !== "u" || !c.insumo.activo || c.insumo.costoUnitario == null)) return null
    return formula.conocido.mul(p.cantidad).div(p.formula.lote).plus(p.envase.extraConfirmado).plus(p.envase.piezas.reduce((sum, c) => sum.plus(c.cantidad.mul(c.insumo.costoUnitario!)), dec(0))).toDecimalPlaces(2)
}
