import {notFound} from "next/navigation"
import Link from "next/link"
import {demoPedido,demoPlanDisponible} from "@/lib/laboratorio/planificacion-demo"
export const dynamic="force-dynamic"
export const metadata={title:"Pedido de prueba · Datos ficticios",robots:{index:false,follow:false}}
export default async function Page({params}:{params:Promise<{id:string}>}){
    if(!demoPlanDisponible())notFound()
    const id=Number((await params).id),pedido=demoPedido(id)
    if(!pedido)notFound()
    return <main className="max-w-3xl mx-auto px-4 py-6 space-y-4">
        <Link href="/prueba-planificacion" prefetch={false} className="text-[#4A5D45] underline text-sm">Volver a planificación de prueba</Link>
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-amber-900 text-sm">Pedido ficticio, sin datos de clientes reales.</div>
        <article className="bg-white rounded-xl border p-4 space-y-3">
            <h1 className="font-bold text-xl text-[#3A4031]">{pedido.numero}</h1>
            <p>{pedido.cliente}</p>
            <p className="text-sm text-gray-600">{pedido.enEspera?"En espera · no imprimir":"Pendiente de preparación"}</p>
            <ul className="divide-y">{pedido.items.map((i,index)=><li key={index} className="flex gap-2 justify-between py-2 text-sm"><span>{i.nombre}</span><strong>×{i.cantidad}</strong></li>)}</ul>
        </article>
    </main>
}
