import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { sendEmail } from "@/lib/email"
import { emailPedidoEnviado } from "@/lib/emailTemplates"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"

export async function PATCH(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const session = await getServerSession(authOptions)

    if (!session || (session.user as any)?.role !== "ADMIN") {
        return NextResponse.json(
            { ok: false, error: "No autorizado" },
            { status: 401 }
        )
    }

    const { id } = await params
    const body = await req.json()

    const carrier = body.carrier
    const trackingNumber = typeof body.trackingNumber === "string"
        ? body.trackingNumber.trim().toUpperCase()
        : ""

    if (!["ANDREANI", "CORREO_ARGENTINO"].includes(carrier)) {
        return NextResponse.json(
            { ok: false, error: "Empresa de logística inválida" },
            { status: 400 }
        )
    }

    if (!trackingNumber) {
        return NextResponse.json(
            { ok: false, error: "Ingresá un número de seguimiento" },
            { status: 400 }
        )
    }

    // 1. Definimos la URL de seguimiento según el correo
    let trackingUrl = ""
    if (carrier === "ANDREANI") {
        trackingUrl = `https://www.andreani.com/envio/${trackingNumber}`
    } else if (carrier === "CORREO_ARGENTINO") {
        trackingUrl = `https://www.correoargentino.com.ar/formularios/e-commerce/seguimiento?nro=${trackingNumber}`
    }

    try {
        const pedido = await prisma.pedido.update({
            where: { id: Number(id) },
            data: {
                estado: "enviado",
                carrier,
                trackingNumber,
                trackingUrl,
                shippedAt: new Date(),
            }
        })

        let emailEnviado = false

        if (pedido.emailCliente) {
            try {
                await sendEmail(
                    pedido.emailCliente,
                    "🚚 ¡Tu pedido está en camino!",
                    emailPedidoEnviado({
                        nombre: pedido.nombreCliente || "",
                        pedidoNumero: pedido.numero,
                        trackingNumber,
                        trackingUrl,
                        carrier
                    })
                )

                emailEnviado = true
            } catch (error) {
                console.error("Error enviando email de despacho:", error)
            }
        }

        return NextResponse.json({
            ok: true,
            emailEnviado
        })
    } catch (error) {
        return NextResponse.json({ ok: false }, { status: 500 })
    }
}