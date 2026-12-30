"use client"
import {useMemo} from "react"
import SelectorInsumo from "@/components/admin/laboratorio/SelectorInsumo"
import {money,type Insumo} from "./modelo-demo"

export default function DemoSelectorInsumo({insumos,value,onChange,excluidos=[],nombre="Insumo",mostrarCosto=false}:{insumos:Insumo[];value:string;onChange:(v:string)=>void;excluidos?:string[];nombre?:string;mostrarCosto?:boolean}){
    const opciones=useMemo(()=>insumos.map(i=>({codigo:i.codigo,nombre:i.nombre,tipo:i.tipo,unidad:i.unidad,articulo:i.articulo,nombreComercial:i.nombreComercial,detalle:mostrarCosto?money(i.costo):undefined})),[insumos,mostrarCosto])
    return <SelectorInsumo insumos={opciones} value={value} onChange={onChange} excluidos={excluidos} nombre={nombre}/>
}
