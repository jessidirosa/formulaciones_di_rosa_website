'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useCart } from '@/contexts/CartContext'
import { useUser } from '@/contexts/UserContext'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import CheckoutProgress from '@/components/checkout/CheckoutProgress'
import { costoEnvioOnline, type TipoEntrega } from '@/lib/shipping/policy'
import CheckoutForm from '@/components/checkout/CheckoutForm'
import ShippingOptions from '@/components/checkout/ShippingOptions'
import PaymentSection from '@/components/checkout/PaymentSection'
import OrderSummary from '@/components/checkout/OrderSummary'
import EstimatedDate from '@/components/carrito/EstimatedDate'
import { ArrowLeft, Lock, CreditCard, ShieldCheck, Star } from 'lucide-react'
import { toast } from 'sonner'

export interface CheckoutData {
  nombre: string
  apellido: string
  emailCliente: string
  telefono: string
  dni?: string
  direccion?: string
  ciudad?: string
  localidad?: string
  provincia?: string
  codigoPostal?: string
  metodoPago?: 'MERCADOPAGO' | 'TRANSFERENCIA' | 'TARJETA'
  aplicarDescuentoTransfer?: boolean
  cuotasMP?: number
  tipoEntrega: TipoEntrega
  aceptaCostoMoto?: boolean
  carrier?: 'CORREO_ARGENTINO' | 'ANDREANI'
  sucursalId?: string
  sucursalNombre?: string
  carrierService?: string
  sucursalCorreo?: string
  cuponCodigo?: string
  cuponDescuento?: number
  notas?: string
}

export default function CheckoutPage() {
  const router = useRouter()
  const { state, clearCart } = useCart()
  const { isAuthenticated, user } = useUser()
  const [currentStep, setCurrentStep] = useState(1)
  const [isProcessing, setIsProcessing] = useState(false)
  const [submitError,setSubmitError]=useState('')
  const submitting=useRef(false)

  // ✅ Estado inicializado correctamente con los nombres de la interfaz
  const [checkoutData, setCheckoutData] = useState<CheckoutData>({
    nombre: '',
    apellido: '',
    emailCliente: '',
    telefono: '',
    dni: '',
    direccion: '',
    localidad: '',
    provincia: '',
    codigoPostal: '',
    metodoPago: 'MERCADOPAGO',
    aplicarDescuentoTransfer: false,
    cuotasMP: 1,
    tipoEntrega: 'RETIRO_LOCAL',
    carrier: 'CORREO_ARGENTINO',
    sucursalId: '',
    sucursalNombre: '',
    cuponCodigo: '',
    cuponDescuento: 0
  })

  // ✅ Efecto para cargar datos del usuario logueado
  // ✅ Traemos los datos directamente de la base de datos para asegurarnos de incluir la dirección
  useEffect(() => {
    if (isAuthenticated) {
      fetch('/api/auth/me')
        .then(res => res.json())
        .then(data => {
          if (data?.user) {
            const u = data.user
            setCheckoutData(prev => ({
              ...prev,
              nombre: prev.nombre || u.nombre || '',
              apellido: prev.apellido || u.apellido || '',
              emailCliente: prev.emailCliente || u.email || '',
              telefono: prev.telefono || u.telefono || '',
              dni: prev.dni || u.dni || '',
              direccion: prev.direccion || u.direccion || '',
              localidad: prev.localidad || u.localidad || '',
              provincia: prev.provincia || u.provincia || '',
              codigoPostal: prev.codigoPostal || u.codigoPostal || '',
            }))
          }
        })
        .catch(err => console.error("Error al cargar dirección guardada:", err))
    }
  }, [isAuthenticated])

  const costoEnvio = costoEnvioOnline(checkoutData.tipoEntrega, state.total)

  const subtotal = state.total
  const cuponDescuento = checkoutData.cuponDescuento || 0

  // ✅ BENEFICIO PROFESIONAL AUTOMÁTICO (10%)
  // Detectamos si el usuario logueado tiene el tag correspondiente
  const esProfesional = user?.tags === 'PROFESIONAL'
  const profesionalDiscount = esProfesional ? Math.round(subtotal * 0.10) : 0

  const transferDiscount = checkoutData.aplicarDescuentoTransfer ? Math.round(subtotal * 0.10) : 0
  const descuentoTotal = cuponDescuento + profesionalDiscount + transferDiscount
  const totalFinal = subtotal + costoEnvio - descuentoTotal

  const updateCheckoutData = (update: Partial<CheckoutData>) => {
    setCheckoutData(prev => ({ ...prev, ...update }))
  }

  const handleSubmit = async () => {
    if(submitting.current)return
    submitting.current=true;setSubmitError("");setIsProcessing(true)
    try {
      const items = state.items.map(item => ({
        productoId: Number(String(item.producto.id).split("-")[0]),
        presentacionId: Number(String(item.producto.id).split("-")[1]) || null,
        slug: item.producto.slug,
        cantidad: item.cantidad,
        precioUnitario: item.producto.precio,
        subtotal: item.producto.precio * item.cantidad,
        nombreProducto: item.producto.nombre,
        categoriaProducto: item.producto.categoria,
        notasPersonalizadas: item.producto.notasPersonalizadas || ""
      }))

      const orderData = {
        nombreCliente: checkoutData.nombre,
        apellidoCliente: checkoutData.apellido,
        emailCliente: checkoutData.emailCliente,
        telefonoCliente: checkoutData.telefono,
        dniCliente: checkoutData.dni,
        direccion: checkoutData.direccion,
        localidad: checkoutData.localidad,
        provincia: checkoutData.provincia,
        codigoPostal: checkoutData.codigoPostal,
        carrier: checkoutData.carrier,
        sucursalId: checkoutData.sucursalId,
        sucursalNombre: checkoutData.sucursalNombre,
        sucursalCorreo: checkoutData.sucursalCorreo,
        aceptaCostoMoto: checkoutData.aceptaCostoMoto === true,
        notasCliente: checkoutData.notas,
        metodoPago: checkoutData.metodoPago,
        aplicarDescuentoTransfer: checkoutData.aplicarDescuentoTransfer,
        descuento: descuentoTotal,
        tipoEntrega: checkoutData.tipoEntrega,
        subtotal,
        costoEnvio,
        total: totalFinal,
        items,
        cuponCodigo: checkoutData.cuponCodigo || null,
        cuponDescuento,
      }

      const response = await fetch('/api/checkout/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData)
      })

      const result = await response.json()

      if (!response.ok || (!result.ok && !result.success)) {
        setSubmitError(result.error || 'No se pudo crear el pedido')
        return
      }

      if (response.ok && (result.ok || result.success)) {
        if (isAuthenticated) {
          await fetch('/api/auth/me', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              nombre: checkoutData.nombre,
              apellido: checkoutData.apellido,
              telefono: checkoutData.telefono,
              dni: checkoutData.dni,
              direccion: checkoutData.direccion,
              localidad: checkoutData.localidad,
              provincia: checkoutData.provincia,
              codigoPostal: checkoutData.codigoPostal,
            })
          }).catch(err => console.error("Error actualizando perfil:", err))
        }
        clearCart()
        if (checkoutData.metodoPago === 'TRANSFERENCIA') {
          router.push(`/checkout/transferencia/${result.pedidoId}`)
        } else {
          const mpUrl = result.initPoint || result.mercadoPagoUrl
          if (mpUrl) window.location.href = mpUrl
          else router.push(`/checkout/confirmacion/${result.pedidoId}`)
        }
      }
    } catch (error) {
      console.error('Error en checkout:', error);setSubmitError("No se pudo completar la compra. Revisá la conexión e intentá nuevamente.")
    } finally {
      submitting.current=false;setIsProcessing(false)
    }
  }

  if (state.items.length === 0) return <div className="p-8 text-center"><Button onClick={()=>router.push("/carrito")}>Volver al carrito</Button></div>

  const steps = [
    { number: 1, title: 'Datos personales', completed: currentStep > 1 },
    { number: 2, title: 'Entrega', completed: currentStep > 2 },
    { number: 3, title: 'Pago', completed: false }
  ]

  return (
    <div className="min-h-screen bg-[#F5F5F0] py-5 sm:py-12">
      <div className="container mx-auto px-4">
        <div className="flex items-center gap-3 mb-4">
          <Button
            variant="ghost"
            onClick={() => router.push('/carrito')}
            className="rounded-full bg-white hover:bg-[#E9E9E0] text-[#4A5D45] h-12 w-12 p-0 shadow-sm"
          >
            <ArrowLeft className="h-6 w-6" />
          </Button>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#3A4031]">Finalizar Pedido</h1>
            <p className="text-[#5B6350] font-medium italic">Laboratorio Di Rosa — Transacción Protegida</p>
          </div>
        </div>

        <CheckoutProgress step={currentStep as 1|2|3}/>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-10 mt-5">
          <div className="lg:col-span-2 space-y-8 text-left">
            <Card className="border-none shadow-md rounded-2xl overflow-hidden">
              <CardHeader className="bg-white border-b border-[#F5F5F0] p-6">
                <CardTitle className="flex items-center gap-4 text-[#3A4031]">
                  <span className="w-8 h-8 bg-[#4A5D45] text-white rounded-full flex items-center justify-center text-sm font-bold">
                    {currentStep}
                  </span>
                  {steps[currentStep - 1].title}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 sm:p-8 bg-white">
                {currentStep === 1 && (
                  <CheckoutForm data={checkoutData} onChange={updateCheckoutData} onNext={() => {setCurrentStep(2);window.scrollTo({top:0})}} />
                )}
                {currentStep === 2 && (
                  <ShippingOptions subtotal={subtotal} data={checkoutData} onChange={updateCheckoutData} onNext={() => setCurrentStep(3)} onBack={() => setCurrentStep(1)} />
                )}
                {submitError && <p role="alert" className="p-3 text-sm rounded-xl bg-red-50 text-red-800 mb-3">{submitError}</p>}
                {currentStep === 3 && (
                  <PaymentSection data={checkoutData} onChange={updateCheckoutData} onSubmit={handleSubmit} onBack={() => setCurrentStep(2)} isProcessing={isProcessing} subtotal={subtotal} total={totalFinal} />
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            {/* ✅ AVISO DE BENEFICIO ACTIVO */}
            {user?.tags === 'PROFESIONAL' && (
              <Card className="border-[#A3B18A] bg-[#4A5D45] text-white overflow-hidden rounded-2xl shadow-lg border-2 animate-in fade-in slide-in-from-right-4">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="bg-white/20 p-2 rounded-full">
                    <Star className="h-4 w-4 text-amber-300 fill-amber-300" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest opacity-80">Beneficio Di Rosa</p>
                    <p className="text-xs font-bold uppercase tracking-tight">Descuento profesional aplicado</p>
                  </div>
                </CardContent>
              </Card>
            )}
            <EstimatedDate />
            <OrderSummary
              items={state.items}
              subtotal={subtotal}
              costoEnvio={costoEnvio}
              descuento={descuentoTotal} // Aquí ya viaja el 15% extra si es profesional
              total={totalFinal}
              tipoEntrega={checkoutData.tipoEntrega}
            />
          </div>
        </div>
      </div>
    </div>
  )
}