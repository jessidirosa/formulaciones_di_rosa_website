"use client"
import { useActionState, useEffect, useRef, startTransition, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { guardarLaboratorio, type LabResultado } from "@/app/admin/laboratorio/actions"
import {boton} from "./estilos"

export default function FormularioLab({accion,children,submit="Guardar",className=""}:{accion:string;children:ReactNode;submit?:string;className?:string}){
    const [state, action,pending]=useActionState<LabResultado,FormData>(guardarLaboratorio,{ok:false,mensaje:""})
    const router=useRouter(), ref=useRef<HTMLFormElement>(null), bloqueo=useRef(false)
    useEffect(()=>{
        if(pending)return
        bloqueo.current=false
        if(state.ok&&state.destino)router.push(state.destino)
        else if(state.ok&&(accion==="compra"||accion==="movimiento"||accion==="componente"||accion==="pieza-envase"))ref.current?.reset()
    },[state,pending,accion,router])
    return <form ref={ref} onSubmit={e=>{
        e.preventDefault()
        if(pending||bloqueo.current)return
        bloqueo.current=true
        const data=new FormData(e.currentTarget)
        data.set("solicitudId",crypto.randomUUID())
        startTransition(()=>action(data))
    }} className={"space-y-3 "+className}>
        <input type="hidden" name="accion" value={accion}/>
        {children}
        <div className="flex flex-wrap items-center gap-3"><button type="submit" className={boton} disabled={pending}>{pending?"Guardando…":submit}</button>{state.mensaje&&<p aria-live="polite" className={"text-sm "+(state.ok?"text-green-800":"text-red-700")}>{state.mensaje}</p>}</div>
    </form>
}
