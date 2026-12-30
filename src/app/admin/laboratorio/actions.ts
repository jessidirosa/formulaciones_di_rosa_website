"use server"
import { revalidatePath } from "next/cache"
import { Prisma } from "@prisma/client"
import { actorLaboratorio } from "@/lib/laboratorio/acceso"
import { ejecutarOperacion } from "@/lib/laboratorio/operaciones"
import { LabError } from "@/lib/laboratorio/calculos"

export type LabResultado = { ok: boolean; mensaje: string; destino?: string }
export async function guardarLaboratorio(_: LabResultado, datos: FormData): Promise<LabResultado> {
    const actor=await actorLaboratorio()
    if(!actor) return {ok:false,mensaje:"No autorizado. Volvé a iniciar sesión."}
    try {
        const resultado=await ejecutarOperacion(datos,actor)
        revalidatePath("/admin/laboratorio","layout")
        return {ok:true,mensaje:"Cambios guardados.",destino:resultado?"/admin/laboratorio?"+new URLSearchParams(Object.entries(resultado).filter((e):e is [string,string]=>typeof e[1]==="string")).toString():undefined}
    }catch(e){
        if(e instanceof LabError) return {ok:false,mensaje:e.message}
        if(e instanceof Prisma.PrismaClientKnownRequestError){
            if(e.code==="P2002") return {ok:false,mensaje:"Ese código, nombre o vínculo ya está registrado."}
            if(e.code==="P2025"||e.code==="P2003") return {ok:false,mensaje:"La ficha relacionada ya no está disponible. Actualizá la pantalla."}
        }
        // Avoid logging confidential formulas/form data.
        console.error("Error de operación de laboratorio",e instanceof Error?e.name:"desconocido")
        return {ok:false,mensaje:"No se pudo guardar. Actualizá e intentá nuevamente."}
    }
}
