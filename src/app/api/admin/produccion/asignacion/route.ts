import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import prisma from "@/lib/prisma"
import { ESTADOS_PRODUCCION, enteroPositivo, equipoWhere, nombreEquipo, registrarActividad } from "@/lib/produccion"

export async function PATCH(req: Request) {
    const session = await getServerSession(authOptions)
    const user = session?.user as { id?: string; role?: string } | undefined
    const actor = enteroPositivo(user?.id)
    if (!actor || user?.role !== "ADMIN") return NextResponse.json({ error: "No autorizado" }, { status: 401 })
    const body = await req.json().catch(() => null)
    const pedidoId = enteroPositivo(body?.pedidoId)
    const responsableId = body?.responsableId === null ? null : enteroPositivo(body?.responsableId)
    const esperado = body?.responsableActualId === null ? null : enteroPositivo(body?.responsableActualId)
    if (!pedidoId || responsableId === undefined || esperado === undefined) return NextResponse.json({ error: "Datos inválidos" }, { status: 400 })
    try {
        const result = await prisma.$transaction(async tx => {
            const [pedido] = await tx.$queryRaw<{ id: number; estado: string }[]>`
                SELECT "id", "estado" FROM "Pedido" WHERE "id" = ${pedidoId} FOR UPDATE
            `
            if (!pedido) return { status: 404, error: "Pedido no encontrado." }
            if (!ESTADOS_PRODUCCION.some(e => e === pedido.estado)) return { status: 409, error: "El pedido ya no está en producción." }
            const anterior = await tx.asignacionProduccion.findUnique({
                where: { pedidoId }, select: { responsableId: true, responsable: { select: { id: true, nombre: true, apellido: true } } },
            })
            if ((anterior?.responsableId ?? null) === responsableId) return { status: 200, responsableId }
            if ((anterior?.responsableId ?? null) !== esperado) {
                return { status: 409, error: "Otro integrante cambió el responsable. Revisá la asignación antes de volver a cambiarla.", responsableId: anterior?.responsableId ?? null }
            }
            const anteriorNombre = anterior ? nombreEquipo(anterior.responsable) : "Sin asignar"
            if (responsableId === null) {
                await tx.asignacionProduccion.deleteMany({ where: { pedidoId } })
                await registrarActividad(tx, pedidoId, actor, "Sin asignar", `${anteriorNombre} → Sin asignar`)
            } else {
                const nuevo = await tx.user.findFirst({
                    where: { AND: [{ id: responsableId }, equipoWhere()] }, select: { id: true, nombre: true, apellido: true },
                })
                if (!nuevo) return { status: 400, error: "Elegí un integrante del equipo." }
                await tx.asignacionProduccion.upsert({ where: { pedidoId }, create: { pedidoId, responsableId }, update: { responsableId } })
                await registrarActividad(tx, pedidoId, actor, anterior ? "Reasignado" : "Asignado", `${anteriorNombre} → ${nombreEquipo(nuevo)}`)
            }
            return { status: 200, responsableId }
        })
        return NextResponse.json(result, { status: result.status })
    } catch (error) {
        console.error("Error de asignación de producción:", error)
        return NextResponse.json({ error: "No se pudo guardar la asignación." }, { status: 500 })
    }
}
