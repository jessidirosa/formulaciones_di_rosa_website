import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import prisma from "@/lib/prisma"
import bcrypt from "bcryptjs"
import { z } from "zod"
import { Prisma } from "@prisma/client"

const perfilSelect = { id:true,nombre:true,apellido:true,email:true,telefono:true,role:true,tags:true,dni:true,direccion:true,localidad:true,provincia:true,codigoPostal:true } satisfies Prisma.UserSelect
const opcional = z.string().trim().max(250).nullable().optional()
const schema = z.object({
    nombre:z.string().trim().min(1).max(100).optional(),
    apellido:z.string().trim().min(1).max(100).optional(),
    email:z.string().trim().email().max(250).optional(),
    telefono:opcional,dni:opcional,direccion:opcional,localidad:opcional,provincia:opcional,codigoPostal:opcional,
    currentPassword:z.string().max(256).optional(),newPassword:z.string().max(72).optional(),
})
const json = (data:object,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}})
export async function GET() {
    const session=await getServerSession(authOptions)
    const id=Number((session?.user as {id?:string}|undefined)?.id)
    if(!Number.isSafeInteger(id)||id<=0) return json({error:"No autorizado"},401)
    try{
        const user=await prisma.user.findUnique({where:{id},select:perfilSelect})
        return user?json({user:{...user,role:(session?.user as {role?:string}|undefined)?.role==="ADMIN"?"ADMIN":user.role}}):json({error:"Usuario no encontrado"},404)
    }catch{return json({error:"Error al obtener perfil"},500)}
}
export async function PATCH(req:NextRequest){
    const session=await getServerSession(authOptions)
    const id=Number((session?.user as {id?:string}|undefined)?.id)
    if(!Number.isSafeInteger(id)||id<=0) return json({error:"No autorizado"},401)
    const parsed=schema.safeParse(await req.json().catch(()=>null))
    if(!parsed.success) return json({error:"Revisá los datos ingresados. El nombre, apellido y correo deben ser válidos."},400)
    const {currentPassword,newPassword,...campos}=parsed.data
    try {
        const user=await prisma.user.findUnique({where:{id},select:{id:true,email:true,passwordHash:true}})
        if(!user)return json({error:"Usuario no encontrado"},404)
        const data:Prisma.UserUpdateInput={}
        if(campos.email!==undefined)data.email=campos.email
        for(const key of ['nombre','apellido','telefono','dni','direccion','localidad','provincia','codigoPostal'] as const){
            const value=campos[key]
            if(value!==undefined)data[key]=value || null
        }
        if(currentPassword || newPassword){
            if(!currentPassword?.trim()||!newPassword?.trim())return json({error:"Para cambiar la contraseña, completá ambos campos."},400)
            if(newPassword.length<6)return json({error:"La nueva contraseña debe tener al menos 6 caracteres."},400)
            if(!await bcrypt.compare(currentPassword,user.passwordHash))return json({error:"La contraseña actual es incorrecta."},400)
            data.passwordHash=await bcrypt.hash(newPassword,12)
        }
        const updated=await prisma.user.update({where:{id:user.id},data,select:perfilSelect})
        return json({ok:true,user:updated,message:"Perfil actualizado correctamente"})
    }catch(error){
        if(error instanceof Prisma.PrismaClientKnownRequestError && error.code==="P2002")return json({error:"El correo electrónico ya está en uso."},400)
        console.error("Error actualizando perfil",error)
        return json({error:"No se pudo guardar el perfil. Intentá nuevamente."},500)
    }
}
