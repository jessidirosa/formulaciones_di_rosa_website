'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import PurchaseOptions from './PurchaseOptions'
import ProductShareButton from './ProductShareButton'
import { FlaskConical } from 'lucide-react'


type Presentacion = {
  id: number
  nombre: string
  precio: number
  stock: number
}

type Categoria = {
  id: number
  nombre: string
  slug: string
}

type ProductoDetalle = {
  id: number
  nombre: string
  slug: string
  descripcionCorta: string | null
  descripcionLarga?: string | null
  categoria: string | null
  precio: number
  imagen: string | null
  stock: number | null
  destacado: boolean
  modoUso?: string | null
  presentaciones?: Presentacion[]
  categorias?: { categoria: Categoria }[] // ✅ Relación con categorías de la DB
}

interface ProductDetailProps {
  producto: ProductoDetalle
  productosRelacionados: any[]
}

export default function ProductDetail({ producto, productosRelacionados }: ProductDetailProps) {
  const [imagenError, setImagenError] = useState(false)
  const imageSrc = !imagenError && producto.imagen ? producto.imagen : `https://placehold.co/800x800/F5F5F0/4A5D45?text=${encodeURIComponent(producto.nombre)}`

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 text-left">
        <div className="space-y-4">
          <Card className="overflow-hidden border-none shadow-xl rounded-[2.5rem] bg-white">
            <div className="relative aspect-square">
              <img
                src={imageSrc}
                alt={producto.nombre}
                className="w-full h-full object-cover transition-all duration-700"
                onError={() => setImagenError(true)}
              />
              {producto.destacado && (
                <div className="absolute top-6 left-6">
                  <Badge className="bg-[#4A5D45] text-[#F5F5F0] border-none px-4 py-1.5 text-[10px] uppercase tracking-widest font-bold shadow-lg">
                    Fórmula Destacada
                  </Badge>
                </div>
              )}
            </div>
          </Card>
        </div>

        <div className="flex flex-col space-y-6">
          <header className="space-y-3">
            {/* ✅ TAGS DE CATEGORÍAS MEJORADOS */}
            <div className="flex flex-wrap gap-2">
              {producto.categorias && producto.categorias.length > 0 ? (
                producto.categorias.map((rel) => (
                  <Badge
                    key={rel.categoria.id}
                    className="bg-[#A3B18A]/10 text-[#4A5D45] border-[#A3B18A]/20 px-3 py-1 text-[9px] uppercase tracking-[0.1em] font-bold"
                  >
                    {rel.categoria.nombre}
                  </Badge>
                ))
              ) : (
                <p className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#A3B18A]">
                  {producto.categoria || 'Cosmética Magistral'}
                </p>
              )}
            </div>

            <h1 className="text-4xl font-bold text-[#3A4031] uppercase tracking-tight">{producto.nombre}</h1>
            <p className="text-[#5B6350] text-lg italic whitespace-pre-line leading-relaxed border-l-4 border-[#A3B18A]/30 pl-4">
              {producto.descripcionCorta}
            </p>
            <ProductShareButton producto={producto} />
          </header>

          <PurchaseOptions producto={producto} />

          <div className="space-y-4">
            {producto.descripcionLarga && (
              <Card className="border-none bg-[#E9E9E0]/30 rounded-[2rem] shadow-none">
                <CardHeader className="pb-2">
                  <CardTitle className="text-[10px] uppercase font-bold text-[#4A5D45] tracking-widest flex items-center gap-2">
                    <FlaskConical className="h-4 w-4" /> Composición y Detalles
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-line text-sm text-[#3A4031] leading-relaxed">
                    {producto.descripcionLarga}
                  </p>
                </CardContent>
              </Card>
            )}

            {productosRelacionados.length > 0 && (
              <div className="pt-12">
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-lg font-bold text-[#3A4031] uppercase tracking-widest">También te puede interesar</h3>
                  <div className="h-[1px] flex-grow ml-6 bg-[#E9E9E0]"></div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                  {productosRelacionados.map((rel) => (
                    <Link key={rel.id} href={`/tienda/${rel.slug}`} className="group text-left">
                      <div className="aspect-square rounded-2xl overflow-hidden bg-[#F9F9F7] mb-3 border border-[#E9E9E0] relative shadow-sm group-hover:shadow-md transition-all">
                        <img
                          src={rel.imagen || `https://placehold.co/400x400/F5F5F0/4A5D45?text=${encodeURIComponent(rel.nombre)}`}
                          alt={rel.nombre}
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                        />
                      </div>
                      <p className="text-[8px] uppercase font-bold text-[#A3B18A] mb-1 tracking-widest">{rel.categoria || 'DI ROSA'}</p>
                      <p className="text-xs font-bold text-[#3A4031] group-hover:text-[#4A5D45] transition-colors leading-tight uppercase line-clamp-2">
                        {rel.nombre}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}