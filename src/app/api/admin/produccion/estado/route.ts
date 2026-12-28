import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import prisma from "@/lib/prisma"
import { ESTADOS_PRODUCCION, enteroPositivo, registrarActividad } from "@/lib/produccion"

const estadoValido = (e: unknown) => e === null || e === "EN_ESPERA" || e === "FINALIZADO"
export async function PATCH(req: Request) {
    const session = await getServerSession(authOptions)
    const user = session?.user as { id?: string; role?: string } | undefined
    const actor = enteroPositivo(user?.id)
    if (!actor || user?.role !== "ADMIN") return NextResponse.json({ error: "No autorizado" }, { status: 401 })
    const body = await req.json().catch(() => null)
    const pedidoId = enteroPositivo(body?.pedidoId)
    if (!pedidoId || !estadoValido(body?.estado) || !estadoValido(body?.estadoActual)) return NextResponse.json({ error: "Datos inválidos" }, { status: 400 })
    const ids: number[] | undefined = Array.isArray(body.itemIds) && body.itemIds.every((id: unknown) => typeof id === "number" && enteroPositivo(id)) ? body.itemIds : undefined
    try {
        const result = await prisma.$transaction(async tx => {
            const [pedido] = await tx.$queryRaw<{ id: number; estado: string }[]>`SELECT "id", "estado" FROM "Pedido" WHERE "id" = ${pedidoId} FOR UPDATE`
            if (!pedido) return { status: 404, error: "Pedido no encontrado." }
            if (!ESTADOS_PRODUCCION.some(e => e === pedido.estado)) return { status: 409, error: "El pedido ya salió del laboratorio." }
            const actual = await tx.estadoProduccion.findUnique({ where: { pedidoId }, select: { estado: true } })
            const previo = actual?.estado ?? null
            if (previo === body.estado) return { status: 200, estado: previo }
            if (previo !== body.estadoActual) return { status: 409, error: "Otro integrante modificó el pedido. Actualizá la lista." }
            if (previo === "FINALIZADO" && body.estado !== null) return { status: 409, error: "Reabrí el pedido primero." }
            if (body.estado === "FINALIZADO") {
                const items = await tx.pedidoItem.findMany({ where: { pedidoId }, select: { id: true, cantidad: true } })
                const esperados = new Set(ids)
                if (!items.length || items.some(i => i.cantidad <= 0) || !ids || ids.length !== items.length || esperados.size !== ids.length || items.some(i => !esperados.has(i.id))) return { status: 409, error: "Los productos cambiaron o tienen cantidades inválidas. Actualizá el pedido." }
                await tx.preparacionItem.createMany({ data: items.map(i => ({ pedidoItemId: i.id, preparadoPorId: actor })), skipDuplicates: true })
            }
            if (body.estado === null) await tx.estadoProduccion.deleteMany({ where: { pedidoId } })
            else await tx.estadoProduccion.upsert({ where: { pedidoId }, create: { pedidoId, estado: body.estado }, update: { estado: body.estado } })
            await registrarActividad(tx, pedidoId, actor, body.estado === "FINALIZADO" ? "Producción finalizada" : body.estado === "EN_ESPERA" ? "En espera" : "Producción reabierta", body.estado === "FINALIZADO" ? "Todos los productos preparados. Falta embalaje/entrega." : body.estado === "EN_ESPERA" ? "Visible en producción; excluido de impresión." : "Devuelto a la vista activa.")
            return { status: 200, estado: body.estado }
        })
        return NextResponse.json(result, { status: result.status })
    } catch (error) {
        console.error("Error actualizando estado interno:", error)
        return NextResponse.json({ error: "No se pudo guardar. Intentá nuevamente." }, { status: 500 })
    }
}
