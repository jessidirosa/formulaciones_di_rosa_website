// Inventory interactions for the fictional preview. No database or production services.
import { compraValida, decimal, factorPrecio, type CompraNueva } from "./precios-demo"
import type { Compra, InsumoBase, Movimiento, Unidad, TipoInsumo } from "./modelo-demo"

export function normalizarBusqueda(s:string) {
    return s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("es").trim().replace(/\s+/g," ")
}

export function nombreDuplicado(insumos:Pick<InsumoBase,"nombre">[],nombre:string) {
    const normalizado=normalizarBusqueda(nombre)
    return insumos.some(i=>normalizarBusqueda(i.nombre)===normalizado)
}

// An empty threshold means no low-stock alert; zero stock is always shown as agotado.
export function leerAvisoReposicion(valor:unknown,unidad:Unidad):number|null {
    if(typeof valor!=="string"||!valor.trim())return null
    const n=decimal(valor)
    return unidad==="u"&&!Number.isInteger(n)?NaN:n
}
export function estadoStock(insumo:Pick<InsumoBase,"stock"|"minimo">) {
    if(insumo.stock==null)return "Pendiente de conteo"
    if(insumo.stock===0)return "Agotado"
    if(insumo.minimo!=null&&insumo.stock<=insumo.minimo)return "Bajo mínimo"
    return "Disponible"
}
export function esFaltante(insumo:Pick<InsumoBase,"stock"|"minimo">) {
    const estado=estadoStock(insumo)
    return estado==="Agotado"||estado==="Bajo mínimo"
}

type Buscable=Pick<InsumoBase,"nombre"|"codigo"|"tipo"|"articulo"|"nombreComercial">
export function textoInsumo(i:Buscable) {
    return normalizarBusqueda([i.nombre,i.codigo,i.tipo,i.articulo,i.nombreComercial].filter(Boolean).join(" "))
}
export function filtroInsumo(q:string) {
    const terminos=normalizarBusqueda(q).split(" ").filter(Boolean)
    return (i:Buscable)=>{
        if(!terminos.length)return true
        const texto=textoInsumo(i), palabras=texto.split(" ")
        return terminos.every(t=>t.length===1?palabras.some(p=>p.startsWith(t)):texto.includes(t))
    }
}

// Look at all matches before applying both independent filters.
export function buscarInventario<T extends Buscable & Pick<InsumoBase,"stock"|"minimo">>(insumos:T[],q:string,filtro:string,tipo:TipoInsumo|""="") {
    const encontrados=insumos.filter(filtroInsumo(q))
    const lista=encontrados.filter(i=>(!tipo||i.tipo===tipo)&&(filtro==="faltantes"?esFaltante(i):filtro==="sin-contar"?i.stock==null:true))
    const nombre=q.trim().replace(/\s+/g," ")
    return { encontrados,lista,nombreNuevo:nombre.length>0&&nombre.length<=120&&!encontrados.length?nombre:null }
}

type RegistroCompra={compra:Compra;movimiento:Movimiento|null}
type Resultado={ok:true;registro:RegistroCompra}|{ok:false;mensaje:string}

export function prepararCompra(insumo:Pick<InsumoBase,"codigo"|"unidad"|"stock">,c:CompraNueva,recibida=true):Resultado {
    if(!compraValida(c,insumo.unidad))return {ok:false,mensaje:"Revisá el proveedor, la fecha, la cantidad, el precio y el IVA."}
    const compra={...c,insumo:insumo.codigo,ingresoStock:recibida}
    if(!recibida)return {ok:true,registro:{compra,movimiento:null}}
    if(c.cantidad==null)return {ok:false,mensaje:"Ingresá la cantidad comprada para sumarla al stock, o desmarcá la entrada si es solo histórica."}
    const n=Number((c.cantidad*factorPrecio(insumo.unidad)).toFixed(6))
    const saldo=Number(((insumo.stock??0)+n).toFixed(6))
    if(!Number.isFinite(saldo)||saldo>=1e12)return {ok:false,mensaje:"El stock resultante supera el límite."}
    return {ok:true,registro:{compra,movimiento:{insumo:insumo.codigo,tipo:"Entrada",cantidad:n,saldo,motivo:insumo.stock==null?"Recepción de compra (inicio del stock registrado)":"Recepción de compra"}}}
}
