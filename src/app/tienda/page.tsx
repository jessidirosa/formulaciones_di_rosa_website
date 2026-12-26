import prisma from '@/lib/prisma'
import CatalogoClient from '@/components/productos/CatalogoClient'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

async function getCatalogo() {
  try {
    // El navegador necesita todas las fichas activas para filtrar localmente.
    // No incluir descripciones largas ni datos internos.
    const [productos, categorias] = await Promise.all([
      prisma.producto.findMany({
        where: { activo: true },
        orderBy: [{ destacado: 'desc' }, { orden: 'asc' }],
        select: {
          id: true,
          nombre: true,
          slug: true,
          descripcionCorta: true,
          categoria: true,
          precio: true,
          imagen: true,
          stock: true,
          destacado: true,
          creadoEn: true,
          presentaciones: { select: { id: true, nombre: true, precio: true, stock: true } },
          categorias: { select: { categoria: { select: { id: true, nombre: true, slug: true } } } },
        },
      }),
      prisma.categoria.findMany({ orderBy: { nombre: 'asc' } }),
    ])
    return { productos, categorias }
  } catch (error) {
    console.error(error)
    return { productos: [], categorias: [] }
  }
}

export default async function TiendaPage() {
  const [{ productos, categorias }, session] = await Promise.all([
    getCatalogo(),
    getServerSession(authOptions),
  ])
  const userTags = (session?.user as { tags?: string } | undefined)?.tags

  return <CatalogoClient productos={productos} categorias={categorias} userTags={userTags} />
}
