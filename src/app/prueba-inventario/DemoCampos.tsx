"use client"
import type { FormEvent, ReactNode } from "react"
import { campo } from "@/components/admin/laboratorio/estilos"
import { UNIDADES, UNIDAD_LABEL, type Unidad } from "./modelo-demo"

export const panel = "rounded-2xl border border-[#D6D6C2] bg-white p-4 sm:p-5 space-y-4 min-w-0"
export const secundario = "inline-flex items-center justify-center gap-2 min-h-10 rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-[#4A5D45] hover:bg-[#F5F5F0]"
export const etiqueta = "block text-sm font-medium text-[#3A4031] space-y-1 min-w-0"
export const textoAyuda = "text-sm text-gray-600"

export function Campo({ nombre, children }: { nombre: string; children: ReactNode }) {
    return <label className={etiqueta}><span>{nombre}</span>{children}</label>
}
export function Unidades({ name = "unidad", value, onChange }: { name?: string; value: Unidad; onChange: (u: Unidad) => void }) {
    return <select className={campo} name={name} value={value} onChange={e => onChange(e.target.value as Unidad)}>{UNIDADES.map(u => <option key={u} value={u}>{UNIDAD_LABEL[u]}</option>)}</select>
}
export function enviar(e: FormEvent<HTMLFormElement>, accion: (fd: FormData) => void) {
    e.preventDefault()
    accion(new FormData(e.currentTarget))
}
export function Ayuda({ children }: { children: ReactNode }) {
    return <p className="bg-[#F5F5F0] rounded-xl p-3 text-sm leading-relaxed text-[#4A5D45]">{children}</p>
}
