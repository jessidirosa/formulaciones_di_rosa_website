export type EtiquetaProduccion = { clave: string; texto: string }
export const MAX_ETIQUETAS = 10
export const MAX_ETIQUETA = 40
export function normalizarEtiqueta(texto: unknown): EtiquetaProduccion | null {
    if (typeof texto !== "string") return null
    const limpio = texto.trim().replace(/\s+/g, " ")
    if (!limpio || limpio.length > MAX_ETIQUETA || /[\u0000-\u001f\u007f]/.test(limpio)) return null
    const clave = limpio.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es")
    if (!clave) return null
    return { texto: clave === "urgente" ? "Urgente" : limpio, clave }
}
export type TransporteEtiquetas = (pedidoId: number, texto: string, quitar: boolean) => Promise<EtiquetaProduccion[]>
