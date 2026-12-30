import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import Form from "next/form"
import { ArrowLeft, Factory, ListChecks, Package, Search, CheckCircle2 } from "lucide-react"
import { authOptions } from "@/lib/auth"
import { listarPedidosProduccion, listarGruposProduccion, listarEquipo, enteroPositivo, PEDIDOS_POR_PAGINA, GRUPOS_POR_PAGINA } from "@/lib/produccion"
import PedidoChecklist from "@/components/admin/produccion/PedidoChecklist"
import ImprimirPedidos from "@/components/admin/produccion/ImprimirPedidos"
import { normalizarEtiqueta } from "@/lib/etiquetas-produccion"
import ActualizarProduccion from "@/components/admin/produccion/ActualizarProduccion"

export const dynamic = "force-dynamic"

type Params = { pedidoId?: string; vista?: string; q?: string; grupo?: string; pagina?: string; responsable?: string; etiqueta?: string }
function href(params: Params) {
    const query = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) if (v) query.set(k, v)
    return "/admin/produccion" + (query.size ? "?" + query.toString() : "")
}
function Paginador({ params, total, pagina, size }: { params: Params; total: number; pagina: number; size: number }) {
    const paginas = Math.max(1, Math.ceil(total / size))
    if (paginas <= 1) return null
    return (
        <nav aria-label="Paginación de producción" className="flex flex-wrap gap-3 justify-between items-center text-sm text-gray-600">
            <span>{(pagina - 1) * size + 1}–{Math.min(pagina * size, total)} de {total}</span>
            <div className="flex items-center gap-3">
                {pagina > 1 && <Link prefetch={false} className="rounded-lg border bg-white px-3 py-2" href={href({ ...params, pagina: String(pagina - 1) })}>Anterior</Link>}
                <span>Página {pagina} de {paginas}</span>
                {pagina < paginas && <Link prefetch={false} className="rounded-lg border bg-white px-3 py-2" href={href({ ...params, pagina: String(pagina + 1) })}>Siguiente</Link>}
            </div>
        </nav>
    )
}

export default async function ProduccionPage({ searchParams }: { searchParams: Promise<Params> }) {
    const session = await getServerSession(authOptions)
    const usuario = session?.user as { id?: string; role?: string } | undefined
    const actor = enteroPositivo(usuario?.id)
    if (!actor || usuario?.role !== "ADMIN") redirect("/mi-cuenta/login")
    const raw = await searchParams
    const params: Params = {
        pedidoId: raw.vista !== "productos" && enteroPositivo(raw.pedidoId) ? String(enteroPositivo(raw.pedidoId)) : undefined,
        vista: raw.vista === "productos" ? "productos" : raw.vista === "finalizados" ? "finalizados" : undefined,
        q: typeof raw.q === "string" ? raw.q.trim().slice(0, 120) : undefined,
        grupo: typeof raw.grupo === "string" && raw.vista !== "productos" ? raw.grupo : undefined,
        pagina: typeof raw.pagina === "string" ? raw.pagina : undefined,
        etiqueta: normalizarEtiqueta(raw.etiqueta)?.clave,
        responsable: raw.responsable === "yo" || raw.responsable === "sin" || enteroPositivo(raw.responsable) ? raw.responsable : undefined,
    }
    const porProducto = params.vista === "productos"
    const finalizados = params.vista === "finalizados"
    const responsable = params.responsable === "yo" ? actor : params.responsable === "sin" ? "sin" : enteroPositivo(params.responsable)
    const [data, equipo] = await Promise.all([
        porProducto
            ? listarGruposProduccion({ pagina: params.pagina, search: params.q, responsable, etiqueta: params.etiqueta }).then(data => ({ tipo: "productos" as const, ...data }))
            : listarPedidosProduccion({ pedidoId: enteroPositivo(params.pedidoId), finalizados, pagina: params.pagina, search: params.q, grupo: params.grupo, responsable, etiqueta: params.etiqueta }).then(data => ({ tipo: "pedidos" as const, ...data })),
        listarEquipo(),
    ])
    const pdfParams = new URLSearchParams()
    for (const k of ["q", "grupo", "responsable", "etiqueta", "pedidoId"] as const) if (params[k]) pdfParams.set(k, params[k]!)
    const size = porProducto ? GRUPOS_POR_PAGINA : PEDIDOS_POR_PAGINA

    return (
        <div className="max-w-6xl mx-auto px-4 py-6 sm:py-9 space-y-5 text-left">
            <Link prefetch={false} href="/admin/pedidos" className="inline-flex items-center gap-2 text-sm text-[#4A5D45] font-medium">
                <ArrowLeft size={16} /> Pedidos
            </Link>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-3xl font-bold text-[#3A4031] flex gap-2 items-center"><Factory size={27} /> Producción</h1>
                    <p className="text-sm text-gray-600 mt-1">Pedidos confirmados y en laboratorio.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2"><Link prefetch={false} href="/admin/laboratorio?vista=planificacion" className="rounded-xl border px-3 py-2 text-sm font-semibold text-[#4A5D45]">Planificar insumos</Link><ActualizarProduccion /></div>
            </div>
            <nav aria-label="Vistas de producción" className="flex flex-wrap rounded-xl border border-[#D6D6C2] bg-white p-1 w-fit">
                <Link prefetch={false} href={href({ responsable: params.responsable, etiqueta: params.etiqueta })} aria-current={!porProducto && !finalizados ? "page" : undefined} className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-sm ${!porProducto && !finalizados ? "bg-[#4A5D45] text-white" : "text-[#4A5D45]"}`}><ListChecks size={17} /> Por pedido</Link>
                <Link prefetch={false} href={href({ vista: "productos", responsable: params.responsable, etiqueta: params.etiqueta })} aria-current={porProducto ? "page" : undefined} className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-sm ${porProducto ? "bg-[#4A5D45] text-white" : "text-[#4A5D45]"}`}><Package size={17} /> Por producto</Link>
                <Link prefetch={false} href={href({ vista: "finalizados", responsable: params.responsable, etiqueta: params.etiqueta })} aria-current={finalizados ? "page" : undefined} className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-sm ${finalizados ? "bg-[#4A5D45] text-white" : "text-[#4A5D45]"}`}><CheckCircle2 size={17} /> Finalizados</Link>
            </nav>
            <nav aria-label="Filtrar responsable" className="flex flex-wrap gap-2">
                {[{ id: "", nombre: "Todos" }, { id: "yo", nombre: "Mis pedidos" }, { id: "sin", nombre: "Sin asignar" }, ...equipo.map(u => ({ id: String(u.id), nombre: u.nombre }))].map(u => (
                    <Link key={u.id} prefetch={false} href={href({ ...params, responsable: u.id || undefined, pagina: undefined })}
                        aria-current={(params.responsable ?? "") === u.id ? "page" : undefined}
                        className={`rounded-full px-3 py-2 text-xs font-semibold border ${(params.responsable ?? "") === u.id ? "bg-[#4A5D45] text-white" : "bg-white text-[#4A5D45]"}`}>{u.nombre}</Link>
                ))}
            </nav>
            <Form action="/admin/produccion" prefetch={false} className="flex flex-wrap gap-2 items-center">
                {params.pedidoId && <input type="hidden" name="pedidoId" value={params.pedidoId} />}
                {params.vista && <input type="hidden" name="vista" value={params.vista} />}
                {params.grupo && <input type="hidden" name="grupo" value={params.grupo} />}
                {params.responsable && <input type="hidden" name="responsable" value={params.responsable} />}
                <div className="relative flex-1">
                    <Search size={16} className="absolute left-3 top-3.5 text-gray-400" />
                    <input name="q" key={params.q} defaultValue={params.q ?? ""} maxLength={120}
                        aria-label={porProducto ? "Buscar producto" : "Buscar pedido o producto"}
                        placeholder={porProducto ? "Buscar producto o presentación…" : "Buscar número, cliente o producto…"}
                        className="w-full border rounded-xl bg-white py-2.5 pl-10 pr-3 text-sm min-h-11" />
                </div>
                <input name="etiqueta" key={params.etiqueta} defaultValue={params.etiqueta ?? ""} maxLength={40} placeholder="Filtrar etiqueta…" aria-label="Filtrar etiqueta" className="border rounded-xl bg-white py-2.5 px-3 text-sm min-h-11 w-full sm:w-44" />
                <button className="px-4 py-2.5 rounded-xl bg-[#4A5D45] text-white font-semibold text-sm min-h-11">Buscar</button>
                <Link prefetch={false} href={href({ ...params, etiqueta: params.etiqueta === "urgente" ? undefined : "urgente", pagina: undefined })} className={`text-xs rounded-full border px-3 py-2 font-semibold ${params.etiqueta === "urgente" ? "bg-red-100 text-red-800" : "bg-white text-red-700"}`}>Urgentes</Link>
                {(params.q || params.etiqueta) && <Link prefetch={false} href={href({ ...params, q: undefined, etiqueta: undefined, pagina: undefined })} className="text-sm text-[#4A5D45] underline">Limpiar</Link>}
            </Form>
            {data.tipo === "pedidos" ? (
                <>
                    {!!params.pedidoId && <div className="bg-[#F8F9F5] border rounded-xl p-3 flex flex-wrap gap-2 items-center justify-between text-sm text-[#4A5D45]"><span>Pedido seleccionado desde planificación.</span><Link prefetch={false} href={href({vista:params.vista})} className="underline">Ver todos los pedidos</Link></div>}
                    {!!params.grupo && <div className="bg-amber-50 rounded-xl p-3 flex gap-2 items-center justify-between text-sm text-amber-900">
                        <span>{data.referencia ? `Pedidos con: ${data.referencia}` : "El producto de referencia ya no existe."}</span>
                        <Link href={href({ vista: "productos", responsable: params.responsable, etiqueta: params.etiqueta })} prefetch={false} className="underline shrink-0">Ver grupos</Link>
                    </div>}
                    <div className="flex flex-wrap gap-2 items-center justify-between text-sm text-gray-600">
                        <span>{data.total} pedidos</span>
                        <span>{finalizados ? "Preparados; falta embalaje o entrega." : "Los pedidos en espera quedan fuera de la impresión."}</span>
                        {!finalizados && <ImprimirPedidos href={`/api/admin/produccion/pdf?${pdfParams}`} disabled={!data.imprimibles} /> }
                    </div>
                    <Paginador params={params} total={data.total} pagina={data.pagina} size={size} />
                    <div className="grid lg:grid-cols-2 gap-4 items-start">
                        {data.pedidos.map(pedido => <PedidoChecklist key={pedido.id} pedido={pedido} equipo={equipo} />)}
                    </div>
                    {!data.total && <p className="text-center rounded-xl border bg-white p-10 text-gray-600">No hay pedidos para estos filtros.</p>}
                </>
            ) : (
                <>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-xl p-4 border bg-white"><p className="text-sm text-gray-600">Unidades pendientes</p><p className="text-2xl font-bold text-[#4A5D45]">{data.unidades.toLocaleString("es-AR")}</p></div>
                        <div className="rounded-xl p-4 border bg-white"><p className="text-sm text-gray-600">Grupos de producción</p><p className="text-2xl font-bold text-[#4A5D45]">{data.total.toLocaleString("es-AR")}</p></div>
                    </div>
                    <p className="text-sm text-gray-600">Se agrupan nombres y presentaciones exactos. Las líneas con notas quedan separadas para evitar mezclar preparaciones personalizadas.</p>
                    <Paginador params={params} total={data.total} pagina={data.pagina} size={size} />
                    <div className="rounded-xl border bg-white divide-y overflow-hidden">
                        {data.grupos.map(g => (
                            <div key={g.referencia} className="flex items-center gap-3 p-3 sm:p-4">
                                <div className="min-w-0 flex-1">
                                    <h2 className="text-sm sm:text-base font-semibold text-[#3A4031] break-words">{g.nombreProducto}</h2>
                                    <p className="text-xs text-gray-600">{g.pedidos} {g.pedidos === 1 ? "pedido" : "pedidos"}{g.productoId === null ? " · verificar presentación" : ""}</p>
                                    {g.notas && <p className="mt-1 text-xs text-amber-900 whitespace-pre-wrap break-words">Personalizado: {g.notas}</p>}
                                </div>
                                <strong className="text-lg text-[#4A5D45] tabular-nums shrink-0" aria-label={`${g.cantidad} unidades pendientes`}>×{g.cantidad}</strong>
                                <Link href={href({ grupo: String(g.referencia), responsable: params.responsable, etiqueta: params.etiqueta })} prefetch={false} className="text-xs whitespace-nowrap font-medium rounded-lg border border-[#D6D6C2] px-2.5 py-2 text-[#4A5D45]">Ver pedidos</Link>
                            </div>
                        ))}
                        {!data.total && <p className="text-center p-10 text-gray-600">No quedan productos pendientes para estos filtros.</p>}
                    </div>
                </>
            )}
            <Paginador params={params} total={data.total} pagina={data.pagina} size={size} />
        </div>
    )
}
