const NOMBRES: Record<string, string> = {
    RETIRO_LOCAL: "Retiro en local / punto de entrega",
    ENVIO_DOMICILIO: "Envío a domicilio",
    DOMICILIO: "Envío a domicilio",
    SUCURSAL_CORREO: "Retiro en sucursal de correo",
    SUCURSAL: "Retiro en sucursal de correo",
    MOTOMENSAJERIA: "Motomensajería (a coordinar)",
}
export function formatoTipoEntrega(tipo?: string | null, alternativo?: string | null) {
    const valor = (tipo || alternativo || "").trim()
    return NOMBRES[valor.toUpperCase()] ?? (valor && valor.toLowerCase() !== "desconocido" ? valor.replaceAll("_", " ") : "No especificado")
}
export function esSucursal(tipo?: string | null, alternativo?: string | null) {
    return ["SUCURSAL_CORREO", "SUCURSAL"].includes((tipo || alternativo || "").toUpperCase())
}
