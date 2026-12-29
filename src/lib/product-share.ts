// Share only the product's public route, never the catalog filters or cart.
export function productShareUrl(origin: string, slug: string): string {
    return new URL(`/tienda/${encodeURIComponent(slug)}`, origin).href
}

type ShareTarget = { title: string; url: string }
type ShareCapabilities = {
    share?: (target: ShareTarget) => Promise<void>
    canShare?: (target: ShareTarget) => boolean
    clipboard?: { writeText: (text: string) => Promise<void> }
}

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'manual'

export async function shareProduct(target: ShareTarget, browser: ShareCapabilities): Promise<ShareResult> {
    try {
        if (browser.share && (!browser.canShare || browser.canShare(target))) {
            await browser.share(target)
            return 'shared'
        }
    } catch (error) {
        // Closing the native menu is not an error and should not copy anything.
        if (error && typeof error === 'object' && 'name' in error && error.name === 'AbortError') {
            return 'cancelled'
        }
    }
    try {
        if (browser.clipboard) {
            await browser.clipboard.writeText(target.url)
            return 'copied'
        }
    } catch {
        // The browser may block clipboard access; show the URL instead.
    }
    return 'manual'
}
