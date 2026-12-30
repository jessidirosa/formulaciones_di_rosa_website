import Link from "next/link"
import { ArrowLeft, Boxes } from "lucide-react"
import { exigirAdminLaboratorio,laboratorioDisponible } from "@/lib/laboratorio/acceso"

export const dynamic="force-dynamic"
export default async function Layout({children}:{children:React.ReactNode}){
    await exigirAdminLaboratorio()
    // Preview may still use the current live schema; do not apply migrations to it.
    const disponible=await laboratorioDisponible()
    return <main className="max-w-6xl mx-auto px-4 py-6 sm:py-9 text-left space-y-5">
        <Link href="/admin" prefetch={false} className="inline-flex items-center gap-2 text-sm text-[#4A5D45]"><ArrowLeft size={16}/> Administración</Link>
        <h1 className="flex items-center gap-2 text-2xl sm:text-3xl text-[#3A4031] font-bold"><Boxes size={28}/> Gestión del laboratorio</h1>
        {!disponible?<div className="bg-amber-50 rounded-xl border border-amber-200 p-5 space-y-3"><p className="font-semibold">Módulo pendiente de habilitación</p><p className="text-sm">Todavía no se aplicó la migración del laboratorio. No se modificó la base de datos.</p>{process.env.VERCEL_ENV!=="production"&&<Link href="/prueba-inventario" className="underline font-semibold">Probar con datos ficticios</Link>}</div>:children}
    </main>
}
