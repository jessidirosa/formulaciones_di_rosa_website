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
