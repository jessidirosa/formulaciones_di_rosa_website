import { NextResponse } from "next/server"
import { createHash } from "node:crypto"
import { actorLaboratorio } from "@/lib/laboratorio/acceso"
import { leerExcel, resumenImportacion } from "@/lib/laboratorio/importar"
import { LabError } from "@/lib/laboratorio/calculos"
import prisma from "@/lib/prisma"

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
        if(form.get("accion")==="previsualizar") return NextResponse.json({resumen,hash})
        if(form.get("accion")!=="importar"||form.get("hash")!==hash) throw new LabError("Revisá primero la vista previa del mismo archivo.")
        await prisma.$transaction(async tx=>{
            // Serializes imports and blocks concurrent writes to the new module only.
            await tx.$executeRaw`LOCK TABLE "LabInsumo", "LabProveedor", "LabFormula", "LabEnvase", "LabPresentacion", "LabImportacion" IN SHARE ROW EXCLUSIVE MODE`
            const existentes=await Promise.all([tx.labInsumo.count(),tx.labProveedor.count(),tx.labFormula.count(),tx.labEnvase.count(),tx.labPresentacion.count(),tx.labImportacion.count()])
            if(existentes.some(Boolean)) throw new LabError("La importación inicial requiere el módulo vacío; no se sobrescriben datos.")
            await tx.labInsumo.createMany({data:data.insumos})
            await tx.labProveedor.createMany({data:data.proveedores})
            const proveedores=new Map((await tx.labProveedor.findMany({select:{id:true,clave:true}})).map(p=>[p.clave,p.id]))
            await tx.labFormula.createMany({data:data.formulas})
            await tx.labComponente.createMany({data:data.componentes})
            await tx.labCompra.createMany({data:data.compras.map(({claveProveedor,...c})=>({...c,proveedorId:claveProveedor?proveedores.get(claveProveedor):null,actorId:actor.id}))})
            await tx.labEnvase.createMany({data:data.envases})
            await tx.labEnvasePieza.createMany({data:data.piezas})
            await tx.labPresentacion.createMany({data:data.presentaciones})
            await tx.labKitPieza.createMany({data:data.kits})
            await tx.labImportacion.create({data:{id:1,archivo:file.name.slice(0,255),resumen,actorId:actor.id}})
        },{timeout:30000,maxWait:5000})
        return NextResponse.json({resumen,ok:true})
    }catch(e){
        if(e instanceof LabError)return NextResponse.json({error:e.message},{status:400})
        console.error("Error de importación de laboratorio",e instanceof Error?e.name:"desconocido")
        return NextResponse.json({error:"No se pudo importar el archivo. No se guardó una importación parcial."},{status:500})
    }
}
