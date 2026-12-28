'use client'

import { useState } from 'react'
import { useCart } from '@/contexts/CartContext'
import { useUser } from '@/contexts/UserContext'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import CartItem from '@/components/carrito/CartItem'
import CartSummary from '@/components/carrito/CartSummary'
import CheckoutProgress from '@/components/checkout/CheckoutProgress'
import { AVISO_CORREO_GRATIS } from '@/lib/shipping/policy'
import EstimatedDate from '@/components/carrito/EstimatedDate'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { ShoppingBag, ArrowRight, ShieldCheck, Truck, AlertCircle, UserPlus, Ghost, Award, Trash2 } from 'lucide-react'

export default function CarritoPage() {
  const { state, clearCart } = useCart()
  const { isAuthenticated, user } = useUser()
  const router = useRouter()
  const [showGuestModal, setShowGuestModal] = useState(false)

  const handleClearCart = (e: React.MouseEvent) => {
    e.preventDefault(); // Evitamos cualquier comportamiento extraño del botón
    e.stopPropagation();

    const confirmar = window.confirm("¿Deseas vaciar toda tu selección magistral?");
    if (confirmar) {
      console.log("Vaciando carrito...");
      clearCart();
    }
  };

  if (state.items.length === 0) {
    return (
      <div className="min-h-[70vh] flex items-center bg-[#F5F5F0]">
        <div className="container mx-auto px-4 py-16">
          <div className="max-w-2xl mx-auto text-center">
            <div className="mb-8">
              <div className="w-24 h-24 bg-[#E9E9E0] rounded-full flex items-center justify-center mx-auto mb-6">
                <ShoppingBag className="h-10 w-10 text-[#A3B18A]" />
              </div>
              <h1 className="text-3xl md:text-4xl font-bold text-[#3A4031] mb-4">Tu carrito está esperando</h1>
              <p className="text-[#5B6350] mb-8 text-lg">Todavía no sumaste ninguna de nuestras formulaciones magistrales. ¡Explorá nuestras líneas exclusivas y encontrá el cuidado que tu piel merece!</p>
            </div>
            <div className="space-y-8">
              <Link href="/tienda">
                <Button size="lg" className="bg-[#4A5D45] hover:bg-[#3D4C39] text-[#F5F5F0] px-10 rounded-full font-bold shadow-lg">Ir a la Tienda Online</Button>
              </Link>
              <div className="pt-8 border-t border-[#D6D6C2]">
                <p className="text-xs uppercase tracking-widest text-[#A3B18A] font-bold mb-6">
                  {user?.tags === 'PROFESIONAL' ? 'Accesos Rápidos para Profesionales' : '¿Qué estás buscando hoy?'}
                </p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-2xl mx-auto">
                  {user?.tags === 'PROFESIONAL' ? (
                    // ✅ Categorías para Profesionales
                    <>
                      <Link href="/tienda?categoria=uso-profesional" className="col-span-2 md:col-span-2">
                        <Button variant="outline" className="w-full border-[#4A5D45] text-[#4A5D45] bg-[#4A5D45]/5 hover:bg-[#4A5D45] hover:text-white rounded-xl font-bold">
                          ✨ LÍNEA PROFESIONAL COMPLETA
                        </Button>
                      </Link>
                      <Link href="/tienda?categoria=peeling">
                        <Button variant="outline" className="w-full border-[#D6D6C2] text-[#5B6350] rounded-xl font-bold">Peelings</Button>
                      </Link>
                      <Link href="/tienda?categoria=esteriles">
                        <Button variant="outline" className="w-full border-[#D6D6C2] text-[#5B6350] rounded-xl font-bold">Estériles</Button>
                      </Link>
                    </>
                  ) : (
                    // ❌ Categorías Generales
                    ['Anti age', 'Capilar', 'Corporal', 'Solares'].map((cat) => (
                      <Link key={cat} href={`/tienda?categoria=${cat.toLowerCase().replace(' ', '-')}`}>
                        <Button variant="outline" className="w-full border-[#D6D6C2] text-[#5B6350] hover:bg-white hover:border-[#4A5D45] rounded-lg">{cat}</Button>
                      </Link>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F5F5F0] py-5 sm:py-12">
      <div className="container mx-auto px-4">
        {/* Cabecera con botón Vaciar */}
        <div className="mb-4 border-l-4 border-[#4A5D45] pl-3 sm:pl-6 flex flex-wrap gap-2 justify-between items-center">
          <div className="text-left">
            <h1 className="text-3xl md:text-4xl font-bold text-[#3A4031] mb-2">Tu carrito</h1>
            <p className="text-[#5B6350] font-medium italic">{state.cantidadItems} productos listos</p>
          </div>

          {/* ✅ BOTÓN VACIAR CARRITO */}
          <Button
            type="button" // Forzamos que sea tipo botón y no submit
            variant="ghost"
            onClick={handleClearCart}
            className="text-[#A3B18A] hover:text-red-500 hover:bg-red-50 text-[10px] font-bold uppercase tracking-widest gap-2 mb-1 z-50 relative"
          >
            <Trash2 className="w-3 h-3" /> Vaciar Carrito
          </Button>
        </div>

        <CheckoutProgress step={0}/>
        <div className="lg:hidden bg-white border rounded-xl p-4 mb-4 flex flex-wrap items-center justify-between gap-2">
          <div><p className="text-xs text-[#5B6350]">Subtotal de productos</p><strong className="text-xl text-[#3A4031]">{state.total.toLocaleString('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:0})}</strong></div>
          <Button onClick={()=>isAuthenticated?router.push('/checkout'):setShowGuestModal(true)} className="w-full bg-[#4A5D45] text-white h-12 font-bold">Continuar con la compra <ArrowRight size={17}/></Button>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-10">
          <div className="lg:col-span-2 space-y-6">
            <Card className="border-none shadow-sm bg-white overflow-hidden rounded-2xl">
              <CardHeader className="bg-[#F9F9F7] border-b border-[#E9E9E0]">
                <CardTitle className="flex items-center justify-between text-[#3A4031] text-lg">
                  <span className="flex items-center gap-2"><ShoppingBag className="w-5 h-5 text-[#4A5D45]" /> Detalle del pedido</span>
                  <Badge className="bg-[#E9E9E0] text-[#4A5D45] border-none">{state.cantidadItems} {state.cantidadItems === 1 ? 'Producto' : 'Productos'}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 text-left">
                <div className="divide-y divide-[#F5F5F0]">
                  {state.items.map((item) => (
                    <div key={JSON.stringify([item.producto.id,item.producto.notasPersonalizadas])} className="p-3 sm:p-6 hover:bg-[#F9F9F7] transition-colors"><CartItem item={item} /></div>
                  ))}
                </div>
              </CardContent>
            </Card>
            <div className="text-left">
              <Link href="/tienda" className="inline-flex items-center gap-2 text-[#4A5D45] font-bold text-sm hover:underline ml-2">← Seguir explorando productos</Link>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-[#4A5D45] text-[#F5F5F0] p-5 rounded-2xl flex items-center justify-around shadow-md">
              <div className="flex flex-col items-center text-center gap-1"><ShieldCheck className="w-5 h-5 text-[#A3B18A]" /><span className="text-[10px] font-bold uppercase tracking-tighter">Pago Seguro</span></div>
              <div className="w-[1px] h-8 bg-[#F5F5F0]/20"></div>
              <div className="flex flex-col items-center text-center gap-1"><Truck className="w-5 h-5 text-[#A3B18A]" /><span className="text-[10px] font-bold uppercase tracking-tighter">Envíos a todo el país</span></div>
            </div>

            <EstimatedDate />

            <div className="bg-white rounded-2xl shadow-sm border border-[#E9E9E0] overflow-hidden">
              <div className="p-6">
                <CartSummary subtotal={state.total} cantidadItems={state.cantidadItems} />
                <Separator className="my-6 bg-[#F5F5F0]" />
                <div className="space-y-4">
                  <Button onClick={()=>isAuthenticated?router.push('/checkout'):setShowGuestModal(true)} className="w-full bg-[#4A5D45] hover:bg-[#3D4C39] text-white h-14 rounded-xl font-bold text-base">Continuar con la compra <ArrowRight size={18}/></Button>
                  {isAuthenticated && <p className="text-sm text-[#5B6350]">Comprando como {user?.nombre} {user?.apellido}</p>}

                </div>
              </div>
            </div>

            {/* Banner Profesional en Carrito */}
            <Link href="/servicios" className="block group">
              <div className="bg-[#3A4031] p-4 rounded-2xl border border-[#4A5D45] flex items-center gap-4 transition-all group-hover:bg-[#4A5D45] text-left">
                <Award className="w-8 h-8 text-[#A3B18A]" />
                <div>
                  <p className="text-[10px] font-bold text-[#A3B18A] uppercase tracking-widest">¿Sos Profesional?</p>
                  <p className="text-xs text-[#F5F5F0] font-medium">Validá tu título y obtené descuentos especiales.</p>
                </div>
              </div>
            </Link>

            <div className="bg-[#E9E9E0] border border-[#D6D6C2] p-5 rounded-2xl text-left">
              <div className="flex items-center gap-4">
                <div className="bg-[#4A5D45] p-2 rounded-lg"><Truck className="w-5 h-5 text-white" /></div>
                <div>
                  <p className="font-bold text-[#3A4031] text-sm uppercase tracking-tight">Envío sin cargo</p>
                  <p className="text-xs text-[#5B6350]">{AVISO_CORREO_GRATIS}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={showGuestModal} onOpenChange={setShowGuestModal}>
        <DialogContent className="z-[120] max-w-md rounded-2xl border-none p-0 max-h-[calc(100dvh-1rem)] overflow-y-auto bg-white shadow-2xl">
          <div className="p-8 text-center">
            <div className="flex justify-center mb-6"><div className="bg-[#F9F9F7] p-4 rounded-full border border-[#E9E9E0]"><AlertCircle className="w-10 h-10 text-[#A3B18A]" /></div></div>
            <DialogHeader className="space-y-3">
              <DialogTitle className="text-2xl font-serif font-bold text-[#3A4031] text-center">¿Cómo querés continuar?</DialogTitle>
              <DialogDescription className="text-[#5B6350] text-sm leading-relaxed text-center">Podés ingresar a tu cuenta o comprar sin registrarte. En ambos casos recibirás la confirmación y el enlace de seguimiento por correo.</DialogDescription>
            </DialogHeader>
            <div className="mt-8 flex flex-col gap-3">
              <Button onClick={() => router.push('/checkout')} className="w-full bg-[#4A5D45] text-white h-12 font-bold rounded-xl">Continuar como invitado <ArrowRight size={17}/></Button>
              <Link href="/mi-cuenta/login?volver=/checkout" className="text-[#4A5D45] font-semibold border rounded-xl p-3">Iniciar sesión</Link>
              <Link href="/mi-cuenta/registro?volver=/checkout" className="text-[#4A5D45] font-semibold p-2 underline">Crear mi cuenta</Link>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}