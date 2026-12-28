import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import prisma from "@/lib/prisma"
import { ESTADOS_PRODUCCION, enteroPositivo, registrarActividad } from "@/lib/produccion"

export async function PATCH(req: Request) {
    const session = await getServerSession(authOptions)
    const user = session?.user as { id?: string; role?: string } | undefined
    const actor = enteroPositivo(user?.id)
    if (!actor || user?.role !== "ADMIN") {
        return NextResponse.json({ error: "No autorizado" }, { status: 401 })
    }
    const body = await req.json().catch(() => null)
    const itemId = enteroPositivo(body?.itemId)
    if (!itemId || typeof body?.preparado !== "boolean") {
        return NextResponse.json({ error: "Datos inválidos" }, { status: 400 })
    }
    try {
        const result = await prisma.$transaction(async tx => {
            // Lock the order first (same order as order editing), then re-read and lock the line.
            const [pedido] = await tx.$queryRaw<{ id: number; estado: string }[]>`
                SELECT p."id", p."estado" FROM "Pedido" p
                JOIN "PedidoItem" i ON i."pedidoId" = p."id"
                WHERE i."id" = ${itemId} FOR UPDATE OF p
            `
            if (!pedido) return { status: 404 as const, error: "El producto ya no está en el pedido." }
            if (!ESTADOS_PRODUCCION.some(e => e === pedido.estado)) {
                return { status: 409 as const, error: "El pedido ya no está pendiente de elaboración." }
            }
            const interno = await tx.estadoProduccion.findUnique({ where: { pedidoId: pedido.id }, select: { estado: true } })
            if (interno?.estado === "FINALIZADO") return { status: 409 as const, error: "Reabrí el pedido antes de cambiar su checklist." }
            const [item] = await tx.$queryRaw<{ id: number; nombreProducto: string; cantidad: number }[]>`
                SELECT "id", "nombreProducto", "cantidad" FROM "PedidoItem" WHERE "id" = ${itemId} AND "pedidoId" = ${pedido.id}
                    AND "cantidad" > 0 FOR UPDATE
            `
            if (!item) return { status: 409 as const, error: "El producto cambió. Actualizá la lista." }
            const anterior = await tx.preparacionItem.findUnique({ where: { pedidoItemId: itemId }, select: { pedidoItemId: true } })
            const detalle = `${item.nombreProducto} ×${item.cantidad}`
            if (body.preparado) {
                // Repeated checks are idempotent: do not overwrite original author/time.
                const preparacion = await tx.preparacionItem.upsert({
                    where: { pedidoItemId: itemId },
                    create: { pedidoItemId: itemId, preparadoPorId: actor },
                    update: {},
                    select: { preparadoEn: true, preparadoPor: { select: { nombre: true, apellido: true } } },
                })
                if (!anterior) await registrarActividad(tx, pedido.id, actor, "Preparado", detalle)
                return { status: 200 as const, preparado: true, preparacion }
            }
            await tx.preparacionItem.deleteMany({ where: { pedidoItemId: itemId } })
            if (anterior) await registrarActividad(tx, pedido.id, actor, "Desmarcado", detalle)
            return { status: 200 as const, preparado: false, preparacion: null }
        })
        return NextResponse.json(result, { status: result.status })
    } catch (error) {
        console.error("Error guardando checklist:", error)
        return NextResponse.json({ error: "No se pudo guardar. Intentá nuevamente." }, { status: 500 })
    }
}
