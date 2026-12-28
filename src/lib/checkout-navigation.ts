// Do not accept arbitrary callback URLs: the purchase flow only needs these local destinations.
export function destinoDespuesDeAcceso(value: string | null) {
    return value === '/checkout' ? '/checkout' : value === '/carrito' ? '/carrito' : null
}
