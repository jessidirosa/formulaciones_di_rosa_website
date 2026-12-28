'use client'

import { useState } from 'react'
import { useCart } from '@/contexts/CartContext'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { productoParaCarrito, type ProductoCompra } from '@/lib/product-purchase'
import { ShoppingCart } from 'lucide-react'

const format = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })
export default function PurchaseOptions({ producto, onAdded }: { producto: ProductoCompra; onAdded?: () => void }) {
    const [id, setId] = useState(producto.presentaciones?.find(p=>p.stock>0)?.id ?? producto.presentaciones?.[0]?.id)
    const [notas, setNotas] = useState('')
    const { addItem } = useCart()
    const seleccion = producto.presentaciones?.find(p=>p.id===id) ?? null
    const precio = seleccion?.precio ?? producto.precio
    const stock = seleccion?.stock ?? producto.stock ?? 0
    return <div className="space-y-4 text-left min-w-0">
        {!!producto.presentaciones?.length && <fieldset className="space-y-2">
            <legend className="font-semibold text-sm text-[#3A4031]">Presentación</legend>
            <div className="flex flex-wrap gap-2">
                {producto.presentaciones.map(p=><button type="button" key={p.id} disabled={p.stock<=0} aria-pressed={id===p.id} onClick={()=>setId(p.id)} className={`rounded-xl border px-4 py-2 min-h-11 text-sm font-semibold disabled:opacity-50 ${id===p.id?'bg-[#4A5D45] text-white':'bg-white text-[#4A5D45]'}`}>{p.nombre}{p.stock<=0?' · Sin stock':''}</button>)}
            </div>
        </fieldset>}
        <div className="space-y-2">
            <Label htmlFor="formula-notas">Aclaraciones para la fórmula (opcional)</Label>
            <Textarea id="formula-notas" value={notas} onChange={e=>setNotas(e.target.value)} placeholder="Ej.: preferencias de textura" maxLength={500} className="rounded-xl bg-[#F9F9F7] min-h-20"/>
        </div>
        <div className="bg-[#F9F9F7] border rounded-xl p-4 flex flex-wrap justify-between gap-3">
            <div><p className="text-xs text-[#5B6350]">Precio de lista</p><strong className="text-2xl text-[#3A4031]">{format.format(precio)}</strong></div>
            <div><p className="text-xs text-[#5B6350]">Con transferencia · 10% off</p><strong className="text-xl text-[#4A5D45]">{format.format(precio*0.9)}</strong></div>
        </div>
        <Button disabled={stock<=0} type="button" onClick={()=>{addItem(productoParaCarrito(producto, seleccion, notas));setNotas('');onAdded?.()}} className="w-full bg-[#4A5D45] hover:bg-[#3A4031] h-12 text-base font-semibold"><ShoppingCart size={18}/> {stock>0?'Añadir al carrito':'Sin stock'}</Button>
    </div>
}
