"use client"
import { useState, useMemo } from "react"
import { campo } from "@/components/admin/laboratorio/estilos"
import { Campo } from "./DemoCampos"
import { filtroInsumo } from "./inventario-demo"
import { money, type Insumo } from "./modelo-demo"

export default function DemoSelectorInsumo({insumos,value,onChange,excluidos=[],nombre="Insumo",mostrarCosto=false}:{insumos:Insumo[];value:string;onChange:(v:string)=>void;excluidos?:string[];nombre?:string;mostrarCosto?:boolean}){
    const [buscar,setBuscar]=useState("")
    const {opciones,mas}=useMemo(()=>{
        const coincide=filtroInsumo(buscar), coincidencias=insumos.filter(i=>i.codigo===value||coincide(i))
        const opciones=coincidencias.slice(0,80)
        // Keep the currently selected item visible, even after filtering or truncation.
        const elegido=insumos.find(i=>i.codigo===value)
        if(elegido&&!opciones.some(i=>i.codigo===value))opciones.push(elegido)
        return {opciones,mas:coincidencias.length>80}
    },[insumos,buscar,value])
    return <div className="space-y-1 min-w-0">
        <input className={campo} type="search" aria-label={`Buscar ${nombre.toLowerCase()}`} placeholder="Buscar nombre o artículo…" value={buscar} onChange={e=>setBuscar(e.target.value)}/>
        <Campo nombre={nombre}><select className={campo} required value={value} onChange={e=>{onChange(e.target.value);setBuscar("")}}>
            <option value="">{opciones.length?"Seleccioná del inventario":"Sin coincidencias"}</option>
            {opciones.map(i=><option key={i.codigo} value={i.codigo} disabled={i.codigo!==value&&excluidos.includes(i.codigo)}>{i.nombre}{i.articulo?" · Art. "+i.articulo:""}{i.nombreComercial?" · "+i.nombreComercial:""}{mostrarCosto?" · "+money(i.costo):" ("+i.unidad+")"}</option>)}
        </select></Campo>
        {mas&&<p className="text-xs text-gray-600">Escribí para acotar las opciones.</p>}
    </div>
}
