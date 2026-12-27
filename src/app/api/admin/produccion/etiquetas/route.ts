import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import prisma from "@/lib/prisma"
import { enteroPositivo, registrarActividad } from "@/lib/produccion"
import { normalizarEtiqueta, MAX_ETIQUETAS } from "@/lib/etiquetas-produccion"

export async function PATCH(req: Request) {
    const session = await getServerSession(authOptions)
    const user = session?.user as { id?: string; role?: string } | undefined
    const actorId = enteroPositivo(user?.id)
    const json = (data: object, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } })
    if (!actorId || user?.role !== "ADMIN") return json({ error: "No autorizado" }, 401)
    const body = await req.json().catch(() => null)
    const pedidoId = enteroPositivo(body?.pedidoId)
    const etiqueta = normalizarEtiqueta(body?.texto)
    if (!pedidoId || !etiqueta || typeof body?.quitar !== "boolean") return json({ error: "Etiqueta inválida (máximo 40 caracteres)." }, 400)
    try {
        const result = await prisma.$transaction(async tx => {
            const locked = await tx.$queryRaw<{ id: number }[]>`SELECT "id" FROM "Pedido" WHERE "id" = ${pedidoId} FOR UPDATE`
            if (!locked.length) return { error: "Pedido no encontrado", status: 404 }
            const where = { pedidoId, clave: etiqueta.clave }
            const existing = await tx.etiquetaProduccion.findFirst({ where })
            if (body.quitar && existing) {
                await tx.etiquetaProduccion.deleteMany({ where })
                await registrarActividad(tx, pedidoId, actorId, "Etiqueta quitada", existing.texto)
            } else if (!body.quitar && !existing) {
                if (await tx.etiquetaProduccion.count({ where: { pedidoId } }) >= MAX_ETIQUETAS) return { error: "Máximo 10 etiquetas por pedido.", status: 400 }
                await tx.etiquetaProduccion.create({ data: { pedidoId, ...etiqueta } })
                await registrarActividad(tx, pedidoId, actorId, "Etiqueta agregada", etiqueta.texto)
            }
            const etiquetas = await tx.etiquetaProduccion.findMany({ where: { pedidoId }, select: { clave: true, texto: true }, orderBy: { clave: "asc" } })
            return { etiquetas }
        })
        return "error" in result ? json({ error: result.error }, result.status) : json(result)
    } catch (error) {
        console.error("Error guardando etiqueta:", error)
        return json({ error: "No se pudo guardar la etiqueta." }, 500)
    }
}
