/*
 * Rehearse the four additive migrations on a populated, disposable database:
 * node tests/production.migrations.cjs before
 * apply the four SQL migration files
 * node tests/production.migrations.cjs after
 * Never point this test at the real database.
 */
const assert = require('node:assert/strict')
const { PrismaClient } = require('@prisma/client')
const fs = require('node:fs')
const url = new URL(process.env.DATABASE_URL || 'invalid:')
if(!['localhost','127.0.0.1'].includes(url.hostname)||url.pathname!=='/dirosa_test') throw new Error('Only the disposable local dirosa_test database is allowed.')
const db=new PrismaClient()
const snapshot='/tmp/dirosa-migration-fingerprints.json'
const names=['User','Pedido','PedidoItem','Producto','Categoria','ProductosCategorias','Presentacion','Cupon','PasswordResetToken','Config']
async function fingerprints(){
    // SQL calculates fingerprints without exporting row contents.
    const checks={}
    for(const table of names){
        const [r]=await db.$queryRawUnsafe('SELECT COUNT(*)::text AS count, md5(COALESCE(string_agg(row_to_json(t)::text, chr(10) ORDER BY row_to_json(t)::text), \'\')) AS hash FROM "'+table+'" t')
        checks[table]=r
    }
    return checks
}
async function main(){
    if(process.argv[2]==='before'){
        const user=await db.user.create({data:{email:'migration-fixture@example.test',nombre:'Cliente ficticio',passwordHash:'test-only'}})
        await db.cupon.create({data:{codigo:'MIGRATION-FIXTURE',tipo:'PORCENTAJE',valor:10,usos:2}})
        await db.passwordResetToken.create({data:{email:user.email,token:'migration-fixture-only',expires:new Date('2027-01-01')}})
        await db.config.create({data:{id:1,semanasDesplazadas:0}})
        const producto=await db.producto.findFirstOrThrow({select:{id:true,nombre:true}})
        const pedido=await db.pedido.create({data:{numero:'P-MIGRATION-FIXTURE',estado:'entregado',userId:user.id,subtotal:1500,total:1500,costoEnvio:0,metodoPago:'TRANSFERENCIA',notasCliente:'Nota anterior',nombreCliente:'Cliente ficticio',items:{create:[{productoId:producto.id,nombreProducto:producto.nombre,cantidad:3,subtotal:1500,notas:'Nota línea anterior'}]}}})
        assert.ok(pedido.id)
        await db.$executeRawUnsafe('CREATE ROLE anon NOLOGIN')
        await db.$executeRawUnsafe('CREATE ROLE authenticated NOLOGIN')
        // Reproduce a worst-case Data API default grant, then verify the new
        // internal tables explicitly revoke those grants without touching legacy tables.
        await db.$executeRawUnsafe('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated')
        fs.writeFileSync(snapshot,JSON.stringify(await fingerprints()),{mode:0o600})
        console.log('PASS populated legacy schema snapshot, including pre-existing orders and customers')
    }else if(process.argv[2]==='after'){
        assert.deepEqual(await fingerprints(),JSON.parse(fs.readFileSync(snapshot,'utf8')))
        for(const model of ['preparacionItem','asignacionProduccion','actividadProduccion','notaProduccion','etiquetaProduccion']) assert.equal(await db[model].count(),0)
        const tables=await db.$queryRawUnsafe(`SELECT relname, relrowsecurity,
            has_table_privilege('anon',oid,'SELECT, INSERT, UPDATE, DELETE') AS anon_allowed,
            has_table_privilege('authenticated',oid,'SELECT, INSERT, UPDATE, DELETE') AS authenticated_allowed
            FROM pg_class WHERE relnamespace='public'::regnamespace AND relname IN ('PreparacionItem','AsignacionProduccion','ActividadProduccion','NotaProduccion','EtiquetaProduccion')`)
        assert.equal(tables.length,5)
        assert.ok(tables.every(t=>t.relrowsecurity&&!t.anon_allowed&&!t.authenticated_allowed))
        fs.unlinkSync(snapshot)
        console.log('PASS all legacy table counts and content fingerprints unchanged; new tables empty')
    }else throw new Error('Specify before or after')
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.$disconnect())
