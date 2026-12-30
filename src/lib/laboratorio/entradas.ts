import { Prisma } from "@prisma/client"
import { randomUUID } from "node:crypto"
import { calcularMovimiento, cantidadValida, claveProveedor, dec, LabError, numero, unidadValida } from "./calculos"
import { normalizarInsumo } from "./busqueda-insumos"

export type Actor = { id:number; nombre:string }
export const nombreClave=normalizarInsumo
export const busquedaInsumo=(i:{nombre:string;codigo?:string;articulo?:string|null;nombreComercial?:string|null})=>normalizarInsumo([i.nombre,i.codigo,i.articulo,i.nombreComercial].filter(Boolean).join(" "))
export const factorPrecio=(u:string)=>u==="u"?1:1000
export const etiquetaPrecio=(u:string|null)=>u==="u"?"unidad":u==="g"?"kg":u==="ml"?"litro":"kg/l"
const unidadPrecio=(u:string)=>u==="u"?"u":u==="g"?"kg":"l"
function texto(f:FormData,k:string,max=300,required=false){
    const v=f.get(k)
    if(v!==null&&typeof v!=="string")throw new LabError("Dato inválido.")
    const s=(v??"").trim()
    if(s.length>max||required&&!s)throw new LabError("Revisá los campos obligatorios y su longitud.")
    return s
}
export function leerPrecioUnitario(f:FormData){
    const raw=texto(f,"precio",40,true)
    if(!/^(?:\d+(?:,\d{1,6})?|[1-9]\d{0,2}(?:\.\d{3})+(?:,\d{1,6})?)$/.test(raw))throw new LabError("Usá el formato argentino para el precio (12.000,50).")
    const precio=numero(raw.replace(/\./g,""),"precio",{scale:6})!
    const iva=numero(f.get("iva"),"IVA")!
    if(iva.gt(100))throw new LabError("El IVA debe estar entre 0 y 100%.")
    const incluido=f.get("incluyeIva")
    if(incluido!=="si"&&incluido!=="no")throw new LabError("Indicá si el precio incluye IVA.")
    const factor=dec(1).plus(iva.div(100))
    const neto=(incluido==="si"?precio.div(factor):precio).toDecimalPlaces(8)
    const final=(incluido==="si"?precio:precio.mul(factor)).toDecimalPlaces(8)
    if(final.gte("1000000000000"))throw new LabError("El precio final supera el límite.")
    return {precioNeto:neto,precioFinal:final,iva,incluyeIva:incluido==="si"}
}
export function fechaCompra(f:FormData){
    const s=texto(f,"fechaCompra",10,true), d=new Date(s+"T00:00:00Z")
    const hoy=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Argentina/Buenos_Aires",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())
    if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(+d)||d.toISOString().slice(0,10)!==s||s>hoy)throw new LabError("Fecha de compra inválida.")
    return d
}
export async function buscarBloquearInsumo(tx:Prisma.TransactionClient,codigo:string){
    const r=await tx.$queryRaw<{codigo:string}[]>`SELECT "codigo" FROM "LabInsumo" WHERE "codigo"=${codigo} FOR UPDATE`
    if(!r.length)throw new LabError("El insumo no existe.")
    return tx.labInsumo.findUniqueOrThrow({where:{codigo}})
}
export async function actualizarCosto(tx:Prisma.TransactionClient,codigo:string,manual:Prisma.Decimal|null,unidad:string|null){
    if(!unidad){await tx.labInsumo.update({where:{codigo},data:{costoUnitario:null}});return}
    const factor=factorPrecio(unidad), base=unidadPrecio(unidad)
    // Imported original prices are per kg/l or each; only use them once the control unit is explicitly known.
    const [max]=await tx.$queryRaw<{maximo:Prisma.Decimal|null}[]>`SELECT MAX(CASE
        WHEN "precioFinal" IS NOT NULL AND ("unidadPrecio"=${base} OR ("unidadPrecio"='kg/l' AND ${base}<>'u')) THEN "precioFinal"/${factor}::numeric
        WHEN NOT "historica" AND "importe" IS NOT NULL AND "cantidad">0 AND "unidad"=${unidad} THEN "importe"/"cantidad"
        ELSE NULL END) AS maximo FROM "LabCompra" WHERE "insumoCodigo"=${codigo}`
    const costo=max?.maximo==null?manual:manual==null?max.maximo:Prisma.Decimal.max(max.maximo,manual)
    await tx.labInsumo.update({where:{codigo},data:{costoUnitario:costo?.toDecimalPlaces(8)??null}})
}
export async function asegurarNombre(tx:Prisma.TransactionClient,nombre:string,codigo?:string){
    const clave=nombreClave(nombre)
    if(!clave)throw new LabError("Ingresá un nombre.")
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${clave},0))::text AS locked`
    const existente=await tx.labInsumo.findFirst({where:{nombreClave:clave,...(codigo?{codigo:{not:codigo}}:{})},select:{codigo:true}})
    if(existente)throw new LabError("Ya existe un insumo con ese nombre. Usá su ficha para registrar compras.")
}
export function datosAlta(f:FormData){
    const nombre=texto(f,"nombre",120,true), tipo=texto(f,"tipo",40,true)
    if(!["MATERIA_PRIMA","ENVASE"].includes(tipo))throw new LabError("Elegí materia prima o envase.")
    const unidad=texto(f,"unidad",8,true)
    if(!unidadValida(unidad)||(tipo==="ENVASE"&&unidad!=="u"))throw new LabError("Unidad no válida para el tipo de insumo.")
    const minimo=numero(f.get("minimo"),"aviso de reposición",{optional:true})
    if(minimo!=null)cantidadValida(unidad,minimo)
    const densidad=unidad==="u"?null:numero(f.get("densidad"),"densidad",{optional:true,positive:true})
    const articulo=tipo==="ENVASE"?texto(f,"articulo",80)||null:null,nombreComercial=tipo==="ENVASE"?texto(f,"nombreComercial",160)||null:null
    return {nombre,tipo,unidad,minimo,densidad,articulo,nombreComercial,nombreClave:nombreClave(nombre),notas:texto(f,"notas",2000)||null}
}
export async function registrarCompra(tx:Prisma.TransactionClient,f:FormData,actor:Actor,insumo:Awaited<ReturnType<typeof buscarBloquearInsumo>>){
    if(!insumo.activo)throw new LabError("El insumo está archivado.")
    let unidad=insumo.unidad
    const seleccion=texto(f,"unidad",8)
    if(!unidad){
        if(!unidadValida(seleccion)||(insumo.tipo==="ENVASE"&&seleccion!=="u"))throw new LabError("Confirmá la unidad de control.")
        unidad=seleccion
        await tx.labInsumo.update({where:{codigo:insumo.codigo},data:{unidad}})
    }else if(seleccion&&seleccion!==unidad)throw new LabError("La unidad cambió. Actualizá la ficha antes de registrar la compra.")
    if(!unidadValida(unidad))throw new LabError("Unidad inválida.")
    const precio=leerPrecioUnitario(f), fecha=fechaCompra(f)
    const recibida=f.get("recibido")==="si", cantidadCompra=numero(f.get("cantidadCompra"),"cantidad comprada",{optional:!recibida,positive:true})
    if(cantidadCompra)cantidadValida(unidad,cantidadCompra)
    const factor=factorPrecio(unidad), cantidad=cantidadCompra?.mul(factor)??null
    if(cantidad?.gte("1000000000000"))throw new LabError("La cantidad supera la capacidad admitida.")
    const importe=cantidadCompra?precio.precioFinal.mul(cantidadCompra).toDecimalPlaces(2):null
    if(importe?.gte("1000000000000000000"))throw new LabError("Importe fuera de rango.")
    const elegido=texto(f,"proveedor",200,true)
    const nombre=elegido==="__nuevo__"?texto(f,"nuevoProveedor",120,true):elegido
    const clave=claveProveedor(nombre)
    let proveedor=await tx.labProveedor.findUnique({where:{clave}})
    if(!proveedor&&elegido==="__nuevo__")proveedor=await tx.labProveedor.upsert({where:{clave},create:{nombre,clave},update:{}})
    if(!proveedor?.activo)throw new LabError("Elegí un proveedor activo.")
    const solicitudId=texto(f,"solicitudId",36,true)
    if(!/^[0-9a-f-]{36}$/i.test(solicitudId))throw new LabError("Solicitud inválida.")
    const compra=await tx.labCompra.create({data:{...precio,unidadPrecio:unidadPrecio(unidad),insumoCodigo:insumo.codigo,proveedorId:proveedor.id,fecha,cantidad,unidad,importe,actorId:actor.id,solicitudId,notas:texto(f,"notasCompra",1000)||null}})
    if(recibida&&cantidad){
        // A received first purchase initiates stock without inventing an opening physical count.
        const saldo=calcularMovimiento(insumo.stock??dec(0),"ENTRADA",cantidad)
        await tx.labInsumo.update({where:{codigo:insumo.codigo},data:{stock:saldo}})
        await tx.labMovimiento.create({data:{insumoCodigo:insumo.codigo,tipo:"ENTRADA",cantidad,saldoAnterior:insumo.stock,saldo,unidad,motivo:"Recepción de compra",actorId:actor.id,actorNombre:actor.nombre,compraId:compra.id}})
    }
    await actualizarCosto(tx,insumo.codigo,insumo.costoManual,unidad)
    return compra
}
export async function altaInsumo(tx:Prisma.TransactionClient,f:FormData,actor:Actor,primera:boolean){
    const data=datosAlta(f),codigo="I-"+randomUUID().slice(0,12)
    await asegurarNombre(tx,data.nombre)
    const precio=texto(f,"precio",40)?leerPrecioUnitario(f):null
    if(primera&&!precio)throw new LabError("Completá la primera compra.")
    const costoManual=!primera&&precio?precio.precioFinal.div(factorPrecio(data.unidad)).toDecimalPlaces(8):null
    const i=await tx.labInsumo.create({data:{...data,codigo,busqueda:busquedaInsumo({...data,codigo}),costoManual,costoUnitario:costoManual}})
    if(primera)await registrarCompra(tx,f,actor,i)
    return i
}
// Comparable historical prices in the same presentation unit, for display only.
export function precioComparable(c:{precioFinal:Prisma.Decimal|null;unidadPrecio:string|null;importe:Prisma.Decimal|null;cantidad:Prisma.Decimal|null;unidad:string|null;historica:boolean},unidad:string|null){
    if(!unidad)return c.precioFinal
    if(c.precioFinal!=null&&(c.unidadPrecio===unidadPrecio(unidad)||(c.unidadPrecio==="kg/l"&&unidad!=="u")))return c.precioFinal
    if(!c.historica&&c.importe!=null&&c.cantidad?.gt(0)&&c.unidad===unidad)return c.importe.div(c.cantidad).mul(factorPrecio(unidad))
    return null
}
