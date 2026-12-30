"use client"
import {useEffect,useRef,useState,useTransition} from "react"
import {useRouter} from "next/navigation"
import Link from "next/link"
import {ShoppingCart,Plus} from "lucide-react"
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from "@/components/ui/dialog"
import {campo,boton} from "./estilos"
import {secundario} from "@/app/prueba-inventario/DemoCampos"
import CompraInsumo,{type CompraItem} from "./CompraInsumo"
import {hrefLab} from "./navegacion"
type Item=CompraItem&{articulo:string|null;nombreComercial:string|null;costo:string;estado:string;saldo:string}
export default function InventarioListado({items,proveedores,q,filtro,tipo,coinciden}:{items:Item[];proveedores:string[];q:string;filtro:string;tipo:string;coinciden:number}){
    const router=useRouter();const [texto,setTexto]=useState(q),[loading,start]=useTransition()
    const [modal,setModal]=useState<{item?:Item;nombre?:string;obligatoria?:boolean}|null>(null),[mensaje,setMensaje]=useState("")
    const input=useRef<HTMLInputElement>(null),enviado=useRef(q),anterior=useRef(q),enviados=useRef(new Set<string>())
    useEffect(()=>{if(q!==anterior.current){anterior.current=q;if(!enviados.current.has(q)&&q!==enviado.current){enviado.current=q;setTexto(q)}enviados.current.delete(q)}},[q])
    useEffect(()=>{
        if(texto.trim()===q)return
        const timer=setTimeout(()=>{enviado.current=texto.trim();enviados.current.add(enviado.current);start(()=>router.replace(hrefLab("inventario",{q:texto.trim(),filtro,tipo}),{scroll:false}))},230)
        return ()=>clearTimeout(timer)
    },[texto,q,filtro,tipo,router])
    const cambiar=(f:string,t:string)=>{enviado.current=texto.trim();enviados.current.add(enviado.current);start(()=>router.replace(hrefLab("inventario",{q:texto.trim(),filtro:f,tipo:t}),{scroll:false}))}
    const saved=(destino?:string)=>{setModal(null);setMensaje("Cambios guardados.");if(destino)router.push(destino);else router.refresh();requestAnimationFrame(()=>input.current?.focus())}
    return <>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">Inventario</h2><button className={boton} onClick={()=>setModal({})}><Plus size={16}/> Nuevo insumo</button></div>
        {mensaje&&<p role="status" className="rounded-xl bg-green-50 text-green-800 p-3 text-sm">{mensaje}</p>}
        <div className="flex flex-wrap gap-2">
            <input type="search" ref={input} aria-label="Buscar insumo" className={campo+" flex-1 min-w-40"} maxLength={100} placeholder="Nombre, artículo o código…" value={texto} onChange={e=>setTexto(e.target.value)}/>
            <select aria-label="Filtrar por tipo" value={tipo} className={campo+" sm:w-48"} onChange={e=>cambiar(filtro,e.target.value)}><option value="">Todos los tipos</option><option value="materias">Materias primas / drogas</option><option value="envases">Envases</option></select>
            <select aria-label="Filtrar inventario" value={filtro} className={campo+" sm:w-48"} onChange={e=>cambiar(e.target.value,tipo)}><option value="">Todo el stock</option><option value="faltantes">Faltantes</option><option value="sin-contar">Sin contar</option><option value="sin-costo">Sin costo confirmado</option><option value="archivados">Archivados</option></select>
        </div>
        {loading||texto.trim()!==q?<p aria-live="polite" className="text-xs text-gray-500">Buscando…</p>:null}
        {items.length?<div className="bg-white border rounded-xl divide-y overflow-hidden">{items.map(i=><div key={i.codigo} className="flex flex-col sm:flex-row sm:items-center gap-2 p-3 sm:p-4">
            <Link href={hrefLab("inventario",{codigo:i.codigo,q,filtro,tipo})} prefetch={false} className="flex items-center justify-between gap-3 flex-1 min-w-0 py-1 hover:bg-[#F5F5F0] rounded-lg" aria-label={"Ver detalle de "+i.nombre}>
                <div className="min-w-0"><strong className="break-words">{i.nombre}</strong>{(i.articulo||i.nombreComercial)&&<p className="text-xs text-gray-600 break-words">{[i.articulo&&"Art. "+i.articulo,i.nombreComercial].filter(Boolean).join(" · ")}</p>}<p className="text-xs text-gray-600">{i.tipo==="ENVASE"?"Envase":"Materia prima"} · {i.costo}</p></div><div className="shrink-0 text-right"><p className="font-semibold">{i.saldo}</p><p className="text-xs text-gray-600">{i.estado}</p></div>
            </Link>
            {filtro!=="archivados"&&<button className={secundario+" w-full sm:w-auto"} onClick={()=>{setMensaje("");setModal({item:i})}} aria-label={"Registrar compra de "+i.nombre}><ShoppingCart size={16}/> Registrar compra</button>}
        </div>)}</div>:<div className="rounded-xl border bg-white p-4 space-y-3">{q&&coinciden===0&&!loading&&texto.trim()===q?<><p>No encontramos <strong>{q}</strong>.</p><button className={boton} onClick={()=>setModal({nombre:q,obligatoria:true})}>Crear insumo y registrar compra</button></>:coinciden>0?<><p>Hay coincidencias fuera de los filtros seleccionados.</p><button className={secundario} onClick={()=>cambiar("","")}>Ver coincidencias</button></>:<p className="text-sm text-gray-600">No hay insumos para estos filtros.</p>}</div>}
        <Dialog open={modal!==null} onOpenChange={open=>{if(!open)setModal(null)}}><DialogContent className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain p-4 sm:p-6 sm:max-w-2xl" onPointerDownOutside={e=>e.preventDefault()}><DialogHeader className="text-left pr-8"><DialogTitle>{modal?.item?"Registrar compra":modal?.obligatoria?"Nuevo insumo y primera compra":"Nuevo insumo"}</DialogTitle><DialogDescription>{modal?.item?.nombre??"Completá los datos básicos."}</DialogDescription></DialogHeader>{modal&&<CompraInsumo key={modal.item?.codigo??"nuevo"} item={modal.item} proveedores={proveedores} nombreInicial={modal.nombre} primeraObligatoria={modal.obligatoria} tipoInicial={tipo==="envases"?"ENVASE":"MATERIA_PRIMA"} onSaved={saved} onCancel={()=>setModal(null)}/>}</DialogContent></Dialog>
    </>
}
