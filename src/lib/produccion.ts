import { Prisma } from "@prisma/client"
import prisma from "@/lib/prisma"
import {etiquetasClientesPorPedido,filtroEtiquetaPedido} from "@/lib/etiquetas-cliente"

export const ESTADOS_PRODUCCION = ["confirmado", "en_produccion"] as const
export const PEDIDOS_POR_PAGINA = 20
export const GRUPOS_POR_PAGINA = 40

export function enteroPositivo(value: unknown): number | undefined {
    const n = typeof value === "number" || typeof value === "string" ? Number(value) : NaN
    return Number.isSafeInteger(n) && n > 0 && n <= 2147483647 ? n : undefined
}

export function paginaValida(value: unknown, total: number, size: number) {
    return Math.min(enteroPositivo(value) ?? 1, Math.max(1, Math.ceil(total / size)))
}

export type ItemChecklist = {
    id: number
    nombreProducto: string
    cantidad: number
    notas: string | null
    preparacion: { preparadoEn: string; preparadoPor: { nombre: string | null; apellido: string | null } | null } | null
}
export type Responsable = { id: number; nombre: string }
export type Actividad = { id: number; actorNombre: string; accion: string; detalle: string; creadoEn: string }

export function nombreEquipo(u: { id: number; nombre: string | null; apellido: string | null }) {
    return [u.nombre, u.apellido].filter(Boolean).join(" ") || `Usuario #${u.id}`
}
export function equipoWhere(): Prisma.UserWhereInput {
    return { OR: [{ role: "ADMIN" }, ...(process.env.ADMIN_EMAIL ? [{ email: process.env.ADMIN_EMAIL }] : [])] }
}
export async function listarEquipo(): Promise<Responsable[]> {
    const usuarios = await prisma.user.findMany({
        where: equipoWhere(), select: { id: true, nombre: true, apellido: true }, orderBy: [{ nombre: "asc" }, { id: "asc" }],
    })
    return usuarios.map(u => ({ id: u.id, nombre: nombreEquipo(u) }))
}
export async function registrarActividad(tx: Prisma.TransactionClient, pedidoId: number, actorId: number, accion: string, detalle: string) {
    const actor = await tx.user.findUniqueOrThrow({ where: { id: actorId }, select: { id: true, nombre: true, apellido: true } })
    await tx.actividadProduccion.create({ data: { pedidoId, actorId, actorNombre: nombreEquipo(actor), accion, detalle } })
}
export type EstadoInterno = "EN_ESPERA" | "FINALIZADO"
export type PedidoChecklist = {
    estadoInterno: EstadoInterno | null
    etiquetasProduccion: { clave: string; texto: string }[]
    etiquetasCliente?: { clave: string; texto: string }[]
    id: number
    numero: string
    nombreCliente: string | null
    apellidoCliente: string | null
    fechaEstimadaEnvio: string | null
    notasCliente: string | null
    responsableId: number | null
    notasInternasPendientes: number
    items: ItemChecklist[]
}
export type GrupoProduccion = {
    referencia: number
    nombreProducto: string
    productoId: number | null
    notas: string | null
    cantidad: number
    pedidos: number
}

export type FiltrosProduccion = { pagina?: string; search?: string; grupo?: string; responsable?: number | "sin"; etiqueta?: string; pedidoId?: number; finalizados?: boolean; imprimir?: boolean }
export async function filtroPedidosProduccion({ search, grupo, responsable, etiqueta, pedidoId, finalizados, imprimir }: FiltrosProduccion) {
    const term = search?.trim().slice(0, 120)
    const ref = enteroPositivo(grupo)
    const referencia = ref ? await prisma.pedidoItem.findUnique({
        where: { id: ref },
        select: { id: true, productoId: true, nombreProducto: true, notas: true },
    }) : null
    const where: Prisma.PedidoWhereInput = {
        estado: { in: [...ESTADOS_PRODUCCION] },
        items: { some: {} },
    }
    if (imprimir) where.estadoProduccion = { is: null }
    else if (finalizados) where.estadoProduccion = { is: { estado: "FINALIZADO" } }
    else where.AND = [{ OR: [{ estadoProduccion: { is: null } }, { estadoProduccion: { is: { estado: "EN_ESPERA" } } }] }]
    if (responsable === "sin") where.asignacionProduccion = { is: null }
    else if (responsable) where.asignacionProduccion = { is: { responsableId: responsable } }
    if (term) where.OR = [
        { numero: { contains: term, mode: "insensitive" } },
        { nombreCliente: { contains: term, mode: "insensitive" } },
        { apellidoCliente: { contains: term, mode: "insensitive" } },
        { items: { some: { nombreProducto: { contains: term, mode: "insensitive" } } } },
    ]
    if (grupo) {
        // A reference that has been edited/deleted must never silently select all orders.
        const match: Prisma.PedidoItemWhereInput = !referencia
            ? { id: -1 }
            : referencia.notas
                ? { id: referencia.id }
                : {
                    productoId: referencia.productoId,
                    nombreProducto: referencia.nombreProducto,
                    OR: [{ notas: null }, { notas: "" }],
                }
        where.items = { some: match }
    }
    if (etiqueta) where.AND = [...(Array.isArray(where.AND) ? where.AND : []), await filtroEtiquetaPedido(etiqueta)]
    if (pedidoId) where.id = pedidoId
    return { where, referencia }
}
export async function listarPedidosProduccion(filtros: FiltrosProduccion) {
    const { where, referencia } = await filtroPedidosProduccion(filtros)
    const pagina = filtros.pagina
    const [total, imprimibles] = await Promise.all([prisma.pedido.count({ where }), filtros.finalizados ? Promise.resolve(0) : prisma.pedido.count({ where: { ...where, estadoProduccion: { is: null } } })])
    const actual = paginaValida(pagina, total, PEDIDOS_POR_PAGINA)
    const rows = await prisma.pedido.findMany({
        where,
        orderBy: [{ fechaEstimadaEnvio: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }, { id: "asc" }],
        skip: (actual - 1) * PEDIDOS_POR_PAGINA,
        take: PEDIDOS_POR_PAGINA,
        select: {
            id: true, userId:true, emailCliente:true, numero: true, nombreCliente: true, apellidoCliente: true,
            estadoProduccion: { select: { estado: true } },
            etiquetasProduccion: { select: { clave: true, texto: true }, orderBy: { clave: "asc" } },
            fechaEstimadaEnvio: true, notasCliente: true, _count: { select: { notasProduccion: { where: { resueltaEn: null } } } }, asignacionProduccion: { select: { responsableId: true } },
            items: {
                orderBy: { id: "asc" },
                select: {
                    id: true, nombreProducto: true, cantidad: true, notas: true,
                    preparacion: { select: { preparadoEn: true, preparadoPor: { select: { nombre: true, apellido: true } } } },
                },
            },
        },
    })
    const etiquetasCliente=await etiquetasClientesPorPedido(rows)
    const pedidos: PedidoChecklist[] = rows.map(({ asignacionProduccion, estadoProduccion, _count, userId, emailCliente, ...p }) => ({
        etiquetasCliente:etiquetasCliente.get(p.id)??[],
        estadoInterno: (estadoProduccion?.estado as EstadoInterno | undefined) ?? null,
        ...p, notasInternasPendientes: _count.notasProduccion, responsableId: asignacionProduccion?.responsableId ?? null, fechaEstimadaEnvio: p.fechaEstimadaEnvio?.toISOString() ?? null,
        items: p.items.map(i => ({
            ...i, preparacion: i.preparacion ? { ...i.preparacion, preparadoEn: i.preparacion.preparadoEn.toISOString() } : null,
        })),
    }))
    return { pedidos, total, imprimibles, pagina: actual, referencia: referencia?.nombreProducto ?? null }
}

export async function listarGruposProduccion({ pagina, search, responsable, etiqueta }: FiltrosProduccion) {
    const term = search?.trim().slice(0, 120) ?? ""
    // Exact identity and presentation name; personalized lines are never combined.
    // Presentation is already encoded in nombreProducto by checkout (legacy variant IDs can be null).
    // Group and paginate in SQL, not in browser memory. No customer data in this response.
    const responsableFiltro = responsable === "sin"
        ? Prisma.sql`AND a."pedidoId" IS NULL`
        : responsable ? Prisma.sql`AND a."responsableId" = ${responsable}` : Prisma.empty
    const grupos = Prisma.sql`
        SELECT MIN(i."id") AS referencia, i."nombreProducto", i."productoId",
            NULLIF(i."notas", '') AS notas, SUM(i."cantidad") AS cantidad,
            COUNT(DISTINCT i."pedidoId") AS pedidos
        FROM "PedidoItem" i
        JOIN "Pedido" p ON p."id" = i."pedidoId"
        LEFT JOIN "AsignacionProduccion" a ON a."pedidoId" = p."id"
        LEFT JOIN "PreparacionItem" prep ON prep."pedidoItemId" = i."id"
        WHERE p."estado" IN (${Prisma.join(ESTADOS_PRODUCCION)})
            AND prep."pedidoItemId" IS NULL
            AND NOT EXISTS (SELECT 1 FROM "EstadoProduccion" ep WHERE ep."pedidoId" = p."id" AND ep."estado" = 'FINALIZADO')
            ${responsableFiltro}
            ${etiqueta ? Prisma.sql`AND (EXISTS (SELECT 1 FROM "EtiquetaProduccion" e WHERE e."pedidoId" = p."id" AND e."clave" = ${etiqueta}) OR EXISTS (SELECT 1 FROM "ClienteEtiqueta" ce JOIN "User" u ON u.id=ce."userId" WHERE ce.clave=${etiqueta} AND (p."userId"=u.id OR (p."userId" IS NULL AND p."emailCliente"=u.email))))` : Prisma.empty}
            AND i."cantidad" > 0
            AND strpos(lower(i."nombreProducto"), lower(${term})) > 0
        GROUP BY i."nombreProducto", i."productoId", NULLIF(i."notas", ''),
            CASE WHEN COALESCE(i."notas", '') <> '' THEN i."id" ELSE NULL END
    `
    const [summary] = await prisma.$queryRaw<{ total: bigint; unidades: bigint }[]>`
        SELECT COUNT(*) AS total, COALESCE(SUM(cantidad), 0)::bigint AS unidades
        FROM (${grupos}) g
    `
    const total = Number(summary.total)
    const actual = paginaValida(pagina, total, GRUPOS_POR_PAGINA)
    const rows = await prisma.$queryRaw<(Omit<GrupoProduccion, "cantidad" | "pedidos"> & { cantidad: bigint; pedidos: bigint })[]>`
        SELECT * FROM (${grupos}) g
        ORDER BY lower("nombreProducto") COLLATE "es-x-icu" ASC, "nombreProducto" COLLATE "es-x-icu" ASC, referencia ASC
        LIMIT ${GRUPOS_POR_PAGINA} OFFSET ${(actual - 1) * GRUPOS_POR_PAGINA}
    `
    return {
        grupos: rows.map(g => ({ ...g, cantidad: Number(g.cantidad), pedidos: Number(g.pedidos) })),
        total, unidades: Number(summary.unidades), pagina: actual,
    }
}
