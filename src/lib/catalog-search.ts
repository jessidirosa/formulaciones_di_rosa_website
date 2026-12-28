import { precioMostrado } from "./product-purchase"

/** Mantiene la relevancia histórica de la tienda sin recorrer los resultados por cada producto. */
type ProductoBuscable = {
  nombre: string
  descripcionCorta: string | null
  categoria: string | null
  categorias: { categoria: { nombre: string; slug: string } }[]
}

function normalizar(str: string | null) {
  return str ? str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') : ''
}

export function buscarProductos<T extends ProductoBuscable>(
  productos: T[],
  busqueda?: string,
  userTags?: string | null,
): T[] {
  if (!busqueda || !busqueda.trim()) return productos

  const busquedaNorm = normalizar(busqueda)
  const terminos = busquedaNorm.split(' ').filter(t => t.length > 0)
  const coincide = (campo: string | null) => {
    const norm = normalizar(campo)
    return terminos.every(term => norm.includes(term))
  }

  const nombresPublico: T[] = []
  const nombresProfesional: T[] = []
  const otros: T[] = []

  for (const producto of productos) {
    if (coincide(producto.nombre)) {
      const esProfesional = producto.categorias.some(pc => pc.categoria.slug === 'uso-profesional')
      ;(esProfesional ? nombresProfesional : nombresPublico).push(producto)
    } else if (
      coincide(producto.descripcionCorta) ||
      coincide(producto.categoria) ||
      producto.categorias.some(pc => normalizar(pc.categoria.nombre).includes(busquedaNorm))
    ) {
      otros.push(producto)
    }
  }

  // Nombre primero, respetando la prioridad profesional/pública; después descripción/categoría.
  return userTags === 'PROFESIONAL'
    ? [...nombresProfesional, ...nombresPublico, ...otros]
    : [...nombresPublico, ...nombresProfesional, ...otros]
}


// Fichas públicas que ya mostraba la tienda. Identificador y valores de compra se conservan.
export type CategoriaCatalogo = { id: number; nombre: string; slug: string }

export type ProductoCatalogo = {
  id: number
  nombre: string
  slug: string
  descripcionCorta: string | null
  categoria: string | null
  precio: number
  imagen: string | null
  stock: number | null
  destacado: boolean
  creadoEn: Date
  presentaciones: { id: number; nombre: string; precio: number; stock: number }[]
  categorias: { categoria: CategoriaCatalogo }[]
}

/** Aplica los mismos filtros y criterios de orden del servidor sobre las fichas precargadas. */
export function filtrarCatalogo<T extends ProductoBuscable & { precio: number; creadoEn: Date; presentaciones?: { precio: number; stock?: number }[] }>(
  productos: T[],
  { categoria, busqueda, orden }: { categoria?: string; busqueda?: string; orden?: string },
  userTags?: string | null,
): T[] {
  const candidatos = categoria && categoria !== 'todos'
    ? productos.filter(p => p.categorias.some(pc => pc.categoria.slug === categoria))
    : productos
  const resultados = buscarProductos(candidatos, busqueda, userTags)

  // No mutar la lista original: conserva el orden recomendado al quitar filtros.
  switch (orden) {
    case 'precio-asc': return [...resultados].sort((a, b) => precioMostrado(a) - precioMostrado(b))
    case 'precio-desc': return [...resultados].sort((a, b) => precioMostrado(b) - precioMostrado(a))
    case 'nombre': return [...resultados].sort((a, b) => a.nombre.localeCompare(b.nombre))
    case 'nuevo': return [...resultados].sort((a, b) => b.creadoEn.getTime() - a.creadoEn.getTime())
    default: return resultados
  }
}
