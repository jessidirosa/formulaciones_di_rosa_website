import type { EtiquetaProduccion } from "@/lib/etiquetas-produccion"

export default function EtiquetasClienteVisibles({etiquetas=[]}:{etiquetas?:EtiquetaProduccion[]}) {
    if(!etiquetas.length)return null
    return <div className="my-2 flex flex-wrap items-center gap-1.5" aria-label="Etiquetas del cliente">
        <span className="text-xs font-semibold text-indigo-800">Cliente:</span>
        {etiquetas.map(e=><span key={e.clave} className="rounded-full bg-indigo-50 text-indigo-800 px-2.5 py-1 text-xs font-semibold break-words">{e.texto}</span>)}
    </div>
}
