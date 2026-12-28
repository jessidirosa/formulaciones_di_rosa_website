import prisma from "@/lib/prisma"
import type { Prisma } from "@prisma/client"
import type { EtiquetaProduccion } from "./etiquetas-produccion"

type IdentidadPedido = {id:number;userId:number|null;emailCliente:string|null}
// Use a linked account first. Otherwise resolve an exact email, never a name or phone.
export async function etiquetasClientesPorPedido(pedidos:IdentidadPedido[]) {
    const ids = [...new Set(pedidos.flatMap(p=>p.userId===null?[]:[p.userId]))]
    const emails = [...new Set(pedidos.flatMap(p=>p.userId===null&&p.emailCliente?[p.emailCliente]:[]))]
    const resultado = new Map<number,EtiquetaProduccion[]>()
    if(!ids.length&&!emails.length)return resultado
    const users=await prisma.user.findMany({where:{OR:[{id:{in:ids}},{email:{in:emails}}],etiquetasCliente:{some:{}}},select:{id:true,email:true,etiquetasCliente:{select:{etiqueta:{select:{clave:true,texto:true}}},orderBy:{clave:"asc"}}}})
    const porId=new Map(users.map(u=>[u.id,u.etiquetasCliente.map(e=>e.etiqueta)]))
    const porEmail=new Map(users.map(u=>[u.email,u.etiquetasCliente.map(e=>e.etiqueta)]))
    for(const p of pedidos){
        const etiquetas=p.userId!==null?porId.get(p.userId):p.emailCliente?porEmail.get(p.emailCliente):undefined
        if(etiquetas?.length)resultado.set(p.id,etiquetas)
    }
    return resultado
}
export async function filtroEtiquetaPedido(clave:string):Promise<Prisma.PedidoWhereInput>{
    const emails=await prisma.clienteEtiqueta.findMany({where:{clave},select:{user:{select:{email:true}}}})
    return {OR:[{etiquetasProduccion:{some:{clave}}},{user:{is:{etiquetasCliente:{some:{clave}}}}},{userId:null,emailCliente:{in:emails.map(e=>e.user.email)}}]}
}
