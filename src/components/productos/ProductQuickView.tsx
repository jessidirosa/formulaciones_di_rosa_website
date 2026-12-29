'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import PurchaseOptions from './PurchaseOptions'
import ProductShareButton from './ProductShareButton'
import type { ProductoCatalogo } from '@/lib/catalog-search'

export default function ProductQuickView({producto,cerrar}:{producto:ProductoCatalogo;cerrar:()=>void}) {
    const [detalle,setDetalle]=useState<string|null>(null)
    const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading')
    useEffect(()=>{
        const controller=new AbortController()
        fetch('/api/productos/detalle/'+encodeURIComponent(producto.slug),{signal:controller.signal}).then(async r=>{
            if(!r.ok) throw new Error()
            const d=await r.json();setDetalle(d.descripcionLarga??null);setStatus('ready')
        }).catch(e=>{if(e.name!=='AbortError')setStatus('error')})
        return ()=>controller.abort()
    },[producto.slug])
    return <Dialog open onOpenChange={open=>{if(!open)cerrar()}}>
        <DialogContent className="z-[120] max-w-[calc(100%-1rem)] sm:max-w-3xl max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-2xl p-4 sm:p-6 text-left">
            <DialogTitle className="pr-8 text-xl text-[#3A4031] break-words">{producto.nombre}</DialogTitle>
            <DialogDescription className="text-[#5B6350] whitespace-pre-line">{producto.descripcionCorta}</DialogDescription>
            <ProductShareButton producto={producto} />
            <div className="grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 items-start">
                <div className="min-w-0">
                    <img src={producto.imagen??'/images/placeholder-producto.jpg'} alt={producto.nombre} className="w-full max-h-52 sm:max-h-none object-contain bg-[#F5F5F0] rounded-xl"/>
                    {status==='loading'&&<p className="text-xs text-gray-500 mt-2" role="status">Cargando detalles…</p>}
                    {detalle&&<p className="text-sm whitespace-pre-line mt-3 break-words">{detalle}</p>}
                    {status==='error'&&<p className="text-xs mt-2">No se pudieron cargar los detalles.</p>}
                    <Link href={`/tienda/${producto.slug}`} className="text-sm font-semibold underline text-[#4A5D45] block mt-3" prefetch={false}>Ver ficha completa</Link>
                </div>
                <PurchaseOptions producto={producto} onAdded={cerrar}/>
            </div>
        </DialogContent>
    </Dialog>
}
