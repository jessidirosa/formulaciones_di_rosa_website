import { NextResponse } from "next/server"
import { createHash } from "node:crypto"
import { actorLaboratorio } from "@/lib/laboratorio/acceso"
import { leerExcel, resumenImportacion, advertenciasImportacion } from "@/lib/laboratorio/importar"
import { LabError } from "@/lib/laboratorio/calculos"
import prisma from "@/lib/prisma"
import {persistirImportacion} from "@/lib/laboratorio/persistir-importacion"

export const runtime = "nodejs"
export const maxDuration = 60

export async function POST(req: Request) {
    const actor=await actorLaboratorio()
    if(!actor) return NextResponse.json({error:"No autorizado."},{status:401})
    if(Number(req.headers.get("content-length"))>4_200_000) return NextResponse.json({error:"El archivo supera el límite de 4 MB."},{status:413})
    // Same-origin POST only; never accept cross-site authenticated imports.
    if(req.headers.get("origin")!==new URL(req.url).origin) return NextResponse.json({error:"Origen inválido."},{status:403})
    try{
        const form=await req.formData(), file=form.get("archivo")
        if(!(file instanceof File)||!file.name.toLowerCase().endsWith(".xlsx")||file.size>4_000_000) throw new LabError("Seleccioná el Excel .xlsx (máximo 4 MB).")
        if(await prisma.labImportacion.findUnique({where:{id:1}})) throw new LabError("La importación inicial ya fue realizada.")
        const bytes=Buffer.from(await file.arrayBuffer()), hash=createHash("sha256").update(bytes).digest("hex")
        const data=await leerExcel(bytes), resumen=resumenImportacion(data)
        if(form.get("accion")==="previsualizar") return NextResponse.json({resumen,hash,advertencias:advertenciasImportacion(data)})
        if(form.get("accion")!=="importar"||form.get("hash")!==hash) throw new LabError("Revisá primero la vista previa del mismo archivo.")
        await persistirImportacion(prisma,data,file.name,actor.id)
        return NextResponse.json({resumen,ok:true})
    }catch(e){
        if(e instanceof LabError)return NextResponse.json({error:e.message},{status:400})
        console.error("Error de importación de laboratorio",e instanceof Error?e.name:"desconocido")
        return NextResponse.json({error:"No se pudo importar el archivo. No se guardó una importación parcial."},{status:500})
    }
}
