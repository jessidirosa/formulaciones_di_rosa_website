"use client"
import { useState } from "react"
import { ChevronRight } from "lucide-react"
import { boton,campo } from "@/components/admin/laboratorio/estilos"
import { Ayuda,Campo,enviar,panel,secundario } from "./DemoCampos"
import { DecimalCampo } from "./DemoDecimal"
import DemoFormularioCompra from "./DemoFormularioCompra"
import DemoIdentificacionInsumo,{leerIdentificacion,type Identificacion} from "./DemoIdentificacionInsumo"
import DemoAvisoReposicion from "./DemoAvisoReposicion"
import { estadoStock, leerAvisoReposicion } from "./inventario-demo"
import { cantidad,money,numeroValido,type Compra,type CompraNueva,type Insumo,type Movimiento } from "./modelo-demo"
import { decimal,precioFinal,precioNeto,resumenPrecios,unidadPrecio } from "./precios-demo"

type Props={insumo:Insumo;proveedores:string[];compras:Compra[];movimientos:Movimiento[];guardarCompra:(c:CompraNueva,recibida:boolean)=>void;guardarMovimiento:(m:Movimiento)=>void;guardarAviso:(minimo:number|null)=>void;guardarIdentificacion:(datos:Identificacion)=>void;abrirPreparados:()=>void;notificar:(s:string,e?:boolean)=>void}
const fecha=(v:string)=>v.split("-").reverse().join("/")
export default function DemoDetalleInsumo({insumo:i,proveedores,compras,movimientos,guardarCompra,guardarMovimiento,guardarAviso,guardarIdentificacion,abrirPreparados,notificar}:Props) {
    const [mostrarCompra,setMostrarCompra]=useState(false)
    const [editarAviso,setEditarAviso]=useState(false)
    const [editarDatos,setEditarDatos]=useState(false)
    const resumen=resumenPrecios(compras,i.referencia)
    const unidad=unidadPrecio(i.unidad)
    const ultima=resumen.ultimo
    const minimo=resumen.minimo
    const mejor=resumen.mejorUltimo
    const precioCompra=(c:Compra|null)=>c?money(precioFinal(c)):"Pendiente"
    return <>
        <div className="flex flex-wrap gap-3 justify-between items-start"><div><h2 className="text-xl font-semibold break-words">{i.nombre}</h2><p className="text-sm text-gray-600">{i.tipo} · Stock en {i.unidad} · Precios por {unidad}</p></div><button className={boton} onClick={()=>setMostrarCompra(v=>!v)}>{mostrarCompra?"Cerrar formulario":"+ Registrar compra"}</button></div>
        {(i.tipo==="Envase"||i.unidad!=="u")&&<div className="flex flex-wrap gap-2 items-center text-sm">
            <span className="text-gray-600 break-words">{i.tipo==="Envase"?[i.articulo&&"Art. "+i.articulo,i.nombreComercial].filter(Boolean).join(" · ")||"Sin artículo ni nombre comercial":i.densidad==null?"Densidad sin configurar":`Densidad: ${cantidad(i.densidad)} g/ml`}</span>
            <button type="button" className="underline text-[#4A5D45]" onClick={()=>setEditarDatos(v=>!v)}>{editarDatos?"Cerrar datos":"Editar datos del insumo"}</button>
        </div>}
        {editarDatos&&<section className={panel}><form className="space-y-3" onSubmit={e=>enviar(e,d=>{const datos=leerIdentificacion(d,i.tipo,i.unidad);if(!datos){notificar("Revisá los datos del insumo.",true);return}guardarIdentificacion(datos);setEditarDatos(false)})}>
            <DemoIdentificacionInsumo {...i}/><div className="flex gap-2"><button className={boton}>Guardar datos</button><button type="button" className={secundario} onClick={()=>setEditarDatos(false)}>Cancelar</button></div>
        </form></section>}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            <div className="bg-white border rounded-xl p-3"><p className="text-xs text-gray-600">Stock ({i.unidad})</p><p className="font-semibold break-words">{cantidad(i.stock)} · {estadoStock(i)}</p><p className="text-xs text-gray-600 mt-1">{i.minimo==null?"Sin aviso de reposición":`Aviso al quedar ${cantidad(i.minimo)} ${i.unidad}`}</p><button type="button" className="text-xs underline text-[#4A5D45] mt-1" onClick={()=>setEditarAviso(v=>!v)}>{editarAviso?"Cerrar aviso":"Configurar aviso"}</button></div>
            <div className="bg-white border rounded-xl p-3"><p className="text-xs text-gray-600">Última compra / {unidad}</p><p className="text-lg font-semibold">{precioCompra(ultima)}</p>{ultima&&<p className="text-xs text-gray-600 break-words">{ultima.proveedor} · {fecha(ultima.fecha)}</p>}</div>
            <div className="bg-[#F5F5F0] border rounded-xl p-3"><p className="text-xs text-gray-600">Costo para cotizar / {unidad}</p><p className="text-lg font-bold text-[#4A5D45]">{money(resumen.maximo)}</p><p className="text-xs text-gray-600">Mayor precio registrado, IVA incluido</p></div>
            <div className="bg-green-50 border border-green-200 rounded-xl p-3"><p className="text-xs text-gray-600">Menor compra histórica / {unidad}</p><p className="text-lg font-semibold text-green-800">{precioCompra(minimo)}</p>{minimo&&<p className="text-xs text-gray-600 break-words">{minimo.proveedor} · {fecha(minimo.fecha)}</p>}</div>
        </div>
        {editarAviso&&<section className={panel}><form className="space-y-3" onSubmit={e=>enviar(e,d=>{
            const minimo=leerAvisoReposicion(d.get("minimo"),i.unidad)
            if(minimo!==null&&!Number.isFinite(minimo)){notificar("Ingresá una cantidad válida para el aviso.",true);return}
            guardarAviso(minimo);setEditarAviso(false)
        })}><DemoAvisoReposicion unidad={i.unidad} minimo={i.minimo}/><div className="flex gap-2"><button className={boton}>Guardar aviso</button><button type="button" className={secundario} onClick={()=>setEditarAviso(false)}>Cancelar</button></div></form></section>}
        {i.referencia&&<p className="text-xs text-gray-600">Referencia inicial (no es una compra): {money(precioFinal(i.referencia))} / {unidad}, IVA incluido.</p>}
        {mostrarCompra&&<section className={panel}><h3 className="font-semibold">Registrar compra de {i.nombre}</h3><DemoFormularioCompra insumo={i} proveedores={proveedores} guardar={(c,recibida)=>{guardarCompra(c,recibida);setMostrarCompra(false)}} cancelar={()=>setMostrarCompra(false)}/></section>}
        <section className={panel}>
            <h3 className="font-semibold">Proveedores de este insumo</h3>
            {mejor?<><Ayuda>Mejor último precio registrado: <strong>{mejor.proveedor} · {precioCompra(mejor)} / {unidad}</strong> ({fecha(mejor.fecha)}). Confirmá disponibilidad y precio antes de comprar; puede haber cambiado.</Ayuda>
                <div className="divide-y rounded-xl border overflow-hidden">{resumen.proveedores.map(({ultimo,minimo})=><div key={ultimo.proveedor} className="p-3 grid sm:grid-cols-[1fr_1fr_1fr] gap-2 text-sm"><div><p className="font-semibold break-words">{ultimo.proveedor}</p>{ultimo===mejor&&<p className="text-xs text-green-800">Mejor último precio</p>}</div><div><p className="text-xs text-gray-600">Último precio</p><strong>{precioCompra(ultimo)}</strong><p className="text-xs text-gray-600">{fecha(ultimo.fecha)}</p></div><div><p className="text-xs text-gray-600">Mínimo histórico</p><strong>{precioCompra(minimo)}</strong><p className="text-xs text-gray-600">{fecha(minimo.fecha)}</p></div></div>)}</div>
            </>:<p className="text-sm text-gray-600">Registrá una compra para relacionar un proveedor con este insumo y comparar precios.</p>}
        </section>
        <section className={panel}><h3 className="font-semibold">Historial de compras</h3><p className="text-xs text-gray-600">Los importes se comparan por {unidad} con IVA, independientemente de cómo se ingresaron.</p>
            {resumen.historial.length?<div className="divide-y border rounded-xl overflow-hidden">{resumen.historial.map((c,index)=>{const cambio=resumen.cambios.get(c);return <div className="p-3 grid sm:grid-cols-[1fr_1fr_1fr] gap-2 text-sm" key={index}><div><strong className="break-words">{c.proveedor}</strong><p>{fecha(c.fecha)}</p><p className="text-xs text-gray-600">{c.cantidad==null?"Sin cantidad registrada":`${cantidad(c.cantidad)} ${unidad}`}</p><p className="text-xs text-gray-600">{c.ingresoStock?"Sumó al stock":"Solo historial"}</p></div><div><p className="text-xs text-gray-600">Precio neto / {unidad}</p><strong>{money(precioNeto(c))}</strong><p className="text-xs text-gray-600">IVA {cantidad(c.iva)}% · {c.incluyeIva?"Ingresado con IVA":"Ingresado sin IVA"}</p></div><div><p className="text-xs text-gray-600">Precio final / {unidad}</p><strong>{precioCompra(c)}</strong>{c.cantidad!=null&&<p className="text-xs text-gray-600">Total: {money(c.cantidad*precioFinal(c))}</p>}{cambio&&<p className={"text-xs "+(cambio.importe>0?"text-amber-800":cambio.importe<0?"text-green-800":"text-gray-600")}>Vs. compra anterior a este proveedor: {cambio.importe>0?"+":""}{money(cambio.importe)}{cambio.porcentaje!=null?` (${cambio.porcentaje>0?"+":""}${cambio.porcentaje.toLocaleString("es-AR",{maximumFractionDigits:2})}%)`:""}</p>}</div></div>})}</div>:<p className="text-sm text-gray-600">Todavía no hay compras.</p>}
        </section>
        <div className="grid md:grid-cols-2 gap-3 items-start">
            <section className={panel}><h3 className="font-semibold">Registrar movimiento de stock</h3><form className="space-y-3" onSubmit={e=>enviar(e,d=>{
                const tipo=String(d.get("tipo")),n=decimal(d.get("cantidad")),stock=i.stock
                if(!numeroValido(n,i.unidad,tipo==="Conteo")||(tipo!=="Conteo"&&stock==null)){notificar("Cantidad no válida; registrá primero un conteo.",true);return}
                const saldo=Number((tipo==="Conteo"?n:tipo==="Entrada"?stock!+n:stock!-n).toFixed(6))
                if(!numeroValido(saldo,i.unidad,true)){notificar("La salida supera el stock disponible o el saldo es inválido.",true);return}
                guardarMovimiento({insumo:i.codigo,tipo,cantidad:n,saldo,motivo:String(d.get("motivo"))})
            })}><Campo nombre="Movimiento"><select name="tipo" className={campo}><option>Conteo</option>{i.stock!=null&&<><option>Entrada</option><option>Salida</option></>}</select></Campo><Campo nombre={`Cantidad (${i.unidad})`}><DecimalCampo name="cantidad" required entero={i.unidad==="u"}/></Campo><Campo nombre="Motivo"><input required name="motivo" className={campo}/></Campo><button className={boton}>Registrar movimiento</button></form></section>
            <section className={panel}><h3 className="font-semibold">Historial de movimientos</h3>{movimientos.map((m,index)=><div key={index} className="border-t pt-2 text-sm"><strong>{m.tipo} · {cantidad(m.cantidad)} {i.unidad}</strong><p>Saldo: {cantidad(m.saldo)} · {m.motivo}</p></div>)}{!movimientos.length&&<p className="text-sm text-gray-600">Todavía no hay movimientos.</p>}</section>
        </div>
        <button className={secundario} onClick={abrirPreparados}>Usar en preparados <ChevronRight size={16}/></button>
    </>
}
