import {Prisma} from "@prisma/client"
import prisma from "@/lib/prisma"
import {ESTADOS_PRODUCCION} from "@/lib/produccion"
import {calcularPlan,calcularPedidosMaterial,type GrupoPendiente,type GrupoPorPedido} from "./planificacion"

const insumo={codigo:true,nombre:true,tipo:true,unidad:true,stock:true,minimo:true,activo:true} as const
type FilaGrupo={nombre:string;productoId:number|null;personalizado:boolean;cantidad:bigint;lineas:bigint}
const columnas=Prisma.sql`i."nombreProducto" AS nombre,i."productoId",
    COALESCE(btrim(i."notas"),'')<>'' AS personalizado,
    SUM(i."cantidad")::bigint AS cantidad,COUNT(*)::bigint AS lineas`
const agrupar=Prisma.sql`i."nombreProducto", i."productoId", COALESCE(btrim(i."notas"),'')<>''`
const alcance=(incluirEspera:boolean)=>Prisma.sql`
    FROM "PedidoItem" i JOIN "Pedido" p ON p.id=i."pedidoId"
    LEFT JOIN "EstadoProduccion" ep ON ep."pedidoId"=p.id
    WHERE p.estado IN (${Prisma.join(ESTADOS_PRODUCCION)}) AND i.cantidad>0
      AND NOT EXISTS (SELECT 1 FROM "PreparacionItem" prep WHERE prep."pedidoItemId"=i.id)
      AND (ep.estado IS NULL ${incluirEspera?Prisma.sql`OR ep.estado='EN_ESPERA'`:Prisma.empty})
`
const numeros=(r:FilaGrupo):GrupoPendiente=>({...r,cantidad:Number(r.cantidad),lineas:Number(r.lineas)})

/** Reuse the same catalog resolution and complete, validated fichas for both reports. */
async function datosFichas(tx:Prisma.TransactionClient,grupos:GrupoPendiente[]){
    if(!grupos.length)return {productos:[],fichas:[]}
    // All catalog identities are needed for legacy ambiguity, including unlinked/archived.
    const productos=await tx.producto.findMany({select:{id:true,nombre:true,presentaciones:{select:{id:true,nombre:true}}}})
    const nombres=new Set(grupos.filter(g=>g.productoId===null&&!g.personalizado).map(g=>g.nombre))
    const ids=new Set(grupos.flatMap(g=>g.productoId===null||g.personalizado?[]:[g.productoId]))
    for(const p of productos)if(p.presentaciones.some(v=>nombres.has(p.nombre+" ("+v.nombre+")")))ids.add(p.id)
    const fichas=ids.size?await tx.labPresentacion.findMany({
        where:{productoId:{in:[...ids]}},
        select:{codigo:true,nombre:true,productoId:true,presentacionId:true,vinculoTipo:true,revisada:true,cantidad:true,unidad:true,
            componentesKit:{select:{id:true}},
            formula:{select:{codigo:true,revisada:true,lote:true,unidad:true,esperados:true,componentes:{select:{tipo:true,validado:true,cantidad:true,unidad:true,insumo:{select:insumo}}}}},
            envase:{select:{revisado:true,piezas:{select:{validado:true,cantidad:true,insumo:{select:insumo}}}}}
        }
    }):[]
    return {productos,fichas}
}
const opciones={isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:10000}
export async function demandaProduccion(incluirEspera:boolean){
    return prisma.$transaction(async tx=>{
        const [rows,espera]=await Promise.all([
            tx.$queryRaw<FilaGrupo[]>`SELECT ${columnas} ${alcance(incluirEspera)} GROUP BY ${agrupar}`,
            tx.$queryRaw<{unidades:bigint;pedidos:bigint}[]>`
                SELECT COALESCE(SUM(i.cantidad),0)::bigint AS unidades,COUNT(DISTINCT p.id)::bigint AS pedidos
                FROM "PedidoItem" i JOIN "Pedido" p ON p.id=i."pedidoId"
                JOIN "EstadoProduccion" ep ON ep."pedidoId"=p.id AND ep.estado='EN_ESPERA'
                WHERE p.estado IN (${Prisma.join(ESTADOS_PRODUCCION)}) AND i.cantidad>0
                  AND NOT EXISTS (SELECT 1 FROM "PreparacionItem" prep WHERE prep."pedidoItemId"=i.id)
            `
        ])
        const grupos=rows.map(numeros),{productos,fichas}=await datosFichas(tx,grupos)
        return {...calcularPlan(grupos,productos,fichas),unidadesEspera:Number(espera[0]?.unidades??0),pedidosEspera:Number(espera[0]?.pedidos??0)}
    },opciones)
}

/** Lazy admin-only report: grouped by exact order identity; no customer data or notes returned. */
export async function pedidosDelInsumo(codigo:string,incluirEspera:boolean,pagina:number){
    return prisma.$transaction(async tx=>{
        const rows=await tx.$queryRaw<(FilaGrupo&{pedidoId:number;numero:string;enEspera:boolean})[]>`
            SELECT ${columnas},p.id AS "pedidoId",p.numero,COALESCE(ep.estado='EN_ESPERA',false) AS "enEspera"
            ${alcance(incluirEspera)} GROUP BY p.id,p.numero,ep.estado,${agrupar}
        `
        const grupos:GrupoPorPedido[]=rows.map(r=>({...numeros(r),pedidoId:r.pedidoId,numero:r.numero,enEspera:r.enEspera}))
        const {productos,fichas}=await datosFichas(tx,grupos)
        return calcularPedidosMaterial(grupos,productos,fichas,codigo,pagina)
    },opciones)
}
