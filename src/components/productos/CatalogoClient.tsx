'use client'

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ProductQuickViewProvider } from '@/components/productos/ProductQuickViewProvider'
import ProductGrid from '@/components/productos/ProductGrid'
import ProductFilters from '@/components/productos/ProductFilters'
import { Separator } from '@/components/ui/separator'
import CategoriesMenu from '@/components/productos/CategoriesMenu'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ArrowRight, Search } from 'lucide-react'
import { filtrarCatalogo, type ProductoCatalogo, type CategoriaCatalogo } from '@/lib/catalog-search'

type CatalogoProps = {
  productos: ProductoCatalogo[]
  categorias: CategoriaCatalogo[]
  userTags?: string | null
}

const REFRESCO_MS = 60_000
const URL_DEBOUNCE_MS = 200

function leerFiltros(query: string) {
  const params = new URLSearchParams(query)
  return {
    categoria: params.get('categoria') || undefined,
    busqueda: params.get('busqueda') || undefined,
    orden: params.get('orden') || undefined,
  }
}

export default function CatalogoClient({ productos, categorias, userTags }: CatalogoProps) {
  const router = useRouter()
  const routerQuery = useSearchParams().toString()
  const [query, setQuery] = useState(routerQuery)
  const queryRef = useRef(routerQuery)
  const urlSincronizada = useRef(routerQuery)
  const timerUrl = useRef<number | null>(null)

  const cancelarTimer = useCallback(() => {
    if (timerUrl.current !== null) window.clearTimeout(timerUrl.current)
    timerUrl.current = null
  }, [])

  const aplicarLocal = useCallback((next: string) => {
    queryRef.current = next
    setQuery(next)
  }, [])

  // Las URL externas, Atrás y Adelante restauran el estado del buscador.
  // El router puede confirmar una URL que escribimos antes que el usuario termine de tipear.
  useEffect(() => {
    const actual = new URLSearchParams(window.location.search).toString()
    if (actual !== routerQuery || actual === urlSincronizada.current) return
    cancelarTimer()
    urlSincronizada.current = actual
    aplicarLocal(actual)
  }, [routerQuery, cancelarTimer, aplicarLocal])

  useEffect(() => {
    const onPopState = () => {
      cancelarTimer()
      const actual = new URLSearchParams(window.location.search).toString()
      urlSincronizada.current = actual
      aplicarLocal(actual)
    }
    window.addEventListener('popstate', onPopState)
    return () => {
      cancelarTimer()
      window.removeEventListener('popstate', onPopState)
    }
  }, [cancelarTimer, aplicarLocal])

  // No hay caché persistente. Renovamos las fichas en segundo plano mientras la
  // tienda está visible y al regresar a una pestaña que estuvo inactiva.
  useEffect(() => {
    let ultimoRefresco = Date.now()
    const refrescar = () => {
      const ahora = Date.now()
      if (document.visibilityState !== 'visible' || ahora - ultimoRefresco < REFRESCO_MS) return
      ultimoRefresco = ahora
      router.refresh()
    }
    const timer = window.setInterval(refrescar, REFRESCO_MS)
    document.addEventListener('visibilitychange', refrescar)
    window.addEventListener('focus', refrescar)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refrescar)
      window.removeEventListener('focus', refrescar)
    }
  }, [router])

  const guardarUrl = useCallback((destino: string) => {
    if (window.location.pathname !== '/tienda' && window.location.pathname !== '/tienda/') return
    const actual = new URLSearchParams(window.location.search).toString()
    if (actual !== urlSincronizada.current) {
      // Una navegación externa ganó la carrera: no sobreescribir su URL.
      urlSincronizada.current = actual
      aplicarLocal(actual)
      return
    }
    if (actual === destino) return
    const href = `/tienda${destino ? `?${destino}` : ''}`
    // History API integrada de Next.js: conserva la URL sin solicitar otra página.
    window.history.pushState(null, '', href)
    urlSincronizada.current = destino
  }, [aplicarLocal])

  const cambiarQuery = useCallback((next: URLSearchParams, esperarUrl = false) => {
    const destino = next.toString()
    // Se filtra AHORA; el debounce únicamente evita llenar el historial con cada letra.
    aplicarLocal(destino)
    cancelarTimer()
    if (esperarUrl) {
      timerUrl.current = window.setTimeout(() => {
        timerUrl.current = null
        guardarUrl(destino)
      }, URL_DEBOUNCE_MS)
    } else {
      guardarUrl(destino)
    }
  }, [aplicarLocal, cancelarTimer, guardarUrl])

  const onBusqueda = useCallback((valor: string) => {
    const next = new URLSearchParams(queryRef.current)
    if (valor) {
      next.set('busqueda', valor)
      if (next.get('categoria') !== 'uso-profesional') next.delete('categoria')
    } else {
      next.delete('busqueda')
    }
    cambiarQuery(next, Boolean(valor))
  }, [cambiarQuery])

  const onSubmitBusqueda = useCallback(() => {
    // El resultado ya está aplicado desde onChange; Enter confirma la URL.
    cancelarTimer()
    guardarUrl(queryRef.current)
  }, [cancelarTimer, guardarUrl])

  const onOrden = useCallback((valor: string) => {
    const next = new URLSearchParams(queryRef.current)
    if (valor && valor !== 'todos' && valor !== 'destacados') next.set('orden', valor)
    else next.delete('orden')
    cambiarQuery(next)
  }, [cambiarQuery])

  const onLimpiar = useCallback(() => cambiarQuery(new URLSearchParams()), [cambiarQuery])

  const onCategoria = useCallback((slug?: string) => {
    const next = new URLSearchParams()
    if (slug && slug !== 'todos') next.set('categoria', slug)
    cambiarQuery(next)
  }, [cambiarQuery])

  const onTogglePro = useCallback(() => {
    const next = new URLSearchParams(queryRef.current)
    if (next.get('categoria') === 'uso-profesional') {
      next.delete('categoria')
      next.delete('busqueda')
    } else {
      next.set('categoria', 'uso-profesional')
    }
    cambiarQuery(next)
  }, [cambiarQuery])

  const params = useMemo(() => leerFiltros(query), [query])
  // La entrada es inmediata incluso si una palabra muy amplia devuelve muchas tarjetas.
  const deferredQuery = useDeferredValue(query)
  const nombreCategoriaActual = categorias.find(c => c.slug === params.categoria)?.nombre

  return (
    <div className="min-h-screen bg-[#F5F5F0] relative overflow-x-hidden">
      {/* Barra Sticky */}
      <div className="sticky top-0 z-30 bg-[#F5F5F0]/80 backdrop-blur-md border-b border-[#D6D6C2] py-2 w-full shadow-sm">
        <div className="w-full px-4 md:container md:mx-auto max-w-7xl">
          <CategoriesMenu categorias={categorias} categoriaActual={params.categoria} onCategoria={onCategoria} />
        </div>
      </div>

      {/* Main: Quitamos el container rígido para que en móvil toque los bordes si es necesario */}
      <main className="w-full max-w-7xl mx-auto px-4 py-8 md:py-12 relative">

        {/* Título: Forzamos ancho total */}
        <div className="mb-6 border-l-4 border-[#4A5D45] pl-4 text-left w-full">
          <h1 className="text-3xl md:text-5xl font-bold text-[#3A4031] leading-tight uppercase tracking-tighter">
            Laboratorio <br className="md:hidden" /> Magistral
          </h1>
          <p className="text-xs md:text-lg text-[#5B6350] font-light italic mt-1 w-full">
            Fórmulas exclusivas diseñadas por profesionales para potenciar tu belleza natural.
          </p>
        </div>

        {/* Contenedor de Filtros: Aquí es donde eliminamos el "aire" lateral */}
        <div className="mb-10 text-left space-y-4 w-full">
          {params.categoria && params.categoria !== 'todos' && (
            <div className="flex items-center gap-2 text-[#4A5D45] bg-[#A3B18A]/10 w-fit px-4 py-2 rounded-full border border-[#A3B18A]/20">
              <Search className="w-3 h-3" />
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Estás en la categoría: <span className="underline underline-offset-4">{nombreCategoriaActual}</span>
              </span>
            </div>
          )}

          {/* Wrapper del Filtro: Asegura que el componente se estire al máximo */}
          <div className="w-full overflow-hidden">
            <ProductFilters
              categoriaActual={params.categoria}
              busquedaActual={params.busqueda}
              ordenActual={params.orden}
              onBusqueda={onBusqueda}
              onSubmitBusqueda={onSubmitBusqueda}
              onOrden={onOrden}
              onLimpiar={onLimpiar}
              onTogglePro={onTogglePro}
            />
          </div>
        </div>

        <Separator className="mb-10 bg-[#D6D6C2] w-full" />

        <ProductQuickViewProvider>
        <CatalogResults
          productos={productos}
          categorias={categorias}
          userTags={userTags}
          query={deferredQuery}
          onCategoria={onCategoria}
        />
        </ProductQuickViewProvider>
      </main>
    </div>
  )
}

const CatalogResults = memo(function CatalogResults({ productos, categorias, userTags, query, onCategoria }: CatalogoProps & {
  query: string
  onCategoria: (slug?: string) => void
}) {
  const params = useMemo(() => leerFiltros(query), [query])
  const productosFiltrados = useMemo(
    () => filtrarCatalogo(productos, params, userTags),
    [productos, params, userTags],
  )
  const categoriasOrdenadas = useMemo(() => {
    const lista = [...categorias]
    if (userTags === 'PROFESIONAL') {
      const indicePro = lista.findIndex(c => c.slug === 'uso-profesional')
      if (indicePro > -1) {
        const [categoriaPro] = lista.splice(indicePro, 1)
        lista.unshift(categoriaPro)
      }
    }
    return lista
  }, [categorias, userTags])
  const mostrarAgrupado = (!params.orden || params.orden === "destacados") && !params.busqueda && (!params.categoria || params.categoria === 'todos')

  return (
        <>
          {/* Grilla de productos: También con w-full */}
          {params.busqueda && params.busqueda.trim() !== '' ? (
            <div className="space-y-10">
              {productosFiltrados.length > 0 ? (
                <div>
                  <h2 className="text-[10px] uppercase tracking-[0.3em] font-bold text-[#A3B18A] mb-8 flex items-center gap-4 text-left">
                    <span className="w-8 h-[1px] bg-[#A3B18A]"></span>
                    Resultados para: {params.busqueda}
                  </h2>
                  <ProductGrid productos={productosFiltrados} priorizarPrimerasImagenes sinAnimacion />
                </div>
              ) : (
                <EmptyState />
              )}
            </div>
          ) : (
            <div className="space-y-24">
              {mostrarAgrupado ? (
                categoriasOrdenadas.map((cat) => { // 👈 Usamos la lista reordenada
                  const productosDeEstaCategoria = productosFiltrados.filter((p) =>
                    p.categorias.some(pc => pc.categoria.id === cat.id)
                  )

                  // ✅ Si es profesional, podemos mostrar 8 productos en lugar de 4
                  // en su categoría específica para que encuentre todo más rápido
                  const esCatPro = cat.slug === 'uso-profesional'
                  const limite = esCatPro && userTags === 'PROFESIONAL' ? 8 : 4
                  const productosAMostrar = productosDeEstaCategoria.slice(0, limite)

                  if (productosDeEstaCategoria.length === 0) return null


                  return (
                    <div key={cat.id} className={`space-y-10 ${esCatPro && userTags === 'PROFESIONAL' ? 'bg-[#4A5D45]/5 p-8 rounded-[3rem] border border-[#4A5D45]/10' : ''}`}>
                      <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-[#D6D6C2] pb-4 gap-4">
                        <div className="text-left">
                          <h2 className="text-3xl font-serif font-bold text-[#3A4031] uppercase tracking-tight flex items-center gap-3">
                            {cat.nombre}
                            {esCatPro && <span className="text-[9px] bg-[#4A5D45] text-white px-2 py-1 rounded-full">Exclusivo Pro</span>}
                          </h2>
                          <p className="text-[10px] text-[#A3B18A] font-bold uppercase tracking-widest mt-1 text-left">
                            {esCatPro ? "Tu línea de gabinete con precio preferencial" : "Especialidad Di Rosa"}
                          </p>
                        </div>
                        <Link href={`/tienda?categoria=${cat.slug}`} prefetch={false} onNavigate={e => { e.preventDefault(); onCategoria(cat.slug) }} className="w-fit">
                          <Button variant="ghost" className="text-[#4A5D45] font-bold text-[10px] uppercase tracking-widest hover:bg-[#4A5D45] hover:text-white transition-all rounded-full px-6 border border-[#4A5D45]/10 md:border-none">
                            Ver línea completa <ArrowRight className="ml-2 w-3 h-3" />
                          </Button>
                        </Link>
                      </div>
                      <ProductGrid productos={productosAMostrar} />
                    </div>
                  )
                })
              ) : (
                <ProductGrid productos={productosFiltrados} priorizarPrimerasImagenes />
              )}
            </div>
          )}
        </>
  )
})

function EmptyState() {
  return (
    <div className="text-center py-24 bg-white/50 rounded-[3rem] border-2 border-dashed border-[#D6D6C2]">
      <h3 className="text-xl font-bold text-[#4A5D45] mb-2 uppercase tracking-tighter">Sin resultados</h3>
      <p className="text-[#5B6350] mb-8 font-light italic text-center">Probá con otros términos o navegá por categorías.</p>
    </div>
  )
}