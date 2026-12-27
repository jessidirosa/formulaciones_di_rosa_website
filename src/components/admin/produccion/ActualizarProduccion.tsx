"use client"

import { useEffect, useTransition } from "react"
import { useRouter } from "next/navigation"
import { RefreshCw } from "lucide-react"

export default function ActualizarProduccion() {
    const router = useRouter()
    const [pending, startTransition] = useTransition()
    useEffect(() => {
        let ultimaActualizacion = Date.now()
        const refresh = () => {
            if (document.visibilityState === "visible" && Date.now() - ultimaActualizacion >= 30_000) {
                ultimaActualizacion = Date.now()
                router.refresh()
            }
        }
        const timer = setInterval(refresh, 30_000)
        document.addEventListener("visibilitychange", refresh)
        window.addEventListener("focus", refresh)
        return () => {
            clearInterval(timer)
            document.removeEventListener("visibilitychange", refresh)
            window.removeEventListener("focus", refresh)
        }
    }, [router])
    return (
        <button type="button" disabled={pending} onClick={() => startTransition(() => router.refresh())}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm rounded-lg border bg-white text-[#4A5D45] disabled:opacity-60">
            <RefreshCw size={16} className={pending ? "animate-spin" : ""} /> Actualizar
        </button>
    )
}
