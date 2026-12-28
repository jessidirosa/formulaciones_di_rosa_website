import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
export async function GET(_:Request,{params}:{params:Promise<{slug:string}>}){
    const {slug}=await params
    const producto=await prisma.producto.findFirst({where:{slug,activo:true},select:{descripcionLarga:true}})
    return producto ? NextResponse.json(producto,{headers:{'Cache-Control':'public, max-age=60'}}) : NextResponse.json({error:'Producto no disponible'},{status:404})
}
