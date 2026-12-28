import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { authOptions } from "@/lib/auth"
import prisma from "@/lib/prisma"
import { enteroPositivo, filtroPedidosProduccion, nombreEquipo } from "@/lib/produccion"
import { normalizarEtiqueta } from "@/lib/etiquetas-produccion"
import {etiquetasClientesPorPedido} from "@/lib/etiquetas-cliente"
import { generarPDFProduccion, MAX_PEDIDOS_PDF } from "@/lib/pdf-produccion"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export async function GET(req: Request) {
    const session = await getServerSession(authOptions)
    const user = session?.user as {id?:string;role?:string} | undefined
    const actor = enteroPositivo(user?.id)
    const headers = { "Cache-Control": "private, no-store" }
    const error = (error: string, status: number) => NextResponse.json({error}, {status,headers})
    if (!actor || user?.role !== "ADMIN") return error("No autorizado",401)
    const q = new URL(req.url).searchParams
    const pedidoId = enteroPositivo(q.get("pedidoId"))
    if(q.has("pedidoId") && !pedidoId) return error("Pedido inválido",400)
    const etiqueta = normalizarEtiqueta(q.get("etiqueta"))?.clave
    const r = q.get("responsable")
    if ((q.has("etiqueta") && !etiqueta) || (r && r !== "yo" && r !== "sin" && !enteroPositivo(r))) return error("Filtro inválido",400)
    try {
        const { where } = await filtroPedidosProduccion({ imprimir: true, pedidoId, search:q.get("q")??undefined, grupo:q.get("grupo")??undefined, etiqueta, responsable:r==="yo"?actor:r==="sin"?"sin":enteroPositivo(r) })
        const pedidos = await prisma.pedido.findMany({ where, take:MAX_PEDIDOS_PDF+1, orderBy:[{fechaEstimadaEnvio:{sort:"asc",nulls:"last"}},{createdAt:"asc"},{id:"asc"}],
            select:{id:true,userId:true,emailCliente:true,numero:true,nombreCliente:true,apellidoCliente:true,telefonoCliente:true,tipoEntrega:true,metodoEnvio:true,fechaEstimadaEnvio:true,notasCliente:true,
                etiquetasProduccion:{select:{texto:true},orderBy:{clave:"asc"}},
                asignacionProduccion:{select:{responsable:{select:{id:true,nombre:true,apellido:true}}}},
                items:{orderBy:{id:"asc"},select:{nombreProducto:true,cantidad:true,notas:true,preparacion:{select:{pedidoItemId:true}}}},
                notasProduccion:{where:{resueltaEn:null},select:{tipo:true,texto:true},orderBy:{id:"asc"}}
            }})
        if(!pedidos.length) return error("No hay pedidos para imprimir con estos filtros.",404)
        if(pedidos.length>MAX_PEDIDOS_PDF) return error("Hay más de 150 pedidos. Acotá los filtros y volvé a imprimir.",400)
        const fuentes = await Promise.all([readFile(path.join(process.cwd(),"public","fonts","DiRosa-print-regular.ttf")),readFile(path.join(process.cwd(),"public","fonts","DiRosa-print-bold.ttf"))])
        const etiquetasCliente=await etiquetasClientesPorPedido(pedidos)
        const bytes = await generarPDFProduccion(pedidos.map(({asignacionProduccion,notasProduccion,...p})=>({...p,
            etiquetasProduccion:[...p.etiquetasProduccion,...(etiquetasCliente.get(p.id)??[]).map(e=>({texto:"Cliente: "+e.texto}))],
            fechaEstimadaEnvio:p.fechaEstimadaEnvio?.toISOString()??null, responsable:asignacionProduccion?.responsable?nombreEquipo(asignacionProduccion.responsable):null,
            notasInternas:notasProduccion,items:p.items.map(({preparacion,...i})=>({...i,preparado:!!preparacion})),
        })),fuentes)
        return new Response(new Uint8Array(bytes),{headers:{...headers,"Content-Type":"application/pdf","Content-Disposition":'inline; filename="pedidos-produccion.pdf"'}})
    } catch(e) { console.error("Error generando PDF de producción:",e); return error("No se pudo generar el PDF. Intentá nuevamente.",500) }
}
