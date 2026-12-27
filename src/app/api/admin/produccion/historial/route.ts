import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import prisma from "@/lib/prisma"
import { enteroPositivo } from "@/lib/produccion"

export async function GET(req: Request) {
    const session = await getServerSession(authOptions)
    if ((session?.user as { role?: string } | undefined)?.role !== "ADMIN") return NextResponse.json({ error: "No autorizado" }, { status: 401 })
    const query = new URL(req.url).searchParams
    const pedidoId = enteroPositivo(query.get("pedidoId"))
    const antes = enteroPositivo(query.get("antes"))
    if (!pedidoId) return NextResponse.json({ error: "Datos inválidos" }, { status: 400 })
    const rows = await prisma.actividadProduccion.findMany({
        where: { pedidoId, ...(antes ? { id: { lt: antes } } : {}) },
        orderBy: { id: "desc" }, take: 21, select: { id: true, actorNombre: true, accion: true, detalle: true, creadoEn: true },
    })
    return NextResponse.json({ actividades: rows.slice(0, 20), hayMas: rows.length > 20 }, { headers: { "Cache-Control": "private, no-store" } })
}
