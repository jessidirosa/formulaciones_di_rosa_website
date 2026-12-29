// Inventory interactions for the fictional preview. No database or production services.
import { compraValida, factorPrecio, type CompraNueva } from "./precios-demo"
import type { Compra, InsumoBase, Movimiento } from "./modelo-demo"

export function normalizarBusqueda(s:string) {
    return s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("es").trim().replace(/\s+/g," ")
}

export function nombreDuplicado(insumos:Pick<InsumoBase,"nombre">[],nombre:string) {
    const normalizado=normalizarBusqueda(nombre)
    return insumos.some(i=>normalizarBusqueda(i.nombre)===normalizado)
}

// Look at all matches before applying stock filters. Hidden matches must not offer duplicate creation.
export function buscarInventario<T extends Pick<InsumoBase,"nombre"|"codigo"|"tipo"|"stock"|"minimo">>(insumos:T[],q:string,filtro:string) {
    const terminos=normalizarBusqueda(q).split(" ").filter(Boolean)
    const encontrados=insumos.filter(i=>{
        const texto=normalizarBusqueda(i.nombre+" "+i.codigo+" "+i.tipo)
        const palabras=texto.split(" ")
        return terminos.every(t=>t.length===1?palabras.some(p=>p.startsWith(t)):texto.includes(t))
    })
    const lista=encontrados.filter(i=>filtro==="faltantes"?i.stock!=null&&i.stock<=i.minimo:filtro==="sin-contar"?i.stock==null:true)
    const nombre=q.trim().replace(/\s+/g," ")
    return { encontrados,lista,nombreNuevo:terminos.length&&nombre.length<=120&&!encontrados.length?nombre:null }
}

type RegistroCompra={compra:Compra;movimiento:Movimiento|null}
type Resultado={ok:true;registro:RegistroCompra}|{ok:false;mensaje:string}

export function prepararCompra(insumo:Pick<InsumoBase,"codigo"|"unidad"|"stock">,c:CompraNueva,recibida:boolean):Resultado {
    if(!compraValida(c,insumo.unidad))return {ok:false,mensaje:"Revisá el proveedor, la fecha, la cantidad, el precio y el IVA."}
    const compra={...c,insumo:insumo.codigo}
    if(!recibida)return {ok:true,registro:{compra,movimiento:null}}
    if(insumo.stock==null||c.cantidad==null)return {ok:false,mensaje:"Para sumar al stock necesitás un conteo previo y la cantidad comprada."}
    const n=Number((c.cantidad*factorPrecio(insumo.unidad)).toFixed(6))
    const saldo=Number((insumo.stock+n).toFixed(6))
    if(!Number.isFinite(saldo)||saldo>=1e12)return {ok:false,mensaje:"El stock resultante supera el límite."}
    return {ok:true,registro:{compra,movimiento:{insumo:insumo.codigo,tipo:"Entrada",cantidad:n,saldo,motivo:"Recepción de compra"}}}
}
