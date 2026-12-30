import {Prisma} from "@prisma/client"
import {randomUUID} from "node:crypto"
import {z} from "zod"
import prisma from "@/lib/prisma"
import {dec,numero,unidadValida,cantidadValida,LabError} from "./calculos"

const code=z.string().max(40).regex(/^[A-Za-z0-9_-]*$/)
const num=z.string().max(32)
const unit=z.enum(["","g","ml","u"])
const component=z.object({id:z.number().int().positive().optional(),insumoCodigo:code,cantidad:num,unidad:z.enum(["","g","ml","u","%"]),unidadPorcentaje:z.enum(["","g","ml"]),omitir:z.boolean()})
const size=z.object({codigo:code,nombre:z.string().max(300),cantidad:num,unidad:unit,extra:num,piezas:z.array(z.object({insumoCodigo:code,cantidad:num})).max(50)})
const schema=z.object({codigo:code,version:z.string().max(50),nombre:z.string().trim().min(1).max(300),lote:num,unidad:unit,baseCantidad:num,baseUnidad:z.enum(["","g","ml"]),notas:z.string().max(2000),confirmada:z.boolean(),componentes:z.array(component).max(500),presentaciones:z.array(size).max(50)})
export type FichaEntrada=z.infer<typeof schema>
const nuevo=(prefijo:string)=>prefijo+"-"+randomUUID().slice(0,12)
type Medida={lote:Prisma.Decimal|null;unidad:string|null;baseCantidad:Prisma.Decimal|null;baseUnidad:string|null}
export function normalizarCantidad(c:z.infer<typeof component>,f:Medida,i:{unidad:string|null;densidad:Prisma.Decimal|null}){
    const ingresada=numero(c.cantidad,"cantidad del insumo",{positive:true})!
    let cantidad=ingresada,desde:string=c.unidad
    if(desde==="%"){
        const base=f.unidad==="u"?f.baseCantidad:f.lote,unidadBase=f.unidad==="u"?f.baseUnidad:f.unidad
        if(!base||!unidadBase||!["g","ml"].includes(unidadBase)||!["g","ml"].includes(c.unidadPorcentaje))throw new LabError("Indicá el peso o volumen total y el tipo de porcentaje.")
        desde=c.unidadPorcentaje
        if(desde===unidadBase&&ingresada.gt(100))throw new LabError("El porcentaje no puede superar 100 en la misma unidad.")
        cantidad=base.mul(ingresada).div(100)
    }
    if(!unidadValida(desde)||!unidadValida(i.unidad))throw new LabError("Confirmá la unidad del insumo.")
    if(desde!==i.unidad){
        if(desde==="u"||i.unidad==="u"||!i.densidad?.gt(0))throw new LabError("Para convertir g y ml, configurá la densidad del insumo.")
        cantidad=desde==="g"?cantidad.div(i.densidad):cantidad.mul(i.densidad)
    }
    cantidadValida(i.unidad,cantidad)
    cantidad=cantidad.toDecimalPlaces(6)
    if(cantidad.lte(0)||cantidad.gte("1000000000000"))throw new LabError("La cantidad convertida queda fuera de rango.")
    return cantidad
}
export async function guardarFicha(raw:unknown){
    if(typeof raw!=="string"||raw.length>250000)throw new LabError("Ficha inválida.")
    let json:unknown;try{json=JSON.parse(raw)}catch{throw new LabError("Ficha inválida.")}
    const parsed=schema.safeParse(json)
    if(!parsed.success)throw new LabError("Revisá los datos de la ficha.")
    const f=parsed.data, codigo=f.codigo||nuevo("F")
    const lote=numero(f.lote,"tamaño habitual",{optional:true,positive:true}),unidad=f.unidad||null
    if(lote&&unidad)cantidadValida(unidad,lote)
    if(f.confirmada&&(!lote||!unidad))throw new LabError("Completá el tamaño habitual.")
    const baseCantidad=unidad==="u"?numero(f.baseCantidad,"peso o volumen total",{optional:true,positive:true}):null,baseUnidad=baseCantidad?f.baseUnidad||null:null
    if(baseCantidad&&!baseUnidad)throw new LabError("Elegí la unidad del peso o volumen total.")
    const base={lote,unidad,baseCantidad,baseUnidad}
    return prisma.$transaction(async tx=>{
        if(f.codigo)await tx.$queryRaw`SELECT "codigo" FROM "LabFormula" WHERE "codigo"=${codigo} FOR UPDATE`
        const anterior=f.codigo?await tx.labFormula.findUnique({where:{codigo},include:{componentes:true,presentaciones:{include:{envase:{include:{piezas:true}},componentesKit:true}}}}):null
        if(f.codigo&&(!anterior||anterior.actualizadoEn.toISOString()!==f.version))throw new LabError("La ficha cambió. Actualizá antes de guardar.")
        const ids=f.componentes.flatMap(c=>c.id?[c.id]:[])
        if(new Set(ids).size!==ids.length||ids.some(id=>!anterior?.componentes.some(c=>c.id===id)))throw new LabError("Componente inválido.")
        if(anterior?.componentes.some(c=>c.origen!=null&&!ids.includes(c.id)))throw new LabError("No se pueden borrar referencias originales.")
        const ps=f.presentaciones.filter(p=>p.codigo).map(p=>p.codigo)
        if(new Set(ps).size!==ps.length||ps.some(c=>!anterior?.presentaciones.some(p=>p.codigo===c))||anterior?.presentaciones.some(p=>!ps.includes(p.codigo)))throw new LabError("Conservá las presentaciones existentes.")
        const codigos=[...new Set([...f.componentes.map(c=>c.insumoCodigo),...f.presentaciones.flatMap(p=>p.piezas.map(e=>e.insumoCodigo))].filter(Boolean))].sort()
        if(codigos.length)await tx.$queryRaw`SELECT "codigo" FROM "LabInsumo" WHERE "codigo" IN (${Prisma.join(codigos)}) ORDER BY "codigo" FOR UPDATE`
        const insumos=new Map((await tx.labInsumo.findMany({where:{codigo:{in:codigos}}})).map(i=>[i.codigo,i]))
        const usados=new Set<string>()
        const componentes=f.componentes.map(c=>{
            const a=anterior?.componentes.find(x=>x.id===c.id)
            if(a&&a.tipo!=="Insumo")return {a,c,data:null}
            if(c.omitir){
                if(!a?.origen)throw new LabError("Solo se pueden conservar referencias originales fuera del costeo.")
                return {a,c,data:{tipo:"Referencia",validado:false}}
            }
            const i=insumos.get(c.insumoCodigo)
            if(i&&(i.tipo==="ENVASE"||!i.activo))throw new LabError("Elegí una materia prima activa.")
            if(i&&usados.has(i.codigo))throw new LabError("No repitas un insumo en la fórmula.")
            if(i)usados.add(i.codigo)
            if(c.insumoCodigo&&!i)throw new LabError("El insumo no está disponible.")
            const cantidadIngresada=numero(c.cantidad,"cantidad ingresada",{optional:true,positive:true})
            let cantidad:Prisma.Decimal|null=null
            if(i&&cantidadIngresada&&c.unidad){try{cantidad=normalizarCantidad(c,base,i)}catch(e){if(f.confirmada)throw e}}
            if(f.confirmada&&(!cantidad||!i))throw new LabError("Completá y verificá todos los insumos.")
            return {a,c,data:{tipo:"Insumo",insumoCodigo:i?.codigo??null,cantidadIngresada,unidadIngresada:c.unidad||null,unidadPorcentaje:c.unidad==="%"?c.unidadPorcentaje||null:null,cantidad,unidad:cantidad?i!.unidad:null,validado:!!cantidad}}
        })
        const esperados=componentes.filter(c=>c.data?.tipo==="Insumo").length
        if(f.confirmada&&!esperados)throw new LabError("Agregá los insumos del preparado.")
        const data={nombre:f.nombre,...base,notas:f.notas||null,esperados,revisada:f.confirmada}
        if(anterior)await tx.labFormula.update({where:{codigo},data})
        else await tx.labFormula.create({data:{codigo,...data}})
        for(const c of componentes){
            if(!c.data)continue
            if(c.a)await tx.labComponente.update({where:{id:c.a.id},data:c.data})
            else await tx.labComponente.create({data:{formulaCodigo:codigo,...c.data}})
        }
        if(anterior)await tx.labComponente.deleteMany({where:{formulaCodigo:codigo,id:{notIn:ids},origen:{equals:Prisma.DbNull}}})
        for(const p of f.presentaciones){
            const a=anterior?.presentaciones.find(x=>x.codigo===p.codigo)
            const codigoP=p.codigo||nuevo("P")
            const cantidad=numero(p.cantidad,"contenido de la presentación",{optional:true,positive:true}),unidadP=p.unidad||null
            if(cantidad&&unidadP)cantidadValida(unidadP,cantidad)
            const extra=numero(p.extra,"otros cargos por envase",{scale:2,optional:true})
            const piezas=p.piezas.filter(e=>e.insumoCodigo||e.cantidad).map(e=>{
                const i=insumos.get(e.insumoCodigo)
                const n=numero(e.cantidad,"cantidad de envases",{scale:0,positive:true,optional:true})
                if(!i||i.tipo!=="ENVASE"||i.unidad!=="u"||!i.activo||!n)throw new LabError("Elegí un envase activo y su cantidad entera.")
                return {insumoCodigo:i.codigo,cantidad:n,validado:true}
            })
            if(new Set(piezas.map(e=>e.insumoCodigo)).size!==piezas.length)throw new LabError("No repitas una pieza de envase.")
            const confirmada=f.confirmada&&!!cantidad&&unidadP===unidad&&piezas.length>0&&extra!==null&&!a?.componentesKit.length
            if(f.confirmada&&!confirmada)throw new LabError("Confirmá los tamaños, su unidad, envases y cargos extra.")
            let envaseCodigo=a?.envaseCodigo??null
            const antiguo=a?.envase
            const igual=!!antiguo&&antiguo.piezas.length===piezas.length&&piezas.every(e=>antiguo.piezas.some(v=>v.insumoCodigo===e.insumoCodigo&&v.cantidad.eq(e.cantidad)&&v.validado))&&(antiguo.extraConfirmado?.toString()??null)===(extra?.toString()??null)&&antiguo.revisado===confirmada
            if(!igual&&(piezas.length||extra!==null)){
                // Do not modify original/shared sets. A changed set belongs to this presentation.
                envaseCodigo=nuevo("E")
                await tx.labEnvase.create({data:{codigo:envaseCodigo,nombre:f.nombre+" · "+(cantidad?.toString()??"")+" "+(unidadP??""),revisado:confirmada,extraConfirmado:extra,piezas:{create:piezas}}})
            }else if(!igual&&antiguo?.piezas.length)envaseCodigo=null
            const pd={nombre:p.nombre.trim()||f.nombre+" · "+(cantidad?.toString()??"")+" "+(unidadP??""),cantidad,unidad:unidadP,envaseCodigo,formulaCodigo:codigo,revisada:confirmada}
            if(a)await tx.labPresentacion.update({where:{codigo:codigoP},data:pd})
            else await tx.labPresentacion.create({data:{codigo:codigoP,...pd}})
        }
        return {vista:"preparados",codigo}
    },{timeout:20000})
}
