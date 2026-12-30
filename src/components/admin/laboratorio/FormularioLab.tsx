"use client"
import { useActionState, useEffect, useRef, startTransition, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { guardarLaboratorio, type LabResultado } from "@/app/admin/laboratorio/actions"
import {boton} from "./estilos"

export default function FormularioLab({accion,children,submit="Guardar",className="",onSaved}:{accion:string;children:ReactNode;submit?:string;className?:string;onSaved?:(destino?:string)=>void}){
    const [state, action,pending]=useActionState<LabResultado,FormData>(guardarLaboratorio,{ok:false,mensaje:""})
    const router=useRouter(), ref=useRef<HTMLFormElement>(null), bloqueo=useRef(false), handled=useRef<LabResultado|null>(null)
    useEffect(()=>{
        if(pending)return
        bloqueo.current=false
        if(!state.ok||handled.current===state)return
        handled.current=state
        if(onSaved){onSaved(state.destino);return}
        if(state.ok&&state.destino)router.push(state.destino)
        else if(state.ok&&(accion==="compra"||accion==="compra-unitaria"||accion==="movimiento"||accion==="componente"||accion==="pieza-envase"))ref.current?.reset()
    },[state,pending,accion,router,onSaved])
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
