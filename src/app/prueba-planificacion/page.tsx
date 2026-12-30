import {notFound} from "next/navigation"
import Link from "next/link"
import {demoPlan} from "@/lib/laboratorio/planificacion-demo"
import PlanificacionPanel from "@/components/admin/laboratorio/PlanificacionPanel"
export const dynamic="force-dynamic"
export const metadata={title:"Prueba de planificación · Datos ficticios",robots:{index:false,follow:false}}
export default async function Page({searchParams}:{searchParams:Promise<{espera?:string}>}){
    if(process.env.VERCEL_ENV==="production"||(process.env.VERCEL_ENV!=="preview"&&process.env.LAB_DEMO_ENABLED!=="true"))notFound()
    const incluir=(await searchParams).espera==="1"
    return <main className="max-w-6xl mx-auto px-4 py-6 space-y-4"><div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Entorno de prueba con datos ficticios. <Link href="/prueba-inventario" className="underline">Volver al inventario de prueba</Link></div><PlanificacionPanel plan={demoPlan(incluir)} incluirEspera={incluir} alternarHref={"/prueba-planificacion"+(incluir?"":"?espera=1")} demo/></main>
}
