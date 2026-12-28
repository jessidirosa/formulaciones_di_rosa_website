// Ejecutar con: node --test tests/catalog-search.test.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
require('ts-node').register({ compilerOptions: { module: 'CommonJS', moduleResolution: 'node' } })
const { buscarProductos } = require('../src/lib/catalog-search.ts')

const categoria = (nombre, slug) => ({ categoria: { nombre, slug } })
const productos = [
  { id: 1, nombre: 'Ácido Hialurónico de gabinete', descripcionCorta: null, categoria: null, categorias: [categoria('Uso profesional', 'uso-profesional')] },
  { id: 2, nombre: 'Crema hidratante', descripcionCorta: 'Con Ácido hialurónico', categoria: null, categorias: [] },
  { id: 3, nombre: 'Sérum Ácido Hialurónico', descripcionCorta: null, categoria: null, categorias: [] },
  { id: 4, nombre: 'Bruma', descripcionCorta: null, categoria: 'Ácido hialurónico', categorias: [] },
  { id: 5, nombre: 'Gel', descripcionCorta: null, categoria: null, categorias: [categoria('Ácido Hialurónico', 'acido-hialuronico')] },
  { id: 6, nombre: 'Pantenol', descripcionCorta: 'Ácido', categoria: 'Hialurónico', categorias: [] },
  { id: 7, nombre: 'Crema nutritiva', descripcionCorta: null, categoria: null, categorias: [] },
]
const ids = resultados => resultados.map(p => p.id)

test('busca sin tildes ni distinción de mayúsculas y prioriza nombre antes de otros campos', () => {
  assert.deepEqual(ids(buscarProductos(productos, 'ACIDO HIALURONICO')), [3, 1, 2, 4, 5])
})

test('profesional mantiene primero coincidencias por nombre de gabinete', () => {
  assert.deepEqual(ids(buscarProductos(productos, 'acido hialuronico', 'PROFESIONAL')), [1, 3, 2, 4, 5])
})

test('no combina palabras de campos distintos ni duplica productos', () => {
  assert.deepEqual(ids(buscarProductos(productos, 'acido hialuronico')), [3, 1, 2, 4, 5])
  assert.equal(buscarProductos(productos, 'hialuronico acido').length, 4)
})

test('búsqueda vacía mantiene el orden original; sin coincidencias retorna vacío', () => {
  assert.deepEqual(ids(buscarProductos(productos, ' ')), ids(productos))
  assert.deepEqual(buscarProductos(productos, 'no-existe'), [])
})

const { filtrarCatalogo } = require('../src/lib/catalog-search.ts')
const fichas = productos.map((p, i) => ({ ...p, precio: [150, 90, 110, 100, 80, 60, 70][i], creadoEn: new Date(2026, 0, i + 1) }))

test('filtro local: categoría profesional limita la búsqueda y no cambia los resultados públicos', () => {
  assert.deepEqual(ids(filtrarCatalogo(fichas, { categoria: 'uso-profesional', busqueda: 'acido hialuronico' })), [1])
  assert.deepEqual(ids(filtrarCatalogo(fichas, { busqueda: 'acido hialuronico' })), [3, 1, 2, 4, 5])
})

test('ordenamientos locales y limpieza del filtro no mutan el catálogo original', () => {
  const busqueda = 'acido hialuronico'
  assert.deepEqual(ids(filtrarCatalogo(fichas, { busqueda, orden: 'precio-asc' })), [5, 2, 4, 3, 1])
  assert.deepEqual(ids(filtrarCatalogo(fichas, { busqueda, orden: 'precio-desc' })), [1, 3, 4, 2, 5])
  assert.deepEqual(ids(filtrarCatalogo(fichas, { busqueda, orden: 'nuevo' })), [5, 4, 3, 2, 1])
  assert.deepEqual(ids(filtrarCatalogo(fichas, { busqueda, orden: 'nombre' })), [1, 4, 2, 5, 3])
  assert.deepEqual(ids(filtrarCatalogo(fichas, {})), ids(fichas))
})

test('orden de precio coincide con el precio visible, incluye presentaciones y disponibilidad',()=>{
  const products=[
    {...fichas[0],precio:1,presentaciones:[{precio:500,stock:2},{precio:100,stock:0}]},
    {...fichas[1],precio:1000,presentaciones:[{precio:150,stock:1}]},
    {...fichas[2],precio:300,presentaciones:[]}
  ]
  assert.deepEqual(ids(filtrarCatalogo(products,{orden:'precio-asc'})),[2,3,1])
  assert.deepEqual(ids(filtrarCatalogo(products,{orden:'precio-desc'})),[1,3,2])
})
const {costoEnvioOnline,correoBonificado}=require('../src/lib/shipping/policy.ts')
test('bonificación solo por correo; moto siempre se cotiza fuera de checkout',()=>{
  assert.equal(costoEnvioOnline('ENVIO_DOMICILIO',199999),10000)
  assert.equal(costoEnvioOnline('SUCURSAL_CORREO',199999),7500)
  assert.equal(costoEnvioOnline('ENVIO_DOMICILIO',200000),0)
  assert.equal(costoEnvioOnline('SUCURSAL_CORREO',200000),0)
  assert.equal(correoBonificado(200000),true)
  assert.equal(costoEnvioOnline('MOTOMENSAJERIA',500000),0)
})
