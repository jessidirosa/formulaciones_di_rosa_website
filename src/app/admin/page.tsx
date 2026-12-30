import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import { authOptions } from "@/lib/auth"
import Link from "next/link"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
    Package,
    ShoppingBag,
    Percent,
    Tag,
    BarChart3,
    FileSpreadsheet,
    FilePieChart,
    Users, Factory, Boxes
} from "lucide-react"

export default async function AdminDashboardPage() {
    const session = await getServerSession(authOptions)
    const user = session?.user as any

    if (!session || user?.role !== "ADMIN") {
        redirect("/mi-cuenta/login")
    }

    return (
        <div className="container mx-auto px-4 py-10 space-y-8">
            <div className="flex items-baseline justify-between">
                <div>
                    <h1 className="text-2xl font-semibold text-[#3A4031]">Panel de administración</h1>
                    <p className="text-sm text-gray-600">
                        Gestioná pedidos, productos y cupones de Formulaciones Di Rosa.
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Pedidos */}
                <Card className="border-green-200">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-green-700">
                            <Package className="h-5 w-5" />
                            Pedidos
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <p className="text-sm text-gray-600">
                            Revisá, actualizá estados y gestioná las ventas del día.
                        </p>
                        <Link href="/admin/pedidos">
                            <Button className="w-full bg-green-600 hover:bg-green-700 text-white font-bold uppercase text-[10px] tracking-widest rounded-xl h-11">
                                Ir a pedidos
                            </Button>
                        </Link>
                    </CardContent>
                </Card>

                {/* Producción */}
                <Card className="border-green-200">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-green-700"><Factory className="h-5 w-5" /> Producción</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <p className="text-sm text-gray-600">Checklist de pedidos y cantidades pendientes de elaborar por producto.</p>
                        <Link href="/admin/produccion" prefetch={false}>
                            <Button className="w-full bg-[#4A5D45] hover:bg-[#3A4031] text-white font-bold uppercase text-[10px] tracking-widest rounded-xl h-11">Ir a producción</Button>
                        </Link>
                    </CardContent>
                </Card>

                {/* Gestión del laboratorio */}
                <Card className="border-green-200">
                    <CardHeader><CardTitle className="flex items-center gap-2 text-green-700"><Boxes className="h-5 w-5"/> Laboratorio</CardTitle></CardHeader>
                    <CardContent className="space-y-3">
                        <p className="text-sm text-gray-600">Insumos, compras, proveedores y fichas de costo internas.</p>
                        <Link href="/admin/laboratorio" prefetch={false}><Button className="w-full bg-[#4A5D45] hover:bg-[#3A4031] rounded-xl h-11">Gestionar laboratorio</Button></Link>
                    </CardContent>
                </Card>

                {/* Productos */}
                <Card className="border-emerald-200">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-emerald-700">
                            <ShoppingBag className="h-5 w-5" />
                            Productos
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <p className="text-sm text-gray-600">
                            Administrá el catálogo, precios y stock de tus fórmulas.
                        </p>
                        <Link href="/admin/productos">
                            <Button className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold uppercase text-[10px] tracking-widest rounded-xl h-11">
                                Ir a productos
                            </Button>
                        </Link>
                    </CardContent>
                </Card>

                {/* Cupones */}
                <Card className="border-blue-200">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-blue-700">
                            <Percent className="h-5 w-5" />
                            Cupones
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <p className="text-sm text-gray-600">
                            Gestioná códigos de descuento y promociones activas.
                        </p>
                        <Link href="/admin/cupones">
                            <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold uppercase text-[10px] tracking-widest rounded-xl h-11">
                                Gestionar Cupones
                            </Button>
                        </Link>
                    </CardContent>
                </Card>

                {/* Categorías */}
                <Card className="border-purple-200">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-purple-700">
                            <Tag className="h-5 w-5" />
                            Categorías
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <p className="text-sm text-gray-600">
                            Organizá tus productos por familias y especialidades.
                        </p>
                        <Link href="/admin/categorias">
                            <Button className="w-full border-purple-200 text-purple-700 hover:bg-purple-50 font-bold uppercase text-[10px] tracking-widest rounded-xl h-11" variant="outline">
                                Gestionar categorías
                            </Button>
                        </Link>
                    </CardContent>
                </Card>

                {/* Usuarios / Clientes - NUEVO */}
                <Card className="border-indigo-200">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-indigo-700">
                            <Users className="h-5 w-5" />
                            Usuarios
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <p className="text-sm text-gray-600">
                            Gestioná tu base de clientes, asigná etiquetas de profesional y revisá historial.
                        </p>
                        <Link href="/admin/usuarios">
                            <Button className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold uppercase text-[10px] tracking-widest rounded-xl h-11">
                                Ir a usuarios
                            </Button>
                        </Link>
                    </CardContent>
                </Card>

                {/* Reportes de ventas - ACTUALIZADO */}
                <Card className="border-amber-200 lg:col-span-2">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-amber-700">
                            <BarChart3 className="h-5 w-5" />
                            Centro de Reportes y Exportación
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <p className="text-sm text-gray-600">
                            Accedé a la descarga de informes detallados en CSV. Podrás filtrar por mes, año y estado de los pedidos.
                        </p>
                        <Link href="/admin/reportes/ventas-productos">
                            <Button className="w-full border-amber-200 text-amber-700 hover:bg-amber-50 font-bold uppercase text-[10px] tracking-widest rounded-xl h-11" variant="outline">
                                Configurar y Generar Reportes
                            </Button>
                        </Link>
                    </CardContent>
                </Card>
            </div>
        </div>
    )
}