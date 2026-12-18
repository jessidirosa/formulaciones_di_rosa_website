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
