import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import prisma from "@/lib/prisma"
import { enteroPositivo } from "@/lib/produccion"
import { normalizarEtiqueta, MAX_ETIQUETAS } from "@/lib/etiquetas-produccion"

const json = (data: object, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } })
async function autorizado() {
    const user = (await getServerSession(authOptions))?.user as {id?:string;role?:string}|undefined
    return !!enteroPositivo(user?.id) && user?.role === "ADMIN"
}
export async function GET(req: Request) {
    if (!await autorizado()) return json({error:"No autorizado"},401)
    const q = normalizarEtiqueta(new URL(req.url).searchParams.get("q"))?.clave
    const etiquetas = await prisma.etiquetaCliente.findMany({ where:q?{clave:{contains:q}}:undefined, select:{clave:true,texto:true}, orderBy:{clave:"asc"}, take:100 })
    return json({etiquetas})
}
export async function PATCH(req: Request) {
    if (!await autorizado()) return json({error:"No autorizado"},401)
    const body = await req.json().catch(()=>null)
    const userId = enteroPositivo(body?.userId)
    const etiqueta = normalizarEtiqueta(body?.texto)
    if (!userId || !etiqueta || typeof body?.quitar !== "boolean") return json({error:"Etiqueta inválida."},400)
    try {
        const result = await prisma.$transaction(async tx=>{
            const locked = await tx.$queryRaw<{id:number}[]>`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`
            if (!locked.length) return {error:"Cliente no encontrado",status:404}
            const where = {userId,clave:etiqueta.clave}
            if (body.quitar) await tx.clienteEtiqueta.deleteMany({where})
            else if (!await tx.clienteEtiqueta.findUnique({where:{userId_clave:where}})) {
                if (await tx.clienteEtiqueta.count({where:{userId}}) >= MAX_ETIQUETAS) return {error:"Máximo 10 etiquetas por cliente.",status:400}
                await tx.etiquetaCliente.upsert({where:{clave:etiqueta.clave},update:{},create:etiqueta})
                await tx.clienteEtiqueta.create({data:where})
            }
            const rows = await tx.clienteEtiqueta.findMany({where:{userId},select:{etiqueta:{select:{clave:true,texto:true}}},orderBy:{clave:"asc"}})
            return {etiquetas:rows.map(row=>row.etiqueta)}
        })
        return "error" in result ? json({error:result.error},result.status) : json(result)
    } catch (error) {
        console.error("Error guardando etiqueta de cliente",error)
        return json({error:"No se pudo guardar la etiqueta."},500)
    }
}
