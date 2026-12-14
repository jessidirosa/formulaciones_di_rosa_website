import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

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

        await prisma.$transaction([
            // 1. Borramos los items actuales
            prisma.pedidoItem.deleteMany({ where: { pedidoId } }),

            // 2. Creamos los nuevos items (incluyendo personalizados)
            prisma.pedidoItem.createMany({
                data: items.map((item: any) => ({
                    pedidoId: pedidoId,
                    productoId: item.productoId || null,
                    nombreProducto: item.nombreProducto,
                    cantidad: item.cantidad,
                    subtotal: item.subtotal,
                })),
            }),

            // 3. Actualizamos el pedido con TODA la información nueva
            prisma.pedido.update({
                where: { id: pedidoId },
                data: {
                    total: total,
                    subtotal: subtotal,
                    descuento: Number(descuento),
                    notasCliente: notasCliente,
                    fechaEstimadaEnvio: fechaEstimadaEnvio ? new Date(fechaEstimadaEnvio) : null,
                    nombreCliente: datosContacto.nombreCliente,
                    apellidoCliente: datosContacto.apellidoCliente,
                    emailCliente: datosContacto.emailCliente,
                    telefonoCliente: datosContacto.telefonoCliente,
                    direccion: datosContacto.direccion,
                    localidad: datosContacto.localidad,
                    sucursalCorreo: datosContacto.sucursalCorreo,
                    ...(carrier !== undefined ? { carrier } : {}),
                    // Si encontramos al usuario, asociamos el pedido a su cuenta.
                    // Si no existe el usuario, el pedido queda como invitado (null).
                    userId: usuarioVinculado ? usuarioVinculado.id : null

                }
            })
        ]);

        return NextResponse.json({ ok: true });
    } catch (error) {
        console.error("Error al actualizar pedido:", error);
        return NextResponse.json({ error: "Error al actualizar" }, { status: 500 });
    }
}