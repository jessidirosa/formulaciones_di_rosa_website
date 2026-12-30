import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const {PrismaClient}=require('@prisma/client')
if(process.env.LAB_INTEGRATION!=='1'||!process.env.DATABASE_URL?.includes('/lab_test'))throw Error('Local test only')
const prisma=new PrismaClient()
const base='http://127.0.0.1:3100'
async function login(email){
 const csrf=await fetch(base+'/api/auth/csrf',{redirect:'manual'})
 const csrfToken=(await csrf.json()).csrfToken
 const cookies=csrf.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ')
 const r=await fetch(base+'/api/auth/callback/credentials',{method:'POST',headers:{cookie:cookies,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({csrfToken,email,password:'local-only-test',callbackUrl:base+'/admin',json:'true'}),redirect:'manual'})
 const session=r.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ')+'; '+cookies
 const data=await (await fetch(base+'/api/auth/session',{headers:{cookie:session}})).json()
 assert.equal(data.user?.email,email)
 return session
}
const get=(path,cookie='')=>fetch(base+path,{headers:{cookie},redirect:'manual'})
try{
 const anon=await get('/admin/laboratorio')
 assert.ok([302,303,307,308].includes(anon.status))
 const customer=await login('user@example.invalid')
 const denied=await get('/admin/laboratorio',customer)
 assert.ok([302,303,307,308].includes(denied.status))
 const imp=await fetch(base+'/api/admin/laboratorio/importar',{method:'POST',headers:{cookie:customer},body:new FormData()})
 assert.equal(imp.status,401)
 const admin=await login('control@example.invalid')
 const urls=['/admin/laboratorio','/admin/laboratorio?q=MATERIA%20FICTICIA%20TEST','/admin/laboratorio?vista=preparados','/admin/laboratorio?vista=preparados&nuevo=1','/admin/laboratorio?vista=importar','/admin/laboratorio?vista=proveedores']
 for(let i=0;i<urls.length;i++){const r=await get(urls[i],admin);const html=await r.text();assert.equal(r.status,200,urls[i]+' HTTP '+r.status);assert.match(html,/Gestión del laboratorio/);if(i===1)assert.match(html,/Registrar compra de MATERIA FICTICIA TEST/);if(i===3)assert.match(html,/Tamaño habitual/)}
 await prisma.user.update({where:{email:'control@example.invalid'},data:{role:'USER'}})
 const revoked=await get('/admin/laboratorio',admin)
 assert.ok([302,303,307,308].includes(revoked.status))
 const forbidden=await fetch(base+'/api/admin/laboratorio/importar',{method:'POST',headers:{cookie:admin},body:new FormData()})
 assert.equal(forbidden.status,401)
 console.log('PASS actual server: guest and customer blocked, 6 authenticated screens, stale admin revoked, import protected')
}finally{await prisma.$disconnect()}
