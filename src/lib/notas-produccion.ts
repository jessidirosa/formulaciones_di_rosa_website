// Shared, serializable note types; this module does not import a server or database client.
export const TIPOS_NOTA = [
    { id: "FALTANTE_INSUMO", nombre: "Faltante de insumo" },
    { id: "DEMORA", nombre: "Motivo de demora" },
    { id: "GENERAL", nombre: "Nota general" },
] as const
export type TipoNota = typeof TIPOS_NOTA[number]["id"]
export type NotaInterna = {
    id: number
    tipo: TipoNota
    texto: string
    autorNombre: string
    creadaEn: string
    resueltaEn: string | null
    resueltaPorNombre: string | null
}
export type ListaNotas = { notas: NotaInterna[]; pendientes: number; hayMas: boolean }
export type TransporteNotas = {
    listar: (pedidoId: number, resueltas: boolean, antes?: number) => Promise<ListaNotas>
    crear: (pedidoId: number, tipo: TipoNota, texto: string) => Promise<void>
    resolver: (pedidoId: number, notaId: number, resuelta: boolean) => Promise<void>
}
export const MAX_NOTA = 1000
export function tipoNotaValido(value: unknown): value is TipoNota {
    return TIPOS_NOTA.some(t => t.id === value)
}
export function etiquetaNota(value: string) {
    return TIPOS_NOTA.find(t => t.id === value)?.nombre ?? "Nota general"
}
