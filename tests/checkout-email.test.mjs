// Node 22.15+; ejecutar con: node --test tests/checkout-email.test.mjs
// Importa la ruta real con dependencias externas reemplazadas; no hay SMTP, DB ni Mercado Pago reales.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

let created, mails, preferences
const state = {
  prisma: {
    user: { findUnique: async () => null, update: async () => { throw Error('Unexpected user update') } },
    pedido: {
      findFirst: async () => null,
      create: async ({ data }) => {
        created = { ...data, id: 1, items: data.items.create }
        return created
      },
      update: async ({ data }) => Object.assign(created, data)
    }
  },
  sendEmail: async (to, subject, html) => mails.push({ to, subject, html }),
  crearPreferencia: async data => {
    preferences.push(data)
    return { init_point: 'https://example.test/checkout' }
  },
  getServerSession: async () => null,
  calcularFechaEstimada: async () => new Date('2027-01-10')
}
globalThis.__dirosaReceiptTest = state
const mock = 'dirosa-receipt-test:'
const modules = {
  'next/server': 'export const NextResponse = { json: (value, options) => Response.json(value, options) }',
  '@/lib/prisma': 'export default globalThis.__dirosaReceiptTest.prisma',
  '@/lib/mercadopago': 'export const crearPreferencia = globalThis.__dirosaReceiptTest.crearPreferencia',
  '@/lib/email': 'export const sendEmail = globalThis.__dirosaReceiptTest.sendEmail; export const ADMIN_EMAIL = "admin@example.test"',
  '@/lib/capacity': 'export const calcularFechaEstimada = globalThis.__dirosaReceiptTest.calcularFechaEstimada',
  'next-auth': 'export const getServerSession = globalThis.__dirosaReceiptTest.getServerSession',
  '@/lib/auth': 'export const authOptions = {}'
}
const aliases = {
  '@/lib/emailTemplates': new URL('../src/lib/emailTemplates.ts', import.meta.url).href,
  '@/lib/shipping/policy': new URL('../src/lib/shipping/policy.ts', import.meta.url).href
}
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (Object.hasOwn(modules, specifier)) return { url: mock + specifier, shortCircuit: true }
    if (Object.hasOwn(aliases, specifier)) return { url: aliases[specifier], shortCircuit: true }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url.startsWith(mock)) return { format: 'module', source: modules[url.slice(mock.length)], shortCircuit: true }
    return nextLoad(url, context)
  }
})
const { POST } = await import('../src/app/api/checkout/create-order/route.ts')
hooks.deregister()
const formatARS = n => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n)
const order = (tipoEntrega, subtotal, costoEnvio, metodoPago = 'TRANSFERENCIA') => ({
  nombreCliente: 'Cliente', apellidoCliente: 'Prueba', emailCliente: 'cliente@example.test',
  tipoEntrega, metodoPago, subtotal, costoEnvio, descuento: 1000,
  total: subtotal + costoEnvio - 1000, carrier: 'ANDREANI',
  aceptaCostoMoto: true, items: [{ productoId: 1, nombreProducto: 'Producto ficticio',
   cantidad: 1, precioUnitario: subtotal, subtotal }]
})
async function submit(body) {
  created = null; mails = []; preferences = []
  const response = await POST(new Request('https://example.test/api/checkout/create-order', {
    method: 'POST', body: JSON.stringify(body)
  }))
  assert.equal(response.status, 200)
  assert.equal((await response.json()).ok, true)
  assert.equal(created.total, body.total)
  assert.equal(created.costoEnvio, body.costoEnvio)
  assert.equal(created.tipoEntrega, body.tipoEntrega)
}
test('checkout transferencia + moto: pasa modalidad persistida y el mail conserva el importe', async () => {
  for (const subtotal of [50000, 210000]) {
    const data = order('MOTOMENSAJERIA', subtotal, 0)
    await submit(data)
    assert.equal(mails.length, 2)
    assert.equal(preferences.length, 0)
    assert.equal(mails[0].to, 'cliente@example.test')
    assert.match(mails[0].html, /Motomensajería/)
    assert.match(mails[0].html, /Total a transferir ahora/)
    assert.ok(mails[0].html.includes('>' + formatARS(data.total) + '</td>'))
    assert.doesNotMatch(mails[0].html, />Envío<\/td>/)
  }
})
test('checkout transferencia + correo o retiro: recibo sin aviso de moto ni cambios en importes', async () => {
  for (const [tipo, subtotal, costo] of [
    ['ENVIO_DOMICILIO', 199999, 10000], ['SUCURSAL_CORREO', 199999, 7500],
    ['ENVIO_DOMICILIO', 200000, 0], ['SUCURSAL_CORREO', 200000, 0], ['RETIRO_LOCAL', 50000, 0]
  ]) {
    const data = order(tipo, subtotal, costo)
    await submit(data)
    assert.equal(mails.length, 2)
    assert.equal(preferences.length, 0)
    assert.match(mails[0].html, />Envío<\/td>/)
    assert.doesNotMatch(mails[0].html, /Se cotiza y se abona por separado|Total a transferir ahora/)
    assert.ok(mails[0].html.includes('>' + formatARS(data.total) + '</td>'))
  }
})
test('checkout Mercado Pago: monto y preferencia no cambian, ni se envía recibo de transferencia', async () => {
  await submit(order('MOTOMENSAJERIA', 50000, 0, 'MERCADOPAGO'))
  assert.equal(mails.length, 0)
  assert.equal(preferences.length, 1)
  assert.equal(preferences[0].items.reduce((sum, i) => sum + i.quantity * i.unit_price, 0), 49000)
  assert.equal(created.mercadopagoUrl, 'https://example.test/checkout')
})
