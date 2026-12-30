import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(process.env.BROWSER_DEPS_PACKAGE || import.meta.url)
const { chromium } = require('playwright-core')
const imported = process.env.CHROME_PATH ? null : require('@sparticuz/chromium')
const embedded = imported?.default ?? imported
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH || await embedded.executablePath(),headless:true,args:embedded?.args ?? ['--no-sandbox']})
const base='http://localhost:3100'
const catalogPath=process.env.SHARE_TEST_CATALOG_PATH || '/tienda?busqueda=Prueba%20compra'
const detailPath=process.env.SHARE_TEST_DETAIL_PATH || '/tienda/prueba-compra-multiple'
const expected=base+'/tienda/prueba-compra-multiple'
const context=await browser.newContext({viewport:{width:375,height:667},isMobile:true,hasTouch:true})
await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort())
if(process.env.SHARE_TEST_CATALOG_PATH) {
    await context.route('**/api/productos/detalle/prueba-compra-multiple',route=>route.fulfill({json:{descripcionLarga:'Detalle de producto ficticio'}}))
}
await context.addInitScript(()=>{
    sessionStorage.setItem('hasSeenPromoModal','true')
    // No actual external messages: exercise the native and clipboard capability boundary.
    window.__shareMode='native'
    window.__sent=null
    window.__copied=null
    Object.defineProperty(navigator,'share',{configurable:true,value:async target=>{
        if(window.__shareMode==='cancel')throw new DOMException('Cancelado','AbortError')
        window.__sent=target
    }})
    Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>['native','cancel'].includes(window.__shareMode)})
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{
        if(window.__shareMode==='manual')throw Error('Blocked clipboard')
        window.__copied=text
    }}})
})
const page=await context.newPage()
try{
    await page.goto(base+catalogPath)
    const item=page.locator('[data-slot=card]').filter({has:page.getByRole('heading',{name:'Prueba compra múltiple',exact:true})})
    await item.getByRole('button',{name:'Opciones'}).click()
    const modal=page.getByRole('dialog')
    const shareButton=modal.getByRole('button',{name:'Compartir producto'})
    await shareButton.waitFor()
    const address=page.url()
    await shareButton.click()
    await page.waitForFunction(()=>window.__sent!==null)
    assert.deepEqual(await page.evaluate(()=>window.__sent),{title:'Prueba compra múltiple',url:expected})
    assert.equal(page.url(),address)
    assert.equal(await modal.count(),1)
    await page.evaluate(()=>{window.__shareMode='cancel';window.__copied=null})
    await shareButton.click()
    await shareButton.waitFor()
    assert.equal(await page.evaluate(()=>window.__copied),null)
    await page.evaluate(()=>{window.__shareMode='copy'})
    await shareButton.click()
    await modal.getByText('Enlace copiado. ¡Ya podés enviarlo!').waitFor()
    assert.equal(await page.evaluate(()=>window.__copied),expected)
    await page.evaluate(()=>{window.__shareMode='manual'})
    await shareButton.click()
    assert.equal(await modal.getByLabel('Seleccioná y copiá el enlace:').inputValue(),expected)
    const box=await modal.boundingBox()
    assert.ok(box.x>=0&&box.x+box.width<=376)
    assert.equal(page.url(),address)
    await modal.getByRole('button',{name:'60 ml'}).click()
    await modal.getByRole('button',{name:'Añadir al carrito'}).click()
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('formulaciones-cart')).cantidadItems===1)
    assert.equal(await modal.count(),0)
    console.log('PASS modal native share, cancel, desktop copy, manual fallback, no navigation, purchase unaffected')
    await page.goto(base+detailPath)
    await page.getByRole('heading',{name:'Prueba compra múltiple',exact:true}).waitFor()
    await page.evaluate(()=>{window.__shareMode='copy'})
    await page.getByRole('button',{name:'Compartir producto'}).click()
    await page.getByText('Enlace copiado. ¡Ya podés enviarlo!').waitFor()
    assert.equal(await page.evaluate(()=>window.__copied),expected)
    console.log('PASS reusable share button on detail page')
}finally{await browser.close()}
