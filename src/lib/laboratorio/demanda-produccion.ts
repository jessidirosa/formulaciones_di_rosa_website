import {Prisma} from "@prisma/client"
import prisma from "@/lib/prisma"
import {ESTADOS_PRODUCCION} from "@/lib/produccion"
import {calcularPlan,type GrupoPendiente} from "./planificacion"

const insumo={codigo:true,nombre:true,tipo:true,unidad:true,stock:true,minimo:true,activo:true} as const

/** Read-only planning report. Instantiated only in the explicitly opened admin tab. */
export async function demandaProduccion(incluirEspera:boolean){
    return prisma.$transaction(async tx=>{
        const [rows,espera]=await Promise.all([
            tx.$queryRaw<{nombre:string;productoId:number|null;personalizado:boolean;cantidad:bigint;lineas:bigint}[]>`
                SELECT i."nombreProducto" AS nombre,i."productoId",
                    COALESCE(btrim(i."notas"),'')<>'' AS personalizado,
                    SUM(i."cantidad")::bigint AS cantidad,COUNT(*)::bigint AS lineas
                FROM "PedidoItem" i JOIN "Pedido" p ON p.id=i."pedidoId"
                LEFT JOIN "EstadoProduccion" ep ON ep."pedidoId"=p.id
                WHERE p.estado IN (${Prisma.join(ESTADOS_PRODUCCION)}) AND i.cantidad>0
                  AND NOT EXISTS (SELECT 1 FROM "PreparacionItem" prep WHERE prep."pedidoItemId"=i.id)
                  AND (ep.estado IS NULL ${incluirEspera?Prisma.sql`OR ep.estado='EN_ESPERA'`:Prisma.empty})
                GROUP BY i."nombreProducto", i."productoId", COALESCE(btrim(i."notas"),'')<>''
            `,
            tx.$queryRaw<{unidades:bigint}[]>`
                SELECT COALESCE(SUM(i.cantidad),0)::bigint AS unidades FROM "PedidoItem" i
                JOIN "Pedido" p ON p.id=i."pedidoId"
                JOIN "EstadoProduccion" ep ON ep."pedidoId"=p.id AND ep.estado='EN_ESPERA'
                WHERE p.estado IN (${Prisma.join(ESTADOS_PRODUCCION)}) AND i.cantidad>0
                  AND NOT EXISTS (SELECT 1 FROM "PreparacionItem" prep WHERE prep."pedidoItemId"=i.id)
            `
        ])
        const grupos:GrupoPendiente[]=rows.map(r=>({...r,cantidad:Number(r.cantidad),lineas:Number(r.lineas)}))
        if(!grupos.length)return {...calcularPlan([],[],[]),unidadesEspera:Number(espera[0]?.unidades??0)}
        // All catalog identities must be considered, including unlinked/archived items, for legacy ambiguity.
        const productos=await tx.producto.findMany({select:{id:true,nombre:true,presentaciones:{select:{id:true,nombre:true}}}})
        // Load only candidate product IDs by exact legacy variant label, or stable product ID.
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
        return {...calcularPlan(grupos,productos,fichas),unidadesEspera:Number(espera[0]?.unidades??0)}
    },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:10000})
}
