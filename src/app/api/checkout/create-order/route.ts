import { NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { crearPreferencia } from "@/lib/mercadopago"
import { sendEmail, ADMIN_EMAIL } from "@/lib/email"
import { emailPedidoRecibido, emailNuevoPedidoAdmin } from "@/lib/emailTemplates"
import { calcularFechaEstimada } from "@/lib/capacity"
import crypto from "crypto"
import { costoEnvioOnline, TIPOS_ENTREGA, ES_CORREO, type TipoEntrega } from "@/lib/shipping/policy"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"

// Función para generar un código aleatorio corto
function generarCodigoPedido(length = 6) {
  const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += characters.charAt(Math.floor(Math.random() * characters.length));
  }
  return result;
}

export async function POST(req: Request) {
  try {
    const data = await req.json()

    const tipo = data.tipoEntrega === "SUCURSAL" ? "SUCURSAL_CORREO" : data.tipoEntrega
    const rechazo = (error:string)=>NextResponse.json({ok:false,error},{status:400})
    if(!TIPOS_ENTREGA.includes(tipo))return rechazo("Elegí una modalidad de entrega válida.")
    if(tipo==="MOTOMENSAJERIA" && data.aceptaCostoMoto!==true)return rechazo("Confirmá que el costo de motomensajería se abona por separado.")
    const rawItems=Array.isArray(data.items)?data.items:[]
    if(!rawItems.length || rawItems.some((i:any)=>!Number.isSafeInteger(i.cantidad)||i.cantidad<=0||!Number.isFinite(i.precioUnitario)||i.precioUnitario<0||!Number.isFinite(i.subtotal)||Math.abs(i.subtotal-i.precioUnitario*i.cantidad)>0.01))return rechazo("Revisá los productos del carrito.")
    const subtotal=rawItems.reduce((sum:number,i:any)=>sum+i.subtotal,0)
    if(!Number.isSafeInteger(subtotal)||subtotal!==data.subtotal)return rechazo("El subtotal del carrito cambió. Volvé al carrito y revisá los importes.")
    const costoEnvio=costoEnvioOnline(tipo as TipoEntrega,subtotal)
    if(data.costoEnvio!==costoEnvio)return rechazo("El costo de envío cambió. Volvé a seleccionar la modalidad de entrega.")
    if(!Number.isSafeInteger(data.descuento??0)||(data.descuento??0)<0||data.total!==subtotal+costoEnvio-(data.descuento??0)||data.total<0)return rechazo("Revisá el total de tu compra.")
    if(ES_CORREO(tipo)&&!["CORREO_ARGENTINO","ANDREANI"].includes(data.carrier))return rechazo("Elegí una empresa de correo válida.")
    let userId: number | null = null
    if (data.emailCliente) {
      const user = await prisma.user.findUnique({
        where: { email: data.emailCliente }, select:{id:true},
      })
      if (user) userId = user.id
    }

    const fechaEstimada = await calcularFechaEstimada()
    const rawTipoEntrega = tipo

    let metodoEnvio: string
    let tipoEntregaFinal = rawTipoEntrega

    switch (rawTipoEntrega) {
      case "ENVIO_DOMICILIO": metodoEnvio = "Envío a domicilio"; break
      case "SUCURSAL_CORREO":
      case "SUCURSAL":
        metodoEnvio = "Retiro en sucursal"
        tipoEntregaFinal = "SUCURSAL_CORREO"
        break
      case "RETIRO_LOCAL": metodoEnvio = "Retiro en local"; break
      case "MOTOMENSAJERIA": metodoEnvio = "Motomensajería"; break
      default: metodoEnvio = "Desconocido"
    }

    const metodoPago = (data.metodoPago || "MERCADOPAGO").toUpperCase()
    const isTransfer = metodoPago === "TRANSFERENCIA"
    const estadoPedido = isTransfer ? "pending_payment_transfer" : "pendiente_mercadopago"
    const expiresAt = isTransfer ? new Date(Date.now() + 60 * 60 * 1000) : null

    const finalCarrier = (rawTipoEntrega === 'ENVIO_DOMICILIO' || rawTipoEntrega === 'SUCURSAL_CORREO')
      ? (data.carrier || "CORREO_ARGENTINO")
      : null;

    const itemsCreate = rawItems.map((item: any) => {
      // 🔍 Buscamos la nota en todos los lugares posibles según la estructura del CartContext
      const notaExtraida =
        item.notasPersonalizadas ||
        item.producto?.notasPersonalizadas ||
        item.notas ||
        "";

      return {
        productoId: item.presentacionId ? null : Number(item.productoId) || Number(item.producto?.id) || null,
        nombreProducto: item.nombreProducto || item.producto?.nombre,
        cantidad: Number(item.cantidad),
        subtotal: Number(item.subtotal),
        notas: String(notaExtraida)
      }
    })

    // ✅ LÓGICA DE UNICIDAD: Generamos y verificamos que el código no exista
    let codigoFinal = "";
    let existe = true;
    while (existe) {
      codigoFinal = `P-${generarCodigoPedido()}`;
      const pedidoExistente = await prisma.pedido.findFirst({
        where: { numero: codigoFinal }
      });
      if (!pedidoExistente) existe = false;
    }

    let descuentoCupon = 0
    const codigoCupon = data.cuponCodigo?.trim().toUpperCase()

    if (codigoCupon) {
      const cupon = await prisma.cupon.findUnique({
        where: { codigo: codigoCupon }
      })

      const ahora = new Date()

      if (
        !cupon ||
        !cupon.activo ||
        (cupon.fechaInicio && ahora < cupon.fechaInicio) ||
        (cupon.fechaVencimiento && ahora >= cupon.fechaVencimiento) ||
        (cupon.limiteUsos !== null && cupon.usos >= cupon.limiteUsos) ||
        (cupon.montoMinimo !== null && data.subtotal < cupon.montoMinimo)
      ) {
        return NextResponse.json(
          { ok: false, error: "El cupón ya no está disponible. Volvé a aplicarlo o quitá el código." },
          { status: 400 }
        )
      }

      if (cupon.usosPorCliente === 1 && data.emailCliente) {
        const yaLoUso = await prisma.pedido.findFirst({
          where: {
            emailCliente: data.emailCliente,
            cuponCodigo: codigoCupon,
            estado: { notIn: ['cancelado', 'cancelled', 'expired'] }
          }
        })

        if (yaLoUso) {
          return NextResponse.json(
            { ok: false, error: 'Ya utilizaste este cupón en una compra anterior' },
            { status: 400 }
          )
        }
      }

      descuentoCupon = cupon.tipo === "PORCENTAJE"
        ? Math.round(data.subtotal * cupon.valor / 100)
        : Math.min(cupon.valor, data.subtotal)
    }

    if (Number(data.cuponDescuento || 0) !== descuentoCupon) {
      return NextResponse.json(
        { ok: false, error: "El descuento del cupón cambió. Actualizá el checkout y volvé a intentarlo." },
        { status: 400 }
      )
    }

    const pedido = await prisma.pedido.create({
      data: {
        numero: codigoFinal,
        userId,
        nombreCliente: data.nombreCliente,
        apellidoCliente: data.apellidoCliente,
        emailCliente: data.emailCliente,
        telefonoCliente: data.telefonoCliente,
        dniCliente: data.dniCliente ?? null,
        direccion: data.direccion ?? null,
        ciudad: data.localidad || data.ciudad || null,
        localidad: data.localidad || null,
        provincia: data.provincia || null,
        codigoPostal: data.codigoPostal || null,
        notasCliente: data.notasCliente ?? null,
        fechaEstimadaEnvio: fechaEstimada,
        subtotal,
        costoEnvio,
        descuento: data.descuento ?? 0,
        total: data.total,
        estado: estadoPedido,
        metodoEnvio,
        tipoEntrega: tipoEntregaFinal,
        carrier: finalCarrier,
        sucursalId: data.sucursalId ? String(data.sucursalId) : null,
        sucursalNombre: data.sucursalNombre || null,
        sucursalCorreo: data.sucursalCorreo || null,
        adminSeenAt: null,
        publicToken: crypto.randomUUID(),
        metodoPago,
        expiresAt,
        cuponCodigo: codigoCupon || null,
        cuponDescuento: descuentoCupon,
        items: { create: itemsCreate },
      },
      include: { items: true },
    })

    const session = await getServerSession(authOptions)
    if (userId && Number((session?.user as {id?:string}|undefined)?.id)===userId) {
      await prisma.user.update({
        where: { id: userId },
        data: { telefono: data.telefonoCliente }
      })
    }

    // --- NOTIFICACIONES ---
    try {
      const appUrl = process.env.APP_URL || "http://localhost:3000"
      const linkEstado = `${appUrl}/pedido/${pedido.publicToken}`

      if (isTransfer) {
        if (pedido.emailCliente) {
          await sendEmail(
            pedido.emailCliente,
            "Recibimos tu pedido - Di Rosa Formulaciones",
            emailPedidoRecibido({
              nombre: pedido.nombreCliente || undefined,
              pedidoNumero: pedido.numero,
              subtotal: pedido.subtotal,
              costoEnvio: pedido.costoEnvio,
              tipoEntrega: pedido.tipoEntrega,
              descuento: pedido.descuento,
              metodoPago: "Transferencia Bancaria",
              total: pedido.total,
              linkEstado,
              items: (pedido.items || []).map(it => ({ nombre: it.nombreProducto, cantidad: it.cantidad, subtotal: it.subtotal }))
            })
          )
        }

        await sendEmail(
          ADMIN_EMAIL,
          `📦 Nueva venta por Transferencia #${pedido.numero}`,
          emailNuevoPedidoAdmin({
            pedidoNumero: pedido.numero,
            cliente: `${pedido.nombreCliente} ${pedido.apellidoCliente}`,
            total: pedido.total,
            linkAdmin: `${appUrl}/admin/pedidos`
          })
        )
      }
    } catch (e) {
      console.error("⚠️ Error en notificaciones:", e)
    }


    // Transferencia is independent of Mercado Pago. Do not create a preference or wait for that external service.
    if(isTransfer) return NextResponse.json({ok:true,pedidoId:pedido.publicToken})

    // --- MERCADO PAGO ---

    // 1. Mapeamos los productos del carrito
    const mpItems = (data.items || []).map((item: any) => ({
      title: item.nombreProducto,
      quantity: Number(item.cantidad),
      unit_price: Number(item.precioUnitario),
      currency_id: "ARS",
    }))

    // 2. ✅ SOLUCIÓN AL ERROR GRAVE: Si hay costo de envío, lo agregamos como un item más
    if (pedido.costoEnvio && pedido.costoEnvio > 0) {
      mpItems.push({
        title: `Envío: ${pedido.metodoEnvio}`,
        quantity: 1,
        unit_price: Number(pedido.costoEnvio),
        currency_id: "ARS",
      });
    }

    // 3. ✅ MANEJO DE DESCUENTOS: Si hay descuento, lo restamos como un item con precio negativo
    if (pedido.descuento && pedido.descuento > 0) {
      mpItems.push({
        title: "Descuento Aplicado",
        quantity: 1,
        unit_price: Number(-pedido.descuento), // Precio negativo para restar
        currency_id: "ARS",
      });
    }

    const preferencia = await crearPreferencia({
      items: mpItems,
      payer: {
        name: data.nombreCliente,
        surname: data.apellidoCliente,
        email: data.emailCliente,
      },
      external_reference: pedido.numero,
      metadata: {
        pedidoId: pedido.id,
        emailCliente: data.emailCliente
      }
    })

    await prisma.pedido.update({
      where: { id: pedido.id },
      data: { mercadopagoUrl: preferencia.init_point }
    })

    return NextResponse.json({
      ok: true,
      pedidoId: pedido.publicToken, // Antes decía pedido.id
      initPoint: preferencia.init_point,
    })

  } catch (error: any) {
    console.error("❌ Error en create-order:", error)
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 })
  }
}