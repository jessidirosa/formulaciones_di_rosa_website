// Price history for the fictional preview. No tax rate is inferred from the product.
import type { Unidad } from "./modelo-demo"

export type Precio = { precio: number; iva: number; incluyeIva: boolean }
export type Compra = Precio & { insumo: string; proveedor: string; fecha: string; cantidad: number | null; ingresoStock: boolean }
export type CompraNueva = Omit<Compra,"insumo"|"ingresoStock">

export const unidadPrecio = (u: Unidad) => u === "g" ? "kg" : u === "ml" ? "litro" : "unidad"
export const factorPrecio = (u: Unidad) => u === "u" ? 1 : 1000

// Only a decimal separator is accepted, never grouping separators or exponents.
export function decimal(valor: unknown): number {
    if (typeof valor !== "string") return NaN
    const s = valor.trim()
    if (!/^(?:\d+(?:[.,]\d{1,6})?|[.,]\d{1,6})$/.test(s)) return NaN
    const n = Number(s.replace(",","."))
    return Number.isFinite(n) && n >= 0 && n < 1e12 ? n : NaN
}
// Money follows Argentine notation: dots group thousands and commas separate decimals.
export function decimalPrecio(valor:unknown):number {
    if(typeof valor!=="string")return NaN
    const s=valor.trim()
    if(/^[1-9]\d{0,2}(?:\.\d{3})+(?:,\d{1,6})?$/.test(s))return decimal(s.replace(/\./g,""))
    return s.includes(".")?NaN:decimal(s)
}
export function precioValido(p: Precio) {
    return Number.isFinite(p.precio) && p.precio>=0 && p.precio<1e12 &&
        Number.isFinite(p.iva) && p.iva>=0 && p.iva<=100 &&
        typeof p.incluyeIva==="boolean" && precioFinal(p)<1e12
}
export function precioFinal(p: Precio) {
    return p.incluyeIva ? p.precio : Number((p.precio*(1+p.iva/100)).toFixed(8))
}
export function precioNeto(p: Precio) {
    return p.incluyeIva ? p.precio/(1+p.iva/100) : p.precio
}
export function fechaLocal() {
    const d = new Date()
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")
}
export function fechaValida(fecha: string, hoy = fechaLocal()) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha>hoy) return false
    const d=new Date(fecha+"T00:00:00Z")
    return Number.isFinite(+d)&&d.toISOString().slice(0,10)===fecha
}
export function compraValida(c: CompraNueva, u: Unidad, hoy=fechaLocal()) {
    return !!c.proveedor.trim() && fechaValida(c.fecha,hoy) && precioValido(c) &&
        (c.cantidad===null || Number.isFinite(c.cantidad)&&c.cantidad>0&&c.cantidad*factorPrecio(u)<1e12&&(u!=="u"||Number.isInteger(c.cantidad)))
}
export function resumenPrecios(compras: Compra[], referencia: Precio | null) {
    // Callers pass just one insumo's history, most recently entered first.
    const historial = compras.filter(precioValido).slice().sort((a,b)=>b.fecha.localeCompare(a.fecha))
    const porProveedor = new Map<string,{ultimo: Compra; minimo: Compra}>()
    let maximo: number|null = referencia && precioValido(referencia) ? precioFinal(referencia) : null
    let minimo: Compra|null = null
    for (const c of historial) {
        const final=precioFinal(c)
        if (maximo===null || final>maximo) maximo=final
        if (!minimo || final<precioFinal(minimo)) minimo=c
        const proveedor=porProveedor.get(c.proveedor)
        if (!proveedor) porProveedor.set(c.proveedor,{ultimo:c,minimo:c})
        else if (final<precioFinal(proveedor.minimo)) proveedor.minimo=c
    }
    const proveedores=[...porProveedor.values()].sort((a,b)=>precioFinal(a.ultimo)-precioFinal(b.ultimo))
    const cambios=new Map<Compra,{importe:number;porcentaje:number|null}>()
    const anteriores=new Map<string,number>()
    for(let n=historial.length-1;n>=0;n--){
        const c=historial[n],actual=precioFinal(c),anterior=anteriores.get(c.proveedor)
        if(anterior!==undefined)cambios.set(c,{importe:actual-anterior,porcentaje:anterior===0?null:(actual-anterior)/anterior*100})
        anteriores.set(c.proveedor,actual)
    }
    return { historial, ultimo:historial[0]??null, minimo, maximo, proveedores, mejorUltimo:proveedores[0]?.ultimo??null,cambios }
}
