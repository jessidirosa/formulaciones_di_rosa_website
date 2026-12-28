import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { enteroPositivo, registrarActividad } from "@/lib/produccion";

// ✅ NUEVO: Método GET para que el usuario pueda ver sus productos y rehacer el pedido
export async function GET(
    req: Request,
    { params }: { params: any } // Usamos any para evitar conflictos de tipos con Promise
) {
    const session = await getServerSession(authOptions);
    if (!session) return new NextResponse("No autorizado", { status: 401 });

    try {
        // Resolvemos el ID de los parámetros
        const resolvedParams = await params;
        const idStr = resolvedParams.id;
        const pedidoId = parseInt(idStr);

        if (isNaN(pedidoId)) {
            return NextResponse.json({ error: "ID inválido" }, { status: 400 });
        }

        const pedido = await prisma.pedido.findUnique({
            where: { id: pedidoId },
            include: {
                items: true, // Según tu schema.prisma
            }
        });

        if (!pedido) {
            return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
        }

        // Seguridad básica
        const user = session.user as any;
        if (pedido.userId !== user.id && user.role !== "ADMIN") {
            return new NextResponse("No autorizado", { status: 401 });
        }

        return NextResponse.json(pedido);
    } catch (error) {
        console.error("Error en GET pedido:", error);
        return NextResponse.json({ error: "Error interno" }, { status: 500 });
    }
}

export async function PATCH(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any).role !== "ADMIN") {
        return new NextResponse("No autorizado", { status: 401 });
    }

    const resolvedParams = await params;
    const pedidoId = Number(resolvedParams.id);

    const body = await req.json()
    const {
        items,
        subtotal,
        total,
        descuento,
        notasCliente,
        datosContacto,
        fechaEstimadaEnvio,
        carrier
    } = body

    if (
        carrier !== undefined &&
        !["CORREO_ARGENTINO", "ANDREANI"].includes(carrier)
    ) {
        return NextResponse.json(
            { error: "Empresa de logística inválida" },
            { status: 400 }
        )
    }

    try {
        // 0. Buscamos si existe un usuario con el email que pusiste en el formulario
        const usuarioVinculado = await prisma.user.findUnique({
            where: { email: datosContacto.emailCliente },
            select: { id: true }
        });

        const actualizado = await prisma.$transaction(async (tx) => {
            // Serialize editing and checklist changes for the same order.
            const [pedido] = await tx.$queryRaw<{ id: number }[]>`
                SELECT "id" FROM "Pedido" WHERE "id" = ${pedidoId} FOR UPDATE
            `
            if (!pedido) return false
            const anteriores = await tx.pedidoItem.findMany({ where: { pedidoId } })
            const byId = new Map(anteriores.map(i => [i.id, i]))
            const conservar: number[] = []
            const nuevos: { pedidoId: number; productoId: number | null; nombreProducto: string; cantidad: number; subtotal: number; notas: string | null }[] = []
            const cambios: { id: number; subtotal: number }[] = []
            const usados = new Set<number>()
            for (const item of items) {
                // Older open forms did not send IDs. Recover a unique unchanged line only;
                // new rows from the current form explicitly send null.
                const candidatos = item.id === undefined ? anteriores.filter(i =>
                    !usados.has(i.id) && i.productoId === (item.productoId || null) &&
                    i.nombreProducto === item.nombreProducto && i.cantidad === item.cantidad &&
                    (item.notas === undefined || i.notas === item.notas)
                ) : []
                const previo = item.id === undefined
                    ? candidatos.length === 1 ? candidatos[0] : undefined
                    : item.id === null ? undefined : byId.get(item.id)
                if (item.id != null && (!previo || usados.has(item.id))) return false
                if (previo) usados.add(previo.id)
                const data = {
                    pedidoId, productoId: item.productoId || null,
                    nombreProducto: item.nombreProducto, cantidad: item.cantidad,
                    subtotal: item.subtotal, notas: item.notas ?? previo?.notas ?? null,
                }
                if (previo && previo.productoId === data.productoId && previo.nombreProducto === data.nombreProducto &&
                    previo.cantidad === data.cantidad && previo.notas === data.notas) {
                    // Keep preparation when only prices/contact info changed.
                    conservar.push(previo.id)
                    if (previo.subtotal !== data.subtotal) cambios.push({ id: previo.id, subtotal: data.subtotal })
                } else {
                    // A changed composition/quantity becomes a fresh unchecked line.
                    nuevos.push(data)
                }
            }
            const retirados = anteriores.filter(i => !conservar.includes(i.id))
            if (retirados.length) {
                const preparados = await tx.preparacionItem.findMany({
                    where: { pedidoItemId: { in: retirados.map(i => i.id) } },
                    select: { pedidoItemId: true },
                })
                const actor = enteroPositivo((session.user as { id?: string }).id)
                if (actor) for (const prep of preparados) {
                    const item = byId.get(prep.pedidoItemId)!
                    await registrarActividad(tx, pedidoId, actor, "Checklist reiniciado por edición", `${item.nombreProducto} ×${item.cantidad}`)
                }
            }
            if (retirados.length || nuevos.length) {
                const reabierto = await tx.estadoProduccion.deleteMany({ where: { pedidoId, estado: "FINALIZADO" } })
                const actor = enteroPositivo((session.user as { id?: string }).id)
                if (reabierto.count && actor) await registrarActividad(tx, pedidoId, actor, "Producción reabierta", "Se modificaron los productos del pedido.")
            }
            await tx.pedidoItem.deleteMany({ where: { pedidoId, id: { notIn: conservar } } })
            if (nuevos.length) await tx.pedidoItem.createMany({ data: nuevos })
            for (const cambio of cambios) {
                await tx.pedidoItem.update({ where: { id: cambio.id }, data: { subtotal: cambio.subtotal } })
            }
            await tx.pedido.update({
                where: { id: pedidoId },
                data: {
                    total, subtotal, descuento: Number(descuento), notasCliente,
                    fechaEstimadaEnvio: fechaEstimadaEnvio ? new Date(fechaEstimadaEnvio) : null,
                    nombreCliente: datosContacto.nombreCliente,
                    apellidoCliente: datosContacto.apellidoCliente,
                    emailCliente: datosContacto.emailCliente,
                    telefonoCliente: datosContacto.telefonoCliente,
                    direccion: datosContacto.direccion,
                    localidad: datosContacto.localidad,
                    sucursalCorreo: datosContacto.sucursalCorreo,
                    ...(carrier !== undefined ? { carrier } : {}),
                    userId: usuarioVinculado ? usuarioVinculado.id : null,
                },
            })
            return true
        })
        if (!actualizado) return NextResponse.json({ error: "El pedido cambió. Actualizá antes de editar." }, { status: 409 })

        return NextResponse.json({ ok: true });
    } catch (error) {
        console.error("Error al actualizar pedido:", error);
        return NextResponse.json({ error: "Error al actualizar" }, { status: 500 });
    }
}