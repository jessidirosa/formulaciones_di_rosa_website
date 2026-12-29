'use client'

import { useId, useRef, useState } from 'react'
import { Check, Share2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { productShareUrl, shareProduct, type ShareResult } from '@/lib/product-share'

type Props = { producto: { nombre: string; slug: string } }

export default function ProductShareButton({ producto }: Props) {
    const [busy, setBusy] = useState(false)
    const [result, setResult] = useState<ShareResult | null>(null)
    const [url, setUrl] = useState('')
    const busyRef = useRef(false)
    const inputId = useId()

    async function handleShare() {
        if (busyRef.current) return
        busyRef.current = true
        setBusy(true)
        setResult(null)
        const link = productShareUrl(window.location.origin, producto.slug)
        setUrl(link)
        try {
            setResult(await shareProduct({ title: producto.nombre, url: link }, navigator))
        } finally {
            busyRef.current = false
            setBusy(false)
        }
    }

    return (
        <div className="min-w-0 space-y-2">
            <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={handleShare}
                className="min-h-11 rounded-xl border-[#D6D6C2] bg-white text-[#4A5D45] hover:bg-[#F9F9F7] font-semibold"
            >
                {result === 'copied' ? <Check aria-hidden="true" /> : <Share2 aria-hidden="true" />}
                Compartir producto
            </Button>
            {result === 'copied' && <p role="status" className="text-sm text-[#4A5D45]">Enlace copiado. ¡Ya podés enviarlo!</p>}
            {result === 'manual' && (
                <div className="space-y-1">
                    <label htmlFor={inputId} className="block text-sm text-[#5B6350]">Seleccioná y copiá el enlace:</label>
                    <input id={inputId} type="url" readOnly value={url} onFocus={e => e.currentTarget.select()} className="w-full min-w-0 rounded-lg border border-[#D6D6C2] bg-white px-3 py-2 text-sm" />
                </div>
            )}
        </div>
    )
}
