"use client"

import {useId,useMemo,useRef,useState} from "react"
import {Check,ChevronDown,Search,X} from "lucide-react"
import {buscarOpcionesInsumo,type OpcionInsumo} from "@/lib/laboratorio/busqueda-insumos"
import {campo} from "./estilos"

type Props={insumos:OpcionInsumo[];value?:string;defaultValue?:string;onChange?:(codigo:string)=>void;excluidos?:readonly string[];nombre?:string;name?:string}

export default function SelectorInsumo({insumos,value,defaultValue="",onChange,excluidos=[],nombre="Insumo",name}:Props){
    const [interno,setInterno]=useState(defaultValue)
    const seleccionado=value??interno
    const elegido=insumos.find(i=>i.codigo===seleccionado)
    const [consulta,setConsulta]=useState("")
    const [abierto,setAbierto]=useState(false)
    const [activo,setActivo]=useState(-1)
    const input=useRef<HTMLInputElement>(null)
    const id=useId(),listaId=id+"-opciones"
    const {opciones,total}=useMemo(()=>buscarOpcionesInsumo(insumos,consulta,excluidos,seleccionado),[insumos,consulta,excluidos,seleccionado])
    const abrir=()=>{if(!abierto){setConsulta("");setActivo(-1);setAbierto(true)}}
    function elegir(codigo:string){
        if(value===undefined)setInterno(codigo)
        if(codigo!==seleccionado)onChange?.(codigo);setAbierto(false);setConsulta("");setActivo(-1)
    }
    const texto=elegido?`${elegido.nombre}${elegido.articulo?" · Art. "+elegido.articulo:""}`:seleccionado
    return <div className="space-y-1 min-w-0 relative" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)){setAbierto(false);setConsulta("");setActivo(-1)}}}>
        <label htmlFor={id} className="block text-sm font-medium text-[#3A4031]">{nombre}</label>
        {name&&<input type="hidden" name={name} value={seleccionado}/>}
        <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"/>
            <input ref={input} id={id} role="combobox" aria-autocomplete="list" aria-expanded={abierto} aria-controls={abierto?listaId:undefined} aria-activedescendant={abierto&&activo>=0?listaId+"-"+activo:undefined}
                autoComplete="off" className={campo+" pl-9 pr-16"} value={abierto?consulta:texto} placeholder={elegido?texto:"Buscar nombre o artículo…"}
                onFocus={abrir} onClick={abrir} onChange={e=>{setAbierto(true);setConsulta(e.target.value);setActivo(-1)}}
                onKeyDown={e=>{
                    if(e.key==="Escape"){setAbierto(false);setConsulta("");setActivo(-1);return}
                    if(e.key==="ArrowDown"||e.key==="ArrowUp"){
                        e.preventDefault();if(!abierto){abrir();return}
                        if(!opciones.length)return
                        const siguiente=e.key==="ArrowDown"?Math.min(activo+1,opciones.length-1):Math.max(activo-1,0)
                        setActivo(siguiente);document.getElementById(listaId+"-"+siguiente)?.scrollIntoView({block:"nearest"})
                    }else if(e.key==="Enter"&&abierto){e.preventDefault();const opcion=opciones[activo<0?0:activo];if(opcion)elegir(opcion.codigo)}
                }}/>
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {seleccionado&&<button type="button" aria-label={`Quitar selección de ${nombre.toLowerCase()}`} className="p-1 rounded hover:bg-gray-100" onMouseDown={e=>e.preventDefault()} onClick={()=>{elegir("");input.current?.focus()}}><X size={16}/></button>}
                <button type="button" aria-label={`Mostrar opciones de ${nombre.toLowerCase()}`} className="p-1 rounded hover:bg-gray-100" onMouseDown={e=>e.preventDefault()} onClick={()=>{if(abierto){setAbierto(false);setConsulta("");setActivo(-1)}else{input.current?.focus();abrir()}}}><ChevronDown size={16}/></button>
            </div>
        </div>
        {abierto&&<div className="rounded-xl border bg-white shadow-sm overflow-hidden sm:absolute sm:top-full sm:left-0 sm:right-0 sm:z-20">
            {opciones.length?<ul id={listaId} role="listbox" aria-label={`Coincidencias de ${nombre.toLowerCase()}`} className="max-h-48 overflow-y-auto overscroll-contain divide-y">
                {opciones.map((i,n)=><li key={i.codigo} id={listaId+"-"+n} role="option" aria-selected={i.codigo===seleccionado} className={(n===activo?"bg-[#E8EBE2] ":"hover:bg-[#F5F5F0] ")+"cursor-pointer flex items-center justify-between gap-2 px-3 py-2 text-sm"} onMouseDown={e=>e.preventDefault()} onClick={()=>elegir(i.codigo)}>
                    <div className="min-w-0"><strong className="font-medium break-words">{i.nombre}</strong>{(i.articulo||i.nombreComercial||i.unidad||i.detalle)&&<p className="text-xs text-gray-600 break-words">{[i.articulo&&"Art. "+i.articulo,i.nombreComercial,i.unidad,i.detalle].filter(Boolean).join(" · ")}</p>}</div>{i.codigo===seleccionado&&<Check size={16} className="shrink-0 text-[#4A5D45]"/>}
                </li>)}
            </ul>:<p id={listaId} role="status" className="p-3 text-sm text-gray-600">No encontramos coincidencias.</p>}
            {total>opciones.length&&<p className="border-t px-3 py-2 text-xs text-gray-600">Mostrando {opciones.length} de {total}. Escribí para acotar la búsqueda.</p>}
        </div>}
    </div>
}
