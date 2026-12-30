import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import {cache} from "react"

export const actorLaboratorio=cache(async()=> {
    const session = await getServerSession(authOptions)
    const user = session?.user as { id?: string; role?: string; name?: string; email?: string } | undefined
    const id = Number(user?.id)
    if(user?.role!=="ADMIN"||!Number.isSafeInteger(id)||id<=0)return null
    // Recheck the current account, not a stale role stored in the signed session.
    const account=await prisma.user.findUnique({where:{id},select:{id:true,role:true,nombre:true,email:true}})
    if(!account||(account.role!=="ADMIN"&&account.email!==process.env.ADMIN_EMAIL))return null
    return {id:account.id,nombre:account.nombre||account.email}
})
export async function exigirAdminLaboratorio() {
    const actor = await actorLaboratorio()
    if (!actor) redirect("/mi-cuenta/login")
    return actor
}
export const laboratorioDisponible=cache(async()=> {
    const rows = await prisma.$queryRaw<{ listo: boolean }[]>`SELECT to_regclass('"LabImportacion"') IS NOT NULL AS listo`
    return rows[0]?.listo === true
})
