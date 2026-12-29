"use client"
import { useEffect, useState } from "react"
import { campo } from "@/components/admin/laboratorio/estilos"
import { decimal } from "./precios-demo"

const textoNumero = (n: number) => Number.isFinite(n) && n!==0 ? n.toLocaleString("es-AR",{useGrouping:false,maximumFractionDigits:6}) : ""
type Props={name?:string; defaultValue?:string; required?:boolean; entero?:boolean; placeholder?:string}
export function DecimalCampo({name,defaultValue,required,entero,placeholder}:Props) {
    return <input type="text" name={name} inputMode={entero?"numeric":"decimal"} pattern={entero?"[0-9]+":"([0-9]+([.,][0-9]{1,6})?|[.,][0-9]{1,6})"} title={entero?"Ingresá unidades enteras":"Usá hasta seis decimales, sin separadores de miles (ej. 0,1)."} className={campo} defaultValue={defaultValue} required={required} placeholder={placeholder} maxLength={20}/>
}

// Preserve intermediate decimal text such as "0,"; never coerce it back to 0 while typing.
export function DecimalControl({value,onChange,entero,placeholder,required=true}:Omit<Props,"name"|"defaultValue">&{value:number;onChange:(v:number)=>void}) {
    const [texto,setTexto]=useState(()=>textoNumero(value))
    useEffect(()=>{
        const parsed=texto===""?0:decimal(texto)
        if(!Object.is(parsed,value)) setTexto(textoNumero(value))
    },[value,texto])
    return <input type="text" inputMode={entero?"numeric":"decimal"} pattern={entero?"[0-9]+":"([0-9]+([.,][0-9]{1,6})?|[.,][0-9]{1,6})"} title={entero?"Ingresá unidades enteras":"Usá hasta seis decimales, sin separadores de miles (ej. 0,1)."} value={texto} required={required} className={campo} placeholder={placeholder} maxLength={20} onChange={e=>{const s=e.target.value;setTexto(s);onChange(s===""?0:decimal(s))}}/>
}
