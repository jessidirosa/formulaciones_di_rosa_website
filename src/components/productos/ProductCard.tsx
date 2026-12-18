'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useCart } from '@/contexts/CartContext'
import { ShoppingCart, Eye, Sparkles, Loader2, CreditCard, ShoppingBag } from 'lucide-react'
import { useRouter } from 'next/navigation'


interface Presentacion {
  id: number
  nombre: string
  precio: number
  stock: number
}

interface Categoria {
  id: number
  nombre: string
  slug: string
}

interface Producto {
  id: string
  nombre: string
  slug: string
  descripcionCorta: string
  categoria: string
  precio: number
  imagen: string
  destacado: boolean
  stock: number
  presentaciones?: Presentacion[]
  categorias?: { categoria: Categoria }[] // Relación con categorías de la DB
}

interface ProductCardProps {
  producto: Producto
  imagenPrioritaria?: boolean
}

const priceFormatter = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  minimumFractionDigits: 0,
})
const formatPrice = (price: number) => priceFormatter.format(price)

export default function ProductCard({ producto, imagenPrioritaria = false }: ProductCardProps) {
  const { addItem } = useCart()
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const tienePresentaciones = producto.presentaciones && producto.presentaciones.length > 0
  const precioBase = tienePresentaciones
    ? Math.min(...producto.presentaciones!.map(p => p.precio))
    : producto.precio

  const stockTotal = tienePresentaciones
    ? producto.presentaciones!.reduce((acc, p) => acc + p.stock, 0)
    : (producto.stock || 0)

  const precioTransferencia = precioBase * 0.9

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault()
    if (tienePresentaciones) {
      router.push(`/tienda/${producto.slug}`)
      return
    }

    setIsLoading(true)
    try {
      const productoCarrito = {
        id: producto.id,
        nombre: producto.nombre,
        slug: producto.slug,
        precio: precioBase,
        imagen: producto.imagen,
        categoria: producto.categoria
      }
      addItem(productoCarrito as any, 1)
    } catch (error) {
      console.error('Error al agregar producto:', error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="group overflow-hidden hover:shadow-xl transition-all duration-500 border-none bg-white rounded-2xl shadow-sm flex flex-col h-full max-w-sm mx-auto w-full text-left">
      <Link href={`/tienda/${producto.slug}`} className="relative block aspect-square overflow-hidden bg-[#F9F9F7]">
        <img
          loading={imagenPrioritaria ? "eager" : "lazy"}
          decoding="async"
          src={producto.imagen || '/images/placeholder-producto.jpg'}
          alt={producto.nombre}
          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-in-out"
          onError={(e) => {
            const target = e.target as HTMLImageElement
            target.src = `https://placehold.co/400x500/F5F5F0/4A5D45?text=${encodeURIComponent(producto.nombre)}`
          }}
        />
        <div className="absolute top-3 left-3 flex flex-col gap-1.5 z-10">
          {producto.destacado && (
            <Badge className="bg-[#4A5D45] text-[#F5F5F0] border-none px-2.5 py-0.5 text-[9px] uppercase tracking-widest font-bold">
              Destacado
            </Badge>
          )}
          {stockTotal <= 5 && stockTotal > 0 && (
            <Badge className="bg-[#A3B18A] text-white border-none px-2.5 py-0.5 text-[9px] uppercase tracking-widest font-bold">
              Últimas unidades
            </Badge>
          )}
          {stockTotal === 0 && (
            <Badge className="bg-gray-400 text-white border-none px-2.5 py-0.5 text-[9px] uppercase tracking-widest font-bold">
              Agotado
            </Badge>
          )}
        </div>
      </Link>

      <CardHeader className="pt-4 pb-1 px-5">
        <div className="space-y-1.5">
          {/* ✅ TAGS DE CATEGORÍAS */}
          <div className="flex flex-wrap gap-1">
            {producto.categorias && producto.categorias.length > 0 ? (
              producto.categorias.map((rel) => (
                <Badge
                  key={rel.categoria.id}
                  variant="outline"
                  className="bg-[#F5F5F0] border-[#D6D6C2] text-[#4A5D45] text-[8px] px-2 py-0 uppercase font-bold tracking-tighter"
                >
                  {rel.categoria.nombre}
                </Badge>
              ))
            ) : (
              <p className="text-[9px] uppercase tracking-[0.15em] font-bold text-[#A3B18A]">
                {producto.categoria || 'Cosmética Magistral'}
              </p>
            )}
          </div>

          <Link href={`/tienda/${producto.slug}`}>
            {/* ✅ NOMBRE COMPLETO */}
            <h3 className="font-bold text-[#3A4031] text-base leading-tight group-hover:text-[#4A5D45] transition-colors uppercase tracking-tight">
              {producto.nombre}
            </h3>
          </Link>
        </div>
      </CardHeader>

      <CardContent className="px-5 py-2 flex-grow">
        {/* ✅ DESCRIPCIÓN COMPLETA (Se eliminó line-clamp-2) */}
        <p className="text-xs text-[#5B6350] leading-snug italic">
          {producto.descripcionCorta}
        </p>
      </CardContent>

      <CardFooter className="px-4 md:px-5 pb-6 pt-2 flex flex-col gap-4">
        <div className="w-full flex flex-col gap-3">

          {/* PRECIO DE LISTA: Optimizado para móvil */}
          <div className="flex flex-row justify-between items-end px-1 gap-2">
            <div className="flex flex-col text-left">
              <span className="text-[8px] md:text-[9px] uppercase tracking-widest text-[#A3B18A] font-black leading-none mb-1">
                {tienePresentaciones ? 'Desde' : 'Precio de lista'}
              </span>
              <div className="flex items-center gap-1">
                <CreditCard className="hidden xs:block h-3 w-3 text-[#5B6350]" />
                <span className="text-xl md:text-2xl font-serif font-bold text-[#3A4031] whitespace-nowrap">
                  {formatPrice(precioBase)}
                </span>
              </div>
            </div>

            {/* Badge "En Cuotas" ahora es más flexible */}
            <Badge className="bg-[#F9F9F7] text-[#5B6350] border-[#E9E9E0] shadow-none text-[7px] md:text-[8px] font-bold px-1.5 h-5 flex-shrink-0 mb-1">
              En CUOTAS
            </Badge>
          </div>

          {/* PRECIO TRANSFERENCIA: Contenedor más compacto */}
          <div className="flex justify-between items-center bg-[#F9F9F7] p-2 md:p-2.5 rounded-xl border border-[#E9E9E0]/50 transition-all hover:bg-[#F5F5F0]">
            <div className="flex flex-col text-left">
              <span className="text-[7px] md:text-[8px] uppercase tracking-tight text-[#4A5D45] font-bold opacity-70 leading-none mb-0.5">
                Transferencia
              </span>
              <span className="text-sm md:text-base font-bold text-[#4A5D45] whitespace-nowrap">
                {formatPrice(precioTransferencia)}
              </span>
            </div>
            <Badge className="bg-[#4A5D45] text-white shadow-none border-none text-[7px] md:text-[8px] font-black px-1.5 h-4 md:h-5">
              10% OFF
            </Badge>
          </div>
        </div>

        {/* BOTONES: Aseguramos que no se rompan en pantallas muy chicas */}
        <div className="w-full flex gap-2">
          <button
            onClick={handleAddToCart}
            disabled={isLoading || stockTotal === 0}
            className={`flex-[3] rounded-xl h-10 font-bold text-[10px] uppercase tracking-widest transition-all
    ${stockTotal === 0 ? 'bg-gray-100 text-gray-400' : 'bg-[#4A5D45] text-white hover:bg-[#3A4031]'}`}
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin mx-auto" />
            ) : (
              <span className="whitespace-nowrap px-1">
                {stockTotal === 0 ? 'Sin Stock' : tienePresentaciones ? 'Opciones' : 'Añadir'}
              </span>
            )}
          </button>
          <Link href={`/tienda/${producto.slug}`} className="flex-1">
            <Button variant="outline" className="h-10 w-full p-0 rounded-xl border-[#D6D6C2] text-[#4A5D45]">
              <Eye className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </CardFooter>
    </Card>
  )
}