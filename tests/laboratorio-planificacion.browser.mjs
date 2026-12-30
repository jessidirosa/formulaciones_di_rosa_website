import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
if(process.env.LAB_INTEGRATION!=='1'||!process.env.DATABASE_URL?.includes('/lab_test'))throw Error('Local fixture only')
const require=createRequire(process.env.BROWSER_DEPS_PACKAGE||import.meta.url)
const {chromium}=require('playwright-core'),base='http://127.0.0.1:3100',url=base+'/admin/laboratorio?vista=planificacion'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
async function context(){
 const ctx=await browser.newContext({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
 await ctx.addInitScript(()=>sessionStorage.setItem('hasSeenPromoModal','true'))
 return ctx
}
async function login(ctx,email){
 const token=(await (await ctx.request.get(base+'/api/auth/csrf')).json()).csrfToken
 await ctx.request.post(base+'/api/auth/callback/credentials',{form:{csrfToken:token,email,password:'local-only-test',callbackUrl:base+'/admin',json:'true'}})
 assert.equal((await (await ctx.request.get(base+'/api/auth/session')).json()).user.email,email)
}
try{
 const anon=await context(),demo=await anon.newPage();demo.setDefaultTimeout(18000)
 await demo.goto(base+'/prueba-planificacion')
 await demo.getByRole('heading',{name:'Planificación de insumos'}).waitFor()
 assert.equal(await demo.locator('article').count(),6)
 await demo.getByRole('combobox',{name:'Tipo de material'}).selectOption('envases')
 assert.equal(await demo.locator('article').count(),3)
 await demo.getByRole('searchbox',{name:'Buscar material'}).fill('tapa')
 assert.equal(await demo.locator('article').count(),1)
 await demo.getByRole('button',{name:'Revisar (2)',exact:true}).click()
 await demo.getByText('Personalizado',{exact:false}).first().waitFor()
 await demo.getByRole('link',{name:'Incluir en espera'}).click()
 await demo.getByRole('link',{name:'Excluir en espera'}).waitFor()
 assert.ok(await demo.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 await demo.goto(url)
 assert.ok(!demo.url().includes('/admin/laboratorio'))
 const customer=await context();await login(customer,'user@example.invalid')
 const user=await customer.newPage();await user.goto(url);assert.ok(!user.url().includes('/admin/laboratorio'))
 const admin=await context();await login(admin,'control@example.invalid')
 const page=await admin.newPage();page.setDefaultTimeout(18000)
 await page.goto(url)
 await page.getByRole('heading',{name:'Planificación de insumos'}).waitFor()
 await page.getByText('Materia ficticia plan',{exact:true}).waitFor()
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 await page.getByRole('link',{name:'Ver producción por producto'}).click()
 await page.getByRole('link',{name:'Planificar insumos'}).click()
 await page.getByRole('heading',{name:'Planificación de insumos'}).waitFor()
 console.log('PASS Chromium mobile: fake demo, search/filter, review and waiting toggle, no overflow, guest and customer denied, real admin and production link')
}finally{await browser.close()}
