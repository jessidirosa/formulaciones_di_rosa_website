// Ejecutar con: node --test tests/email-receipt.test.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
if (!process.features.typescript) {
  require('ts-node').register({ compilerOptions: { module: 'CommonJS', moduleResolution: 'node' } })
}
const { emailPedidoRecibido } = require('../src/lib/emailTemplates.ts')
const { costoEnvioOnline } = require('../src/lib/shipping/policy.ts')

const formatARS = n => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n)
const recibo = (tipoEntrega, subtotal, descuento = 0, costo = costoEnvioOnline(tipoEntrega, subtotal)) => {
  const total = subtotal + costo - descuento
  const html = emailPedidoRecibido({
    nombre: 'Cliente de prueba', pedidoNumero: 'P-TEST', subtotal,
    costoEnvio: costo, tipoEntrega, descuento, metodoPago: 'Transferencia Bancaria',
    total, linkEstado: 'https://example.test/pedido/test',
    items: [{ nombre: 'Producto ficticio', cantidad: 1, subtotal }]
  })
  // Validar la fila del importe final, no solo que aparezca en algún lugar del mail.
  const finalRow = html.match(/<tr>\s*<td[^>]*>(?:Total a transferir ahora|Total)<\/td>\s*<td[^>]*>([^<]+)<\/td>/)
  assert.equal(finalRow?.[1], formatARS(total))
  return html
}

test('moto: costo separado tanto por debajo como por encima del mínimo de correo', () => {
  for (const subtotal of [50000, 200000, 210000]) {
    const html = recibo('MOTOMENSAJERIA', subtotal, 1000)
    assert.match(html, /Motomensajería/)
    assert.match(html, /Se cotiza y se abona por separado/)
    assert.match(html, /Total a transferir ahora/)
    assert.doesNotMatch(html, />Envío<\/td>/)
    assert.match(html, /Pendiente de pago/)
    assert.match(html, /VER ESTADO EN LA WEB/)
  }
})

test('correo a domicilio y sucursal: costo habitual por debajo del mínimo, cero al alcanzarlo', () => {
  for (const [tipo, tarifa] of [['ENVIO_DOMICILIO', 10000], ['SUCURSAL_CORREO', 7500]]) {
    for (const subtotal of [199999, 200000]) {
      const html = recibo(tipo, subtotal)
      const costo = subtotal < 200000 ? tarifa : 0
      assert.match(html, />Envío<\/td>/)
      assert.ok(html.includes('>' + formatARS(costo) + '</td>'))
      assert.doesNotMatch(html, /Se cotiza y se abona por separado|Total a transferir ahora/)
    }
  }
})

test('retiro local conserva el costo cero sin advertencia de moto', () => {
  const html = recibo('RETIRO_LOCAL', 50000)
  assert.match(html, />Envío<\/td>/)
  assert.ok(html.includes('>' + formatARS(0) + '</td>'))
  assert.doesNotMatch(html, /Se cotiza y se abona por separado/)
})

test('pedidos manuales o sin modalidad informada mantienen el formato habitual', () => {
  for (const [tipo, costo] of [[undefined, 0], [null, 0], ['MOTOMENSAJERIA', 3500]]) {
    const html = recibo(tipo, 50000, 0, costo)
    assert.match(html, />Envío<\/td>/)
    assert.ok(html.includes('>' + formatARS(costo) + '</td>'))
    assert.doesNotMatch(html, /Se cotiza y se abona por separado|Total a transferir ahora/)
  }
})
