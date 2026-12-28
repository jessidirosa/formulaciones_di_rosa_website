export const ENVIO_GRATIS_MINIMO = 200000
export const COSTO_SUCURSAL = 7500
export const COSTO_DOMICILIO = 10000
export const DISTANCIA_MOTO_RECOMENDADA_KM = 25
export const TIPOS_ENTREGA = ['RETIRO_LOCAL','ENVIO_DOMICILIO','SUCURSAL_CORREO','MOTOMENSAJERIA'] as const
export type TipoEntrega = typeof TIPOS_ENTREGA[number]
export const ES_CORREO = (tipo: string) => tipo === 'ENVIO_DOMICILIO' || tipo === 'SUCURSAL_CORREO'
export function correoBonificado(subtotal:number) { return subtotal >= ENVIO_GRATIS_MINIMO }
export function costoEnvioOnline(tipo: TipoEntrega, subtotal: number) {
    if (!ES_CORREO(tipo) || correoBonificado(subtotal)) return 0
    return tipo === 'ENVIO_DOMICILIO' ? COSTO_DOMICILIO : COSTO_SUCURSAL
}
export const AVISO_MOTO = 'La moto se cotiza según distancia desde Caseros y se abona por separado. A partir de 25 km puede resultar muy costosa: te recomendamos elegir correo. No está incluida en el envío gratis.'
export const AVISO_CORREO_GRATIS = 'Envío gratis por correo desde $200.000 en productos (precio de lista). No aplica a motomensajería.'
