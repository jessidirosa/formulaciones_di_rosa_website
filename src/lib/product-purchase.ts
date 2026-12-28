export type PresentacionCompra = { id: number; nombre: string; precio: number; stock: number }
export type ProductoCompra = {
    id: number; nombre: string; slug: string; precio: number; imagen: string | null; categoria: string | null
    stock: number | null; presentaciones?: PresentacionCompra[]
}
export function precioMostrado(producto: { precio: number; presentaciones?: { precio: number; stock?: number }[] }) {
    const disponibles = producto.presentaciones?.filter(p => p.stock === undefined || p.stock > 0) ?? []
    const opciones = disponibles.length ? disponibles : producto.presentaciones ?? []
    return opciones.length ? Math.min(...opciones.map(p => p.precio)) : producto.precio
}
export function stockDisponible(producto: ProductoCompra) {
    return producto.presentaciones?.length ? producto.presentaciones.reduce((total, p) => total + Math.max(0,p.stock), 0) : producto.stock ?? 0
}
export function productoParaCarrito(producto: ProductoCompra, presentacion: PresentacionCompra | null = null, notas = '') {
    return {
        id: presentacion ? `${producto.id}-${presentacion.id}` : String(producto.id),
        nombre: presentacion ? `${producto.nombre} (${presentacion.nombre})` : producto.nombre,
        slug: producto.slug,
        precio: presentacion?.precio ?? producto.precio,
        imagen: producto.imagen ?? '/images/placeholder-producto.jpg',
        categoria: producto.categoria ?? 'General',
        notasPersonalizadas: notas.trim() || undefined,
    }
}
