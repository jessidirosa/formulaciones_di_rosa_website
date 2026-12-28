'use client'

import { useEffect, useState } from 'react'
import { useUser } from '@/contexts/UserContext'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from "sonner"
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useCart } from "@/contexts/CartContext"
import {
  User,
  Package,
  Settings,
  LogOut,
  Eye,
  Phone,
  FlaskConical,
  Pencil,
  Loader2,
  X,
  Lock,
  Mail,
  RefreshCw,
  Star
} from 'lucide-react'

interface Pedido {
  id: string
  numero: string
  fechaCreacion: string
  estado: string
  estadoPago: string
  total: number
  cantidadItems: number
  fechaEstimadaEnvio: string
  publicToken?: string | null
  items?: any[]
}

export default function MiCuentaPage() {
  const { user, isAuthenticated, isLoading, logout, refreshUser } = useUser()
  const { addItem } = useCart()
  const router = useRouter()
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [pedidosLoading, setPedidosLoading] = useState(true)
  const [isRedoing, setIsRedoing] = useState<string | null>(null) // Estado para el spinner del botón

  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [editForm, setEditForm] = useState({
    nombre: '',
    apellido: '',
    email: '',
    telefono: '',
    currentPassword: '',
    newPassword: ''
  })
  const [isSaving, setIsSaving] = useState(false)
  const [profileError,setProfileError]=useState('')
  const [profileSaved,setProfileSaved]=useState(false)

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/mi-cuenta/login')
    }
  }, [isAuthenticated, isLoading, router])

  useEffect(() => {
    if (isAuthenticated && user) {
      fetchPedidos()

    }
  }, [isAuthenticated, user?.id])

  useEffect(() => {
    if (isAuthenticated && refreshUser) {
      // Al entrar a la página, pedimos los datos más frescos
      // para ver si el admin nos cambió el tag
      refreshUser();
    }
  }, []); // Se ejecuta una sola vez al montar

  const fetchPedidos = async () => {
    try {
      const response = await fetch('/api/pedidos/mis-pedidos', { credentials: 'include' })
      if (response.ok) {
        const data = await response.json()
        setPedidos(data.pedidos || [])
      }
    } catch (error) {
      console.error('Error al cargar pedidos:', error)
    } finally {
      setPedidosLoading(false)
    }
  }

  /// ✅ FUNCIÓN REHACER PEDIDO: REFORZADA
  const handleRehacerPedido = async (pedido: any) => {
    setIsRedoing(pedido.id);
    console.log("🚀 Iniciando proceso para pedido:", pedido.numero);

    try {
      // 1. Buscamos el detalle completo
      const res = await fetch(`/api/pedidos/${pedido.id}`);

      if (!res.ok) {
        console.error("❌ Error en la respuesta de la API:", res.status);
        toast.error("No se pudo obtener la información del pedido.");
        return;
      }

      const data = await res.json();
      console.log("📦 Datos recibidos de la API:", data);

      // 2. Buscamos los items (Prisma a veces los devuelve dentro de 'pedido' o directo en la raíz)
      const itemsACargar = data.pedido?.items || data.items || [];

      if (!Array.isArray(itemsACargar) || itemsACargar.length === 0) {
        console.warn("⚠️ No se encontraron productos en el objeto:", data);
        toast.error("El pedido no tiene productos registrados para repetir.");
        return;
      }

      console.log("✅ Items encontrados:", itemsACargar.length);

      // 3. Procesamos e insertamos al carrito
      itemsACargar.forEach((item: any) => {
        const itemParaCarrito = {
          id: String(item.presentacionId || item.productoId || item.id),
          nombre: item.nombreProducto || "Producto",
          slug: item.producto?.slug || "producto",
          // Precio unitario histórico
          precio: Number(item.subtotal) / Number(item.cantidad),
          imagen: item.producto?.imagen || "/images/placeholder-producto.jpg",
          categoria: item.producto?.categoria || "General"
        };

        console.log("🛒 Agregando al carrito:", itemParaCarrito.nombre);
        addItem(itemParaCarrito as any, Number(item.cantidad));
      });

      toast.success("¡Productos añadidos con éxito!");

      // 4. Redirección controlada
      setTimeout(() => {
        router.push('/carrito');
      }, 600);

    } catch (error) {
      console.error("❌ Error crítico en handleRehacerPedido:", error);
      toast.error("Error al intentar repetir el pedido.");
    } finally {
      setIsRedoing(null);
    }
  };

  const openProfile = () => {
    if(!user)return
    setEditForm({nombre:user.nombre||'',apellido:user.apellido||'',email:user.email||'',telefono:user.telefono||'',currentPassword:'',newPassword:''})
    setProfileError('');setProfileSaved(false);setIsEditModalOpen(true)
  }
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if(isSaving)return
    setIsSaving(true);setProfileError('')
    try {
      const response=await fetch('/api/auth/me',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(editForm)})
      const data=await response.json()
      if(!response.ok){setProfileError(data.error||'No se pudieron guardar los datos.');return}
      setIsEditModalOpen(false);setProfileSaved(true)
      if(data.user.email!==user?.email){await logout();router.push('/mi-cuenta/login');return}
      await refreshUser()
    }catch{setProfileError('Error de conexión. Intentá nuevamente.')}
    finally{setIsSaving(false)}
  }

  const handleLogout = async () => {
    await logout()
    router.push('/')
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 0 }).format(price)
  }

  function formatDate(value?: string | Date | null) {
    if (!value) return "-"
    const date = value instanceof Date ? value : new Date(value)
    return isNaN(date.getTime()) ? "-" : date.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" })
  }

  const getEstadoBadge = (estado: string) => {
    const e = (estado || "").toLowerCase()
    const baseClass = "font-bold uppercase text-[10px] tracking-wider px-3"
    if (e === "pending_payment_transfer") return <Badge variant="outline" className={`${baseClass} border-amber-200 text-amber-600`}>Esperando Transferencia</Badge>
    if (e === "pendiente_mercadopago") return <Badge variant="outline" className={`${baseClass} border-blue-200 text-blue-600 bg-blue-50`}>Pago en Proceso</Badge>
    if (e === "transfer_proof_sent") return <Badge className={`${baseClass} bg-blue-100 text-blue-700 border-none`}>Comprobante enviado</Badge>
    if (e === "confirmado") return <Badge className={`${baseClass} bg-[#4A5D45] text-white border-none`}>Confirmado</Badge>
    if (e === "en_produccion") return <Badge className={`${baseClass} bg-[#4A5D45]/80 text-white border-none animate-pulse`}>En Preparación</Badge>
    if (e === "listo_envio") return <Badge className={`${baseClass} bg-[#A3B18A] text-white border-none`}>Listo</Badge>
    if (e === "enviado") return <Badge className={`${baseClass} bg-[#3A4031] text-white border-none`}>En camino</Badge>
    if (e === "entregado") return <Badge className={`${baseClass} bg-[#3A4031] text-white border-none opacity-50`}>Entregado</Badge>
    if (e.includes("cancelado") || e.includes("expired")) return <Badge variant="destructive" className={baseClass}>Cancelado</Badge>
    return <Badge variant="secondary" className={baseClass}>Pendiente</Badge>
  }

  if (isLoading) return <LoadingSkeleton />
  if (!isAuthenticated || !user) return null

  return (
    <div className="min-h-screen bg-[#F5F5F0] py-6 sm:py-12 text-left">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 border-l-4 border-[#4A5D45] pl-6 gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-[#3A4031]">Tu cuenta</h1>
            <p className="text-[#5B6350] font-medium italic mt-1">Bienvenid@, {user.nombre}. Gestioná tus fórmulas y pedidos.</p>
          </div>
          {user.role === "ADMIN" && (
            <Link href="/admin"><Button className="bg-[#3A4031] hover:bg-[#4A5D45] text-[#F5F5F0] rounded-full shadow-lg"><Settings className="h-4 w-4 mr-2" />Panel Administrativo</Button></Link>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-8 min-w-0">
          <div className="space-y-6">
            <Card className="border-none shadow-md rounded-2xl overflow-hidden">
              <CardHeader className="bg-white border-b border-[#F5F5F0]">
                <CardTitle className="flex items-center gap-2 text-[#4A5D45] text-lg"><div className="p-2 bg-[#F5F5F0] rounded-lg"><User className="h-5 w-5" /></div>Perfil de Usuario</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5 pt-6 text-left">
                {/* ✅ BADGE PROFESIONAL LLAMATIVO */}
                {user.tags === 'PROFESIONAL' && (
                  <div className="mb-6 p-4 bg-[#3A4031] rounded-2xl border border-[#A3B18A]/20 shadow-inner flex items-center gap-4">
                    <div className="bg-[#4A5D45] p-2 rounded-full shadow-sm">
                      <Star className="h-4 w-4 text-amber-300 fill-amber-300" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[9px] font-black text-[#A3B18A] uppercase tracking-[0.2em] leading-none mb-1">
                        Cuenta Profesional
                      </span>
                      <span className="text-xs font-bold text-white uppercase tracking-tight">
                        Beneficios Di Rosa Activos
                      </span>
                    </div>
                  </div>
                )}
                <div><p className="text-[10px] uppercase tracking-widest text-[#A3B18A] font-bold">Nombre</p><p className="font-semibold text-[#3A4031]">{user.nombre} {user.apellido}</p></div>
                <div><p className="text-[10px] uppercase tracking-widest text-[#A3B18A] font-bold">Email</p><p className="font-semibold text-[#3A4031] break-all">{user.email}</p></div>
                <div><p className="text-[10px] uppercase tracking-widest text-[#A3B18A] font-bold">Teléfono</p><p className="font-semibold text-[#3A4031]">{user.telefono || "No registrado"}</p></div>
                {profileSaved && <p role="status" className="rounded-lg p-2 bg-green-50 text-green-800 text-sm">Datos guardados correctamente.</p>}
                <Separator className="bg-[#F5F5F0]" />
                <div className="space-y-2">
                  <Button variant="ghost" className="w-full text-[#4A5D45] text-xs font-bold uppercase" onClick={openProfile}><Pencil className="h-3 w-3 mr-2" />Editar mis datos</Button>
                  <Button variant="ghost" className="w-full text-red-400 text-xs" onClick={handleLogout}><LogOut className="h-4 w-4 mr-2" />Cerrar Sesión</Button>
                </div>
              </CardContent>
            </Card>
            <div className="bg-[#4A5D45] p-6 rounded-2xl text-[#F5F5F0] shadow-xl relative overflow-hidden">
              <FlaskConical className="absolute -right-4 -bottom-4 h-24 w-24 opacity-10 rotate-12" />
              <h3 className="font-bold mb-2 text-sm uppercase tracking-widest">Asesoramiento Directo</h3>
              <p className="text-[11px] opacity-80 mb-6">¿Tenés dudas sobre cómo aplicar tu fórmula o sobre el estado de un envío?</p>
              <a href="https://wa.me/541137024467" target="_blank" className="inline-flex items-center justify-center w-full bg-[#F5F5F0] text-[#4A5D45] py-3 rounded-xl font-bold text-xs uppercase tracking-widest">
                <Phone className="h-4 w-4 mr-2" />WhatsApp Laboratorio
              </a>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-6 min-w-0">
            <Card className="border-none shadow-md rounded-2xl">
              <CardHeader className="bg-white border-b border-[#F5F5F0]">
                <CardTitle className="flex items-center gap-2 text-[#4A5D45] text-lg"><Package className="h-5 w-5" />Historial de Pedidos</CardTitle>
              </CardHeader>
              <CardContent className="p-3 sm:p-6">
                {pedidosLoading ? (
                  <div className="space-y-4">{[...Array(3)].map((_, i) => <div key={i} className="h-24 bg-[#F5F5F0] animate-pulse rounded-xl" />)}</div>
                ) : pedidos.length === 0 ? (
                  <div className="text-center py-12 text-[#3A4031]">No tenés pedidos aún.</div>
                ) : (
                  <div className="space-y-4">
                    {pedidos.map((pedido) => (
                      <div key={pedido.id} className="p-3 sm:p-5 border border-[#E9E9E0] rounded-2xl hover:border-[#A3B18A] transition-all">
                        <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 text-left">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-[#3A4031]">#{pedido.numero}</span>
                              {getEstadoBadge(pedido.estado)}
                            </div>
                            <p className="text-xs text-[#5B6350]">{formatDate(pedido.fechaCreacion)}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="text-left mr-1">
                              <p className="text-[10px] text-[#A3B18A] font-bold uppercase">Total</p>
                              <p className="font-bold text-[#4A5D45]">{formatPrice(pedido.total)}</p>
                            </div>

                            {/* ✅ BOTÓN DE REHACER ACTIVADO */}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleRehacerPedido(pedido)}
                              disabled={isRedoing === pedido.id}
                              className="border-[#A3B18A] text-[#4A5D45] rounded-full text-[10px] font-bold uppercase"
                            >
                              {isRedoing === pedido.id ? (
                                <Loader2 className="h-3 w-3 animate-spin mr-2" />
                              ) : (
                                <RefreshCw className="h-3 w-3 mr-2" />
                              )}
                              Rehacer
                            </Button>

                            <Link href={pedido.publicToken ? `/pedido/${pedido.publicToken}` : `/mi-cuenta`}>
                              <Button variant="outline" size="sm" className="border-[#D6D6C2] text-[#4A5D45] rounded-full text-[10px] font-bold uppercase">
                                <Eye className="h-3 w-3 mr-2" />Detalles
                              </Button>
                            </Link>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <Dialog open={isEditModalOpen} onOpenChange={open=>{if(!isSaving)setIsEditModalOpen(open)}}>
          <DialogContent className="z-[120] max-w-[calc(100%-1rem)] sm:max-w-md max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-2xl p-4 sm:p-6 text-left">
            <DialogTitle className="pr-8 text-xl text-[#3A4031]">Editar mis datos</DialogTitle>
            <DialogDescription>Podés modificar tus datos sin cambiar la contraseña.</DialogDescription>
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(['nombre','apellido'] as const).map(field=><label key={field} className="space-y-1 block text-sm font-semibold capitalize">{field}<Input value={editForm[field]} onChange={e=>setEditForm(p=>({...p,[field]:e.target.value}))} required autoComplete={field==='nombre'?'given-name':'family-name'}/></label>)}
              </div>
              <label className="space-y-1 block text-sm font-semibold">Email<Input type="email" value={editForm.email} onChange={e=>setEditForm(p=>({...p,email:e.target.value}))} autoComplete="email" required/></label>
              <label className="space-y-1 block text-sm font-semibold">Teléfono<Input type="tel" value={editForm.telefono} onChange={e=>setEditForm(p=>({...p,telefono:e.target.value}))} autoComplete="tel"/></label>
              <details className="p-3 bg-[#F9F9F7] border rounded-xl">
                <summary className="text-sm font-semibold text-[#4A5D45] cursor-pointer">Cambiar contraseña (opcional)</summary>
                <div className="space-y-3 mt-3">
                  <label className="block text-sm">Contraseña actual<Input type="password" autoComplete="current-password" value={editForm.currentPassword} onChange={e=>setEditForm(p=>({...p,currentPassword:e.target.value}))}/></label>
                  <label className="block text-sm">Nueva contraseña<Input type="password" autoComplete="new-password" value={editForm.newPassword} onChange={e=>setEditForm(p=>({...p,newPassword:e.target.value}))}/></label>
                </div>
              </details>
              {profileError && <p role="alert" className="text-sm p-3 rounded-lg bg-red-50 text-red-800">{profileError}</p>}
              <div className="flex gap-2 sticky bottom-0 bg-white py-2">
                <Button type="button" variant="outline" disabled={isSaving} className="flex-1" onClick={()=>setIsEditModalOpen(false)}>Cancelar</Button>
                <Button type="submit" disabled={isSaving} className="flex-1 h-11 bg-[#4A5D45] text-white">{isSaving?'Guardando…':'Guardar cambios'}</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}

function LoadingSkeleton() {
  return (
    <div className="min-h-screen bg-[#F5F5F0] py-16 text-left">
      <div className="container mx-auto px-4 max-w-6xl space-y-8 animate-pulse">
        <div className="h-10 bg-[#E9E9E0] rounded w-1/3" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-8 min-w-0">
          <div className="h-64 bg-white rounded-2xl" />
          <div className="lg:col-span-2 h-64 bg-white rounded-2xl" />
        </div>
      </div>
    </div>
  )
}