import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import prisma from "@/lib/prisma"
import { enteroPositivo, nombreEquipo, registrarActividad } from "@/lib/produccion"
import { MAX_NOTA, tipoNotaValido, etiquetaNota } from "@/lib/notas-produccion"

const noStore = { "Cache-Control": "private, no-store" }
async function actorAdmin() {
    const session = await getServerSession(authOptions)
    const user = session?.user as { id?: string; role?: string } | undefined
    return user?.role === "ADMIN" ? enteroPositivo(user.id) : undefined
}
function respuestaError(error: string, status: number) {
    return NextResponse.json({ error }, { status, headers: noStore })
}
const select = {
    id: true, tipo: true, texto: true, autorNombre: true, creadaEn: true, resueltaEn: true, resueltaPorNombre: true,
} as const

export async function GET(req: Request) {
    if (!await actorAdmin()) return respuestaError("No autorizado", 401)
    const query = new URL(req.url).searchParams
    const pedidoId = enteroPositivo(query.get("pedidoId"))
    const antes = enteroPositivo(query.get("antes"))
    const resueltas = query.get("resueltas") === "true"
    if (!pedidoId) return respuestaError("Pedido inválido", 400)
    const [notas, pendientes] = await Promise.all([
        prisma.notaProduccion.findMany({
            where: { pedidoId, resueltaEn: resueltas ? { not: null } : null, ...(antes ? { id: { lt: antes } } : {}) },
            orderBy: { id: "desc" }, take: 21, select,
        }),
        prisma.notaProduccion.count({ where: { pedidoId, resueltaEn: null } }),
    ])
    return NextResponse.json({ notas: notas.slice(0, 20), pendientes, hayMas: notas.length > 20 }, { headers: noStore })
}

export async function POST(req: Request) {
    const actorId = await actorAdmin()
    if (!actorId) return respuestaError("No autorizado", 401)
    const body = await req.json().catch(() => null)
    const pedidoId = enteroPositivo(body?.pedidoId)
    const texto = typeof body?.texto === "string" ? body.texto.trim() : ""
    const tipo = body?.tipo
    if (!pedidoId || !tipoNotaValido(tipo) || !texto || texto.length > MAX_NOTA) return respuestaError("Completá una nota válida (máximo 1000 caracteres).", 400)
    try {
        const nota = await prisma.$transaction(async tx => {
            const pedido = await tx.pedido.findUnique({ where: { id: pedidoId }, select: { id: true } })
            if (!pedido) return null
            const autor = await tx.user.findUniqueOrThrow({ where: { id: actorId }, select: { id: true, nombre: true, apellido: true } })
            const nota = await tx.notaProduccion.create({
                data: { pedidoId, tipo, texto, autorId: actorId, autorNombre: nombreEquipo(autor) }, select,
            })
            await registrarActividad(tx, pedidoId, actorId, "Nota interna agregada", `${etiquetaNota(tipo)} #${nota.id}`)
            return nota
        })
        if (!nota) return respuestaError("Pedido no encontrado", 404)
        return NextResponse.json({ nota }, { status: 201, headers: noStore })
    } catch (error) {
        console.error("Error guardando nota interna:", error)
        return respuestaError("No se pudo guardar la nota. Intentá nuevamente.", 500)
    }
}

export async function PATCH(req: Request) {
    const actorId = await actorAdmin()
    if (!actorId) return respuestaError("No autorizado", 401)
    const body = await req.json().catch(() => null)
    const pedidoId = enteroPositivo(body?.pedidoId)
    const notaId = enteroPositivo(body?.notaId)
    if (!pedidoId || !notaId || typeof body?.resuelta !== "boolean") return respuestaError("Datos inválidos", 400)
    try {
        const encontrada = await prisma.$transaction(async tx => {
            // Conditional update means simultaneous resolve/reopen is idempotent, with one audit event.
            const nota = await tx.notaProduccion.findFirst({ where: { id: notaId, pedidoId }, select: { id: true, tipo: true } })
            if (!nota) return false
            const autor = await tx.user.findUniqueOrThrow({ where: { id: actorId }, select: { id: true, nombre: true, apellido: true } })
            const result = await tx.notaProduccion.updateMany({
                where: { id: notaId, pedidoId, resueltaEn: body.resuelta ? null : { not: null } },
                data: { resueltaEn: body.resuelta ? new Date() : null, resueltaPorId: body.resuelta ? actorId : null,
                    resueltaPorNombre: body.resuelta ? nombreEquipo(autor) : null },
            })
            if (result.count) await registrarActividad(tx, pedidoId, actorId, body.resuelta ? "Nota interna resuelta" : "Nota interna reabierta", `${etiquetaNota(nota.tipo)} #${notaId}`)
            return true
        })
        if (!encontrada) return respuestaError("Nota no encontrada en este pedido", 404)
        return NextResponse.json({ ok: true }, { headers: noStore })
    } catch (error) {
        console.error("Error cambiando nota interna:", error)
        return respuestaError("No se pudo actualizar la nota.", 500)
    }
}
