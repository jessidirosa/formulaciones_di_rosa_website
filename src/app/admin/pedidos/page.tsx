import { formatoTipoEntrega, esSucursal } from "@/lib/tipo-entrega"
export const dynamic = 'force-dynamic'
export const revalidate = 0

import { Fragment } from "react"
import prisma from "@/lib/prisma"
import type { Prisma } from "@prisma/client"
import Form from "next/form"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
    Table,
    TableHeader,
    TableRow,
    TableHead,
    TableBody,
    TableCell,
} from "@/components/ui/table"
import EstadoPedidoSelect from "@/components/admin/EstadoPedidoSelect"
import ConfirmarPedidoButton from '@/components/admin/ConfirmarPedidoButton'
import DespacharAccionesWrapper from "@/components/admin/DespacharAccionesWrapper"
import { sendEmail } from "@/lib/email"
import { emailPagoExpirado } from "@/lib/emailTemplates"
import { Printer, Search, MessageSquare, User, Calendar, Factory, MapPin, CreditCard, RotateCcw, FastForward, CalendarDays } from "lucide-react"
import PedidosFiltros from "@/components/admin/PedidosFiltros"
import { obtenerResumenCapacidad, formatearFechaArgentina } from "@/lib/capacity"
import BotonSaltoSemana from "@/components/admin/BotonSaltoSemana"
import EditarPedidoModal from "@/components/admin/EditarPedidoModal"
import CrearPedidoModal from "@/components/admin/CrearPedidoModal"
import {etiquetasClientesPorPedido} from "@/lib/etiquetas-cliente"
import EtiquetasClienteVisibles from "@/components/admin/produccion/EtiquetasClienteVisibles"
import EtiquetasPedido from "@/components/admin/produccion/EtiquetasPedido"
import NotasInternasPedido from "@/components/admin/produccion/NotasInternasPedido"

interface PedidosPageProps {
    searchParams: Promise<{
        search?: string
        estado?: string
        desde?: string
        hasta?: string
        mes?: string
        pagina?: string
    }>
}

const PEDIDOS_POR_PAGINA = 25

function PaginadorPedidos({ pagina, paginas, totalPedidos, params }: {
    pagina: number
    paginas: number
    totalPedidos: number
    params: Awaited<PedidosPageProps['searchParams']>
}) {
    if (paginas <= 1) return null

    const hrefPagina = (destino: number) => {
        const query = new URLSearchParams()
        for (const key of ['search', 'estado', 'desde', 'hasta', 'mes'] as const) {
            if (params[key]) query.set(key, params[key]!)
        }
        if (destino > 1) query.set('pagina', String(destino))
        const queryString = query.toString()
        return `/admin/pedidos${queryString ? `?${queryString}` : ''}`
    }

    return (
        <nav aria-label="Paginación de pedidos" className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-gray-100">
            <span className="text-xs text-gray-500">
                Pedidos {(pagina - 1) * PEDIDOS_POR_PAGINA + 1}–{Math.min(pagina * PEDIDOS_POR_PAGINA, totalPedidos)} de {totalPedidos}
            </span>
            <div className="flex items-center gap-2">
                {pagina > 1 ? (
                    <Button variant="outline" size="sm" asChild>
                        <Link href={hrefPagina(pagina - 1)} prefetch={false}>Anterior</Link>
                    </Button>
                ) : <Button variant="outline" size="sm" disabled>Anterior</Button>}
                <span className="text-xs text-gray-500">Página {pagina} de {paginas}</span>
                {pagina < paginas ? (
                    <Button variant="outline" size="sm" asChild>
                        <Link href={hrefPagina(pagina + 1)} prefetch={false}>Siguiente</Link>
                    </Button>
                ) : <Button variant="outline" size="sm" disabled>Siguiente</Button>}
            </div>
        </nav>
    )
}

export default async function PedidosPage({ searchParams }: PedidosPageProps) {
    const session = await getServerSession(authOptions)
    const user = session?.user as any

    if (!session || user?.role !== "ADMIN") {
        redirect("/mi-cuenta/login")
    }

    const params = await searchParams
    const search = params.search ?? ""
    const estado = params.estado ?? "activos"
    const desde = params.desde ?? ""
    const hasta = params.hasta ?? ""
    const mesFiltro = params.mes // ✅ Recibimos el mes de la URL

    const now = new Date()

    // --- LÓGICA DE CAPACIDAD ---
    // ✅ OPTIMIZACIÓN 1: Cargar capacidad y expirados al mismo tiempo + seleccionar solo campos necesarios
    const [resumenCapacidad, pedidosAExpirar] = await Promise.all([
        obtenerResumenCapacidad(),
        prisma.pedido.findMany({
            where: {
                metodoPago: "TRANSFERENCIA",
                estado: "pending_payment_transfer",
                expiresAt: { lt: now },
            },
            select: { id: true, emailCliente: true, nombreCliente: true, numero: true }
        })
    ])

    // ✅ OPTIMIZACIÓN 2: Actualización inmediata en BD y envíos de mails en paralelo/segundo plano
    if (pedidosAExpirar.length > 0) {
        const idsExpirados = pedidosAExpirar.map(p => p.id)

        // Actualizamos la base de datos de una sola vez
        await prisma.pedido.updateMany({
            where: { id: { in: idsExpirados } },
            data: { estado: "cancelled_expired" },
        })

        // Disparamos los mails sin hacer 'await' dentro del flujo principal
        Promise.all(
            pedidosAExpirar
                .filter(p => p.emailCliente)
                .map(p =>
                    sendEmail(
                        p.emailCliente!,
                        `⏳ Tu pedido #${p.numero} ha expirado`,
                        emailPagoExpirado({
                            nombre: p.nombreCliente || undefined,
                            pedidoNumero: p.numero
                        })
                    ).catch(e => console.error("Error enviando mail de expiración:", e))
                )
        )
    }

    const where: Prisma.PedidoWhereInput = {}
    if (search) {
        const searchUpper = search.toUpperCase();
        where.OR = [
            { numero: { contains: searchUpper } },
            { numero: { contains: `P-${searchUpper}` } },
            { nombreCliente: { contains: search, mode: 'insensitive' } },
            { apellidoCliente: { contains: search, mode: 'insensitive' } },
            { emailCliente: { contains: search, mode: 'insensitive' } }
        ]
    }

    if (estado !== "todos") {
        if (estado === "activos") {
            where.estado = {
                notIn: ["cancelado", "cancelled_expired"]
            }
        } else {
            where.estado = estado
        }
    }

    // ✅ FILTRO DE MES UNIFICADO: Aplicado a la consulta principal
    if (mesFiltro) {
        const anioActual = new Date().getFullYear();
        const inicioMes = new Date(anioActual, parseInt(mesFiltro) - 1, 1);
        const finMes = new Date(anioActual, parseInt(mesFiltro), 0, 23, 59, 59);
        where.createdAt = {
            gte: inicioMes,
            lte: finMes
        };
    } else if (desde || hasta) {
        where.createdAt = {}
        if (desde) where.createdAt.gte = new Date(desde)
        if (hasta) {
            const hastaDate = new Date(hasta)
            hastaDate.setHours(23, 59, 59, 999)
            where.createdAt.lte = hastaDate
        }
    }

    // Cargar solo una página de detalles, manteniendo los totales sobre TODO el filtro.
    const paginaParam = Number(params.pagina ?? 1)
    const paginaSolicitada = Number.isSafeInteger(paginaParam) && paginaParam > 0 ? paginaParam : 1

    const cargarPedidos = (pagina: number) => prisma.pedido.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (pagina - 1) * PEDIDOS_POR_PAGINA,
        take: PEDIDOS_POR_PAGINA,
        select: {
            id: true, userId:true, numero: true, createdAt: true, estado: true,
            estadoProduccion: { select: { estado: true } },
            metodoPago: true, metodoEnvio: true, tipoEntrega: true,
            total: true, subtotal: true, descuento: true, costoEnvio: true,
            nombreCliente: true, apellidoCliente: true, dniCliente: true,
            emailCliente: true, telefonoCliente: true,
            direccion: true, localidad: true, ciudad: true, provincia: true, codigoPostal: true,
            sucursalNombre: true, sucursalCorreo: true, carrier: true,
            fechaEstimadaEnvio: true, etiquetasProduccion: { select: { clave: true, texto: true }, orderBy: { clave: "asc" } }, notasCliente: true, _count: { select: { notasProduccion: { where: { resueltaEn: null } } } }, publicToken: true, trackingNumber: true,
            items: { select: { id: true, productoId: true, nombreProducto: true, cantidad: true, subtotal: true, notas: true } },
        },
    })

    const resumenPromise = prisma.pedido.aggregate({
        where,
        _count: { _all: true, adminSeenAt: true },
        _sum: { total: true },
    })

    // La primera página (la más frecuente) se consulta en paralelo con los totales.
    // Las demás se ajustan al último número de página válido antes de pedir filas.
    const [resumen, primeraPagina] = await Promise.all([
        resumenPromise,
        paginaSolicitada === 1 ? cargarPedidos(1) : Promise.resolve(null),
    ])
    const totalPedidos = resumen._count._all
    const totalFacturado = resumen._sum.total ?? 0
    const paginas = Math.max(1, Math.ceil(totalPedidos / PEDIDOS_POR_PAGINA))
    const pagina = Math.min(paginaSolicitada, paginas)
    const pedidos = primeraPagina ?? await cargarPedidos(pagina)
    const etiquetasCliente = await etiquetasClientesPorPedido(pedidos)

    // Como antes, si hay algún pedido sin ver en el filtro completo, marcamos los no vistos.
    if (resumen._count.adminSeenAt < totalPedidos) {
        prisma.pedido.updateMany({
            where: { adminSeenAt: null },
            data: { adminSeenAt: new Date() },
        }).catch(err => console.error("Error marcando vistos:", err))
    }

    return (
        <div className="container mx-auto px-4 py-10 space-y-8 text-left">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
                <div className="space-y-3">
                    <div className="space-y-1">
                        <h1 className="text-3xl font-bold text-gray-800 tracking-tight">Panel de Pedidos</h1>
                        <p className="text-gray-500 text-sm">Gestioná las órdenes y el flujo del laboratorio</p>
                    </div>
                    <div className="flex items-center flex-wrap gap-2">
                        <CrearPedidoModal />
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/admin/produccion" prefetch={false}><Factory className="w-4 h-4 mr-1" /> Producción</Link>
                        </Button>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 w-full md:w-auto">
                    <Card className="px-4 py-3 border-[#D6D6C2] bg-white shadow-sm flex flex-col justify-center min-w-[160px]">
                        <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2">
                                <Factory className="w-3 h-3 text-[#A3B18A]" />
                                <div className="text-[9px] uppercase font-black text-gray-400 tracking-wider">Cupos Semanales</div>
                            </div>
                            {resumenCapacidad.semanasSaltadas > 0 && (
                                <Badge variant="secondary" className="text-[8px] bg-amber-100 text-amber-700 border-none">
                                    +{resumenCapacidad.semanasSaltadas} sem
                                </Badge>
                            )}
                        </div>
                        <div className="text-xl font-bold text-[#4A5D45]">
                            {resumenCapacidad.capacidadDisponible} <span className="text-gray-300 font-light text-sm">/ {resumenCapacidad.capacidadTotal}</span>
                        </div>
                        <BotonSaltoSemana semanasSaltadas={resumenCapacidad.semanasSaltadas} />
                    </Card>

                    <Card className="px-4 py-3 border-[#D6D6C2] bg-white shadow-sm flex flex-col justify-center min-w-[160px]">
                        <div className="flex items-center gap-2 mb-1">
                            <Calendar className="w-3 h-3 text-[#A3B18A]" />
                            <div className="text-[9px] uppercase font-black text-gray-400 tracking-wider">Próximo Despacho</div>
                        </div>
                        <div className="text-sm font-bold text-[#4A5D45] truncate">
                            {formatearFechaArgentina(resumenCapacidad.proximaFechaEstimada)}
                        </div>
                    </Card>

                    <Card className="px-4 py-3 border-gray-100 bg-gray-50/50 shadow-sm flex flex-col justify-center min-w-[120px]">
                        <div className="text-[9px] uppercase font-black text-gray-400 tracking-wider mb-1">Órdenes en Filtro</div>
                        <div className="text-xl font-bold text-gray-700">{totalPedidos}</div>
                    </Card>

                    <Card className="px-4 py-3 border-gray-100 bg-gray-50/50 shadow-sm flex flex-col justify-center min-w-[160px]">
                        <div className="flex items-center justify-between mb-1">
                            <div className="text-[9px] uppercase font-black text-gray-400 tracking-wider">Facturación Filtro</div>
                            {mesFiltro && <Badge variant="outline" className="text-[8px] border-[#A3B18A] text-[#4A5D45]">Mes {mesFiltro}</Badge>}
                        </div>
                        <div className="text-xl font-bold text-gray-700">${totalFacturado.toLocaleString("es-AR")}</div>
                        <p className="text-[8px] text-gray-400 italic">{mesFiltro ? 'Total del mes seleccionado' : 'Total acumulado'}</p>
                    </Card>
                </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col lg:flex-row gap-4">
                <Form action="/admin/pedidos" prefetch={false} className="relative flex-1 group">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-[#4A5D45] transition-colors" />
                    <Input
                        key={search}
                        name="search"
                        placeholder="Buscar por código, nombre o email..."
                        defaultValue={search}
                        className="pl-10 border-[#E9E9E0] focus-visible:ring-[#4A5D45] rounded-xl"
                    />
                    <button type="submit" className="hidden" />
                </Form>
                <PedidosFiltros currentEstado={estado} />
            </div>

            {/* ✅ SELECTOR DE MES CON BOTÓN TODO EL AÑO */}
            <div className="flex items-center gap-2 mb-4 bg-white p-2 rounded-xl border border-gray-100 w-fit overflow-x-auto max-w-full">
                <div className="flex items-center gap-2 px-2 border-r border-gray-100 mr-1">
                    <CalendarDays className="w-3.5 h-3.5 text-[#4A5D45]" />
                    <span className="text-[10px] font-bold uppercase text-gray-400">Período:</span>
                </div>
                <div className="flex gap-1">
                    <Link
                        prefetch={false}
                        href={`?${search ? `search=${search}&` : ''}${estado !== 'activos' ? `estado=${estado}` : ''}`}
                        className={`text-[9px] px-3 py-1 rounded-md font-bold transition-all ${!mesFiltro
                            ? "bg-[#4A5D45] text-white"
                            : "bg-gray-50 text-gray-400 hover:bg-gray-100"
                            }`}
                    >
                        TODO EL AÑO
                    </Link>
                    {[
                        { n: "1", m: "Ene" }, { n: "2", m: "Feb" }, { n: "3", m: "Mar" },
                        { n: "4", m: "Abr" }, { n: "5", m: "May" }, { n: "6", m: "Jun" },
                        { n: "7", m: "Jul" }, { n: "8", m: "Ago" }, { n: "9", m: "Sep" },
                        { n: "10", m: "Oct" }, { n: "11", m: "Nov" }, { n: "12", m: "Dic" }
                    ].map((m) => (
                        <Link
                            key={m.n}
                            prefetch={false}
                            href={`?mes=${m.n}${search ? `&search=${search}` : ''}${estado !== 'activos' ? `&estado=${estado}` : ''}`}
                            className={`text-[9px] px-2 py-1 rounded-md font-bold transition-all ${mesFiltro === m.n
                                ? "bg-[#A3B18A] text-white"
                                : "bg-gray-50 text-gray-400 hover:bg-gray-100"
                                }`}
                        >
                            {m.m}
                        </Link>
                    ))}
                </div>
            </div>

            <Card className="border-gray-200 overflow-hidden">
                <CardHeader className="bg-gray-50/30 border-b border-gray-100">
                    <CardTitle className="text-xl font-semibold text-gray-700">Listado de Órdenes</CardTitle>
                </CardHeader>
                <CardContent className="p-0 md:p-6">
                    <PaginadorPedidos pagina={pagina} paginas={paginas} totalPedidos={totalPedidos} params={params} />
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="hover:bg-transparent">
                                    <TableHead className="w-[100px]">Pedido</TableHead>
                                    <TableHead>Estado / Gestión</TableHead>
                                    <TableHead className="hidden sm:table-cell">Logística</TableHead>
                                    <TableHead>Total</TableHead>
                                    <TableHead></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {pedidos.map((pedido) => (
                                    <Fragment key={pedido.id}>
                                        <TableRow className="border-t-2 border-gray-100 hover:bg-white">
                                            <TableCell className="font-bold text-[#4A5D45]">
                                                {pedido.numero}
                                                <EtiquetasClienteVisibles etiquetas={etiquetasCliente.get(pedido.id)} />
                                                <div className="text-[10px] text-gray-400 font-normal md:hidden">
                                                    {new Date(pedido.createdAt).toLocaleDateString("es-AR")}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex flex-col gap-2 min-w-[140px]">
                                                    <EstadoPedidoSelect
                                                        key={`${pedido.id}-${pedido.estado}`}
                                                        pedidoId={pedido.id}
                                                        estadoActual={pedido.estado}
                                                    />
                                                    {pedido.estadoProduccion && <Badge variant="outline" className={pedido.estadoProduccion.estado === "FINALIZADO" ? "w-fit border-emerald-200 text-emerald-800 bg-emerald-50" : "w-fit border-amber-200 text-amber-800 bg-amber-50"}>{pedido.estadoProduccion.estado === "FINALIZADO" ? "Producción finalizada" : "Producción en espera"}</Badge>}
                                                    <div className="sm:hidden flex flex-col gap-1 px-1">
                                                        <span className="capitalize text-[10px] font-bold text-gray-500">{formatoTipoEntrega(pedido.tipoEntrega, pedido.metodoEnvio)}</span>
                                                        {pedido.carrier && (
                                                            <span className="text-[9px] font-medium text-[#A3B18A]">
                                                                {pedido.carrier.replace('_', ' ')}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex flex-wrap gap-1">
                                                        <ConfirmarPedidoButton pedidoId={Number(pedido.id)} />
                                                        <DespacharAccionesWrapper pedido={pedido} />
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell className="hidden sm:table-cell">
                                                <div className="flex flex-col gap-1">
                                                    <span className="capitalize text-[10px] font-medium">{formatoTipoEntrega(pedido.tipoEntrega, pedido.metodoEnvio)}</span>
                                                    {pedido.carrier && (
                                                        <Badge variant="outline" className="w-fit text-[8px] font-bold border-[#A3B18A] text-[#4A5D45]">
                                                            {pedido.carrier.replace('_', ' ')}
                                                        </Badge>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell className="font-bold text-gray-700">
                                                ${pedido.total.toLocaleString("es-AR")}
                                            </TableCell>
                                            <TableCell className="text-right flex gap-2 justify-end">
                                                <EditarPedidoModal pedido={pedido} />
                                                <Button variant="outline" size="sm" asChild className="h-8 px-2">
                                                    <Link href={`/pedido/${pedido.publicToken}`}>Ver</Link>
                                                </Button>
                                            </TableCell>
                                        </TableRow>

                                        <TableRow className="bg-gray-50/50">
                                            <TableCell colSpan={5} className="py-3 px-4 md:px-8">
                                                <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-6 min-w-0 overflow-hidden">

                                                    <div className="space-y-3 min-w-0">
                                                        <div className="text-[10px] font-black text-[#4A5D45] uppercase tracking-widest border-b pb-1 flex items-center gap-1">
                                                            <User className="w-3.5 h-3.5" /> Información del Cliente
                                                        </div>
                                                        <div className="text-[11px] space-y-1.5 text-gray-700">
                                                            <p><span className="text-gray-400 font-medium">Nombre:</span> <span className="font-semibold">{pedido.nombreCliente} {pedido.apellidoCliente}</span></p>
                                                            <p><span className="text-gray-400 font-medium">DNI/CUIL:</span> {pedido.dniCliente || 's/d'}</p>
                                                            <p><span className="text-gray-400 font-medium">Email:</span> <span className="text-[#4A5D45] font-semibold break-all sm:break-normal">{pedido.emailCliente}</span></p>
                                                            <p><span className="text-gray-400 font-medium">Tel:</span> {pedido.telefonoCliente}</p>
                                                            <div className="pt-2">
                                                                <p className="text-[9px] text-gray-400 uppercase font-bold">Pago</p>
                                                                <div className="flex items-center gap-1.5 text-[#4A5D45] font-bold uppercase">
                                                                    <CreditCard className="w-3 h-3" /> {pedido.metodoPago?.replace('_', ' ') || 'MERCADOPAGO'}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="space-y-3 min-w-0">
                                                        <div className="text-[10px] font-black text-[#4A5D45] uppercase tracking-widest border-b pb-1 flex items-center gap-2">
                                                            <MapPin className="w-3.5 h-3.5" /> Entrega y Logística
                                                        </div>
                                                        <div className="text-[11px] space-y-1.5 text-gray-700">
                                                            <p><span className="text-gray-400 font-medium">Tipo:</span> <span className="font-bold text-[#4A5D45] uppercase">{formatoTipoEntrega(pedido.tipoEntrega, pedido.metodoEnvio)}</span></p>
                                                            {esSucursal(pedido.tipoEntrega, pedido.metodoEnvio) ? <p><span className="text-gray-400 font-medium">Sucursal:</span> {pedido.sucursalCorreo || pedido.sucursalNombre || pedido.direccion || "No especificada"}</p> : <p><span className="text-gray-400 font-medium">Dirección:</span> {pedido.direccion || "No especificada"}</p>}
                                                            <p><span className="text-gray-400 font-medium">Ubicación:</span> {pedido.localidad || pedido.ciudad}, {pedido.provincia} ({pedido.codigoPostal || 'CP s/d'})</p>



                                                            <div className="pt-2 space-y-1">
                                                                <p className="text-[9px] text-gray-400 uppercase font-bold">Planificación</p>
                                                                <p className="flex items-center gap-1.5"><Calendar className="w-3 h-3" /> Est. Envío: {pedido.fechaEstimadaEnvio ? new Date(pedido.fechaEstimadaEnvio).toLocaleDateString("es-AR") : 'Pendiente'}</p>
                                                            </div>

                                                            {pedido.notasCliente && (
                                                                <div className="mt-2 p-2 bg-amber-50 border border-amber-100 rounded-lg flex gap-2">
                                                                    <MessageSquare className="w-3.5 h-3.5 text-amber-600 flex-shrink-0 mt-0.5" />
                                                                    <p className="text-amber-800 italic leading-snug font-medium text-[10px]">"{pedido.notasCliente}"</p>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="space-y-3 min-w-0">
                                                        <div className="text-[10px] font-black text-[#4A5D45] uppercase tracking-widest border-b pb-1">Resumen de Orden</div>
                                                        <div className="space-y-1 max-h-[120px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-gray-200">
                                                            {pedido.items.map((item: any) => (
                                                                <div key={item.id} className="flex flex-col border-b border-gray-50 pb-2 mb-1">
                                                                    {/* Usamos flex-nowrap para que no se bajen los precios y min-w-0 para permitir el corte de texto */}
                                                                    <div className="flex justify-between items-start text-[10px] gap-3 w-full min-w-0">
                                                                        <span className="text-gray-700 font-medium truncate min-w-0 flex-1">
                                                                            {item.nombreProducto} <span className="text-[#A3B18A] font-bold shrink-0">x{item.cantidad}</span>
                                                                        </span>
                                                                        <span className="font-semibold text-gray-900 shrink-0">
                                                                            ${item.subtotal.toLocaleString("es-AR")}
                                                                        </span>
                                                                    </div>

                                                                    {item.notas && (
                                                                        <div className="mt-1 flex items-start gap-1 bg-[#F5F5F0] p-1.5 rounded-md border border-[#E9E9E0]">
                                                                            <MessageSquare className="w-2.5 h-2.5 text-[#4A5D45] mt-0.5 flex-shrink-0" />
                                                                            <p className="text-[9px] text-[#5B6350] leading-tight italic">
                                                                                "{item.notas}"
                                                                            </p>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>

                                                        <div className="pt-2 space-y-1 border-t border-dashed border-gray-200">
                                                            <div className="flex justify-between text-[10px] text-gray-500">
                                                                <span>Subtotal</span>
                                                                <span>${pedido.subtotal?.toLocaleString("es-AR") || '0'}</span>
                                                            </div>
                                                            <div className="flex justify-between text-[10px] text-gray-500">
                                                                <span>Envío</span>
                                                                <span>${pedido.costoEnvio?.toLocaleString("es-AR") || '0'}</span>
                                                            </div>
                                                            {pedido.descuento > 0 && (
                                                                <div className="flex justify-between text-[10px] text-red-500 font-medium">
                                                                    <span>Descuento</span>
                                                                    <span>-${pedido.descuento.toLocaleString("es-AR")}</span>
                                                                </div>
                                                            )}
                                                            <div className="pt-1 flex justify-between text-[12px] font-black text-[#4A5D45] border-t border-gray-200">
                                                                <span>TOTAL</span>
                                                                <span>${pedido.total.toLocaleString("es-AR")}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="mt-2">
                                                    <EtiquetasPedido pedidoId={pedido.id} iniciales={pedido.etiquetasProduccion} />
                                                    <NotasInternasPedido pedidoId={pedido.id} pendientesIniciales={pedido._count.notasProduccion} />
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    </Fragment>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                    <PaginadorPedidos pagina={pagina} paginas={paginas} totalPedidos={totalPedidos} params={params} />
                </CardContent>
            </Card>
        </div>
    )
}