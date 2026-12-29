import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"

export async function actorLaboratorio() {
    const session = await getServerSession(authOptions)
    const user = session?.user as { id?: string; role?: string; name?: string; email?: string } | undefined
    const id = Number(user?.id)
    return user?.role === "ADMIN" && Number.isSafeInteger(id) && id > 0 ? { id, nombre: user.name || user.email || "Administrador" } : null
}
export async function exigirAdminLaboratorio() {
    const actor = await actorLaboratorio()
    if (!actor) redirect("/mi-cuenta/login")
    return actor
}
export async function laboratorioDisponible() {
    const rows = await prisma.$queryRaw<{ listo: boolean }[]>`SELECT to_regclass('"LabImportacion"') IS NOT NULL AS listo`
    return rows[0]?.listo === true
}
