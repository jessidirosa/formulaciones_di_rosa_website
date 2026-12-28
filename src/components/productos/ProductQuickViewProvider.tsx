'use client'
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import type { ProductoCatalogo } from '@/lib/catalog-search'
const ProductQuickView = dynamic(()=>import('./ProductQuickView'), {ssr:false})
const Context = createContext<(p:ProductoCatalogo)=>void>(()=>{})
export function ProductQuickViewProvider({children}:{children:ReactNode}) {
    const [producto,setProducto]=useState<ProductoCatalogo|null>(null)
    const abrir=useCallback((p:ProductoCatalogo)=>setProducto(p),[])
    return <Context.Provider value={abrir}>{children}{producto && <ProductQuickView key={producto.id} producto={producto} cerrar={()=>setProducto(null)}/>}</Context.Provider>
}
export function useProductQuickView(){return useContext(Context)}
