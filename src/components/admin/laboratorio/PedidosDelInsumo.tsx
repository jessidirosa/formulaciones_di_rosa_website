"use client"
import {useEffect,useState} from "react"
import Link from "next/link"
import {ChevronDown,ChevronUp,ExternalLink} from "lucide-react"
import type {PedidosMaterial} from "@/lib/laboratorio/planificacion"

type Props={codigo:string;nombre:string;incluirEspera:boolean;demo:boolean}
const formato=(v:string|number)=>Number(v).toLocaleString("es-AR",{maximumFractionDigits:6})

export default function PedidosDelInsumo({codigo,nombre,incluirEspera,demo}:Props){
    const [abierto,setAbierto]=useState(false),[pagina,setPagina]=useState(1),[reintento,setReintento]=useState(0)
    const [datos,setDatos]=useState<PedidosMaterial|null>(null),[error,setError]=useState(false)
    useEffect(()=>{
        if(!abierto)return
        const controller=new AbortController()
        const query=new URLSearchParams({codigo,pagina:String(pagina),espera:incluirEspera?"1":"0"})
        const path=demo?"/prueba-planificacion/pedidos":"/api/admin/laboratorio/planificacion/pedidos"
        fetch(path+"?"+query,{signal:controller.signal,cache:"no-store"})
            .then(r=>{if(!r.ok)throw Error("Consulta fallida");return r.json()})
            .then((r:PedidosMaterial)=>{if(!controller.signal.aborted)setDatos(r)})
            .catch(()=>{if(!controller.signal.aborted)setError(true)})
        return ()=>controller.abort()
    },[abierto,pagina,reintento,codigo,incluirEspera,demo])
    function mover(p:number){setDatos(null);setError(false);setPagina(p)}
    function alternar(){setDatos(null);setError(false);setPagina(1);setAbierto(!abierto)}
    return <div className="md:col-span-full min-w-0">
        <button type="button" aria-expanded={abierto} aria-label={(abierto?"Ocultar pedidos de ":"Ver pedidos de ")+nombre} onClick={alternar} className="inline-flex items-center gap-1 py-2 text-xs sm:text-sm font-semibold text-[#4A5D45] hover:underline">{abierto?<ChevronUp size={16}/>:<ChevronDown size={16}/>} {abierto?"Ocultar pedidos":"Ver pedidos"}</button>
        {abierto&&<div className="mt-1 rounded-lg border border-[#E3E5DC] bg-[#F8F9F5] px-3 py-2 text-sm min-w-0">
            {error?<div role="alert" className="flex flex-wrap items-center justify-between gap-2 py-2"><span>No se pudieron consultar los pedidos.</span><button type="button" className="underline font-semibold" onClick={()=>{setError(false);setReintento(x=>x+1)}}>Reintentar</button></div>
            :!datos?<p role="status" className="py-2 text-gray-600">Consultando pedidos…</p>
            :!datos.total?<p className="py-2 text-gray-600">Ya no hay pedidos pendientes para este insumo con los filtros actuales. Actualizá la planificación.</p>
            :<>
                <p className="font-semibold text-xs text-gray-600 mb-1">{datos.total} {datos.total===1?"pedido":"pedidos"} pendientes que requieren este insumo</p>
                <ul className="divide-y divide-[#E3E5DC]">{datos.pedidos.map(p=><li key={p.pedidoId} className="py-2.5 flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2"><Link prefetch={false} className="inline-flex items-center gap-1 text-[#4A5D45] font-semibold underline break-all" href={demo?"/prueba-planificacion/pedido/"+p.pedidoId:"/admin/produccion?pedidoId="+p.pedidoId} aria-label={"Abrir pedido "+p.numero}>{p.numero}<ExternalLink size={13} className="shrink-0"/></Link>{p.enEspera&&<span className="rounded bg-amber-100 text-amber-900 px-1.5 py-0.5 text-xs">En espera</span>}</div>
                        <ul className="text-xs text-gray-600 mt-1 space-y-0.5">{p.productos.map(prod=><li key={prod.nombre} className="break-words">{prod.nombre} · ×{formato(prod.unidades)}</li>)}</ul>
                    </div>
                    <strong className="shrink-0 tabular-nums text-[#3A4031]">{formato(p.necesario)} {datos.unidad}</strong>
                </li>)}</ul>
                {datos.paginas>1&&<div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs"><span>Página {datos.pagina} de {datos.paginas}</span><div className="flex gap-3"><button type="button" disabled={datos.pagina===1} onClick={()=>mover(datos.pagina-1)} className="underline disabled:opacity-40">Anterior</button><button type="button" disabled={datos.pagina===datos.paginas} onClick={()=>mover(datos.pagina+1)} className="underline disabled:opacity-40">Siguiente</button></div></div>}
            </>}
        </div>}
    </div>
}
