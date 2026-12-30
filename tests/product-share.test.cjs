const assert = require('node:assert/strict')
const { test } = require('node:test')
require('ts-node').register({compilerOptions:{module:'CommonJS',moduleResolution:'node'}})
const {productShareUrl,shareProduct} = require('../src/lib/product-share.ts')

const origin = 'https://www.formulacionesdirosa.com.ar'
const target = {title:'Producto de prueba',url:productShareUrl(origin,'producto-de-prueba')}

test('shares the precise canonical product path independent of catalog search, encoded slug and host', () => {
    assert.equal(productShareUrl(origin,'serum-bakuchiol'),origin+'/tienda/serum-bakuchiol')
    assert.equal(productShareUrl(origin+'/tienda?busqueda=crema&orden=precio-asc','otro-producto'),origin+'/tienda/otro-producto')
    assert.equal(productShareUrl(origin,'fórmula + especial'),origin+'/tienda/f%C3%B3rmula%20%2B%20especial')
    assert.equal(productShareUrl('http://localhost:3100','producto-de-prueba'),'http://localhost:3100/tienda/producto-de-prueba')
})
test('native share gets the exact product title and link, without copying', async () => {
    let sent
    const result = await shareProduct(target,{canShare:()=>true,share:async value=>{sent=value},clipboard:{writeText:async()=>assert.fail('Unexpected copy')}})
    assert.equal(result,'shared')
    assert.deepEqual(sent,target)
})
test('cancelled native share does not copy',async()=>{
    const result=await shareProduct(target,{share:async()=>{throw new DOMException('cancel','AbortError')},clipboard:{writeText:async()=>assert.fail('Unexpected copy')}})
    assert.equal(result,'cancelled')
})
test('desktop, unavailable share and unexpected native failures copy precise URL',async()=>{
    let copies=[]
    const clipboard={writeText:async text=>copies.push(text)}
    assert.equal(await shareProduct(target,{clipboard}),'copied')
    assert.equal(await shareProduct(target,{share:async()=>assert.fail('Not supported'),canShare:()=>false,clipboard}),'copied')
    assert.equal(await shareProduct(target,{share:async()=>{throw Error('Unavailable')},clipboard}),'copied')
    assert.deepEqual(copies,[target.url,target.url,target.url])
})
test('missing or blocked clipboard uses manual selection',async()=>{
    assert.equal(await shareProduct(target,{}),'manual')
    assert.equal(await shareProduct(target,{clipboard:{writeText:async()=>{throw Error('Denied')}}}),'manual')
})
