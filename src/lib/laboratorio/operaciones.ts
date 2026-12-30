import { Prisma } from "@prisma/client"
import prisma from "@/lib/prisma"
import {guardarFicha} from "./ficha"
import { randomUUID } from "node:crypto"
import { actualizarCosto, altaInsumo, asegurarNombre, busquedaInsumo, nombreClave, registrarCompra, factorPrecio } from "./entradas"
import { calcularMovimiento, cantidadValida, claveProveedor, dec, LabError, numero, precioUnitario, TIPOS, unidadValida } from "./calculos"

export type Actor = { id: number; nombre: string }
const txt = (f: FormData, key: string, max = 300, required = false) => {
    const value = f.get(key)
    if (value != null && typeof value !== "string") throw new LabError("Dato inválido.")
    const s = (value ?? "").trim()
    if (s.length > max || (required && !s)) throw new LabError("Revisá los campos obligatorios y su longitud.")
    return s
}
const code = (f: FormData, key = "codigo") => {
    const s = txt(f, key, 40, true)
    if (!/^[A-Za-z0-9_-]+$/.test(s)) throw new LabError("Código inválido.")
    return s
}
const solicitud = (f: FormData) => { const s=txt(f,"solicitudId",36,true); if(!/^[0-9a-f-]{36}$/i.test(s))throw new LabError("Solicitud inválida.");return s }
const newCode = (prefix: string) => prefix + "-" + randomUUID().slice(0, 12)
const id = (f: FormData, key: string, optional = false) => {
    const s = txt(f, key, 12)
    if (!s && optional) return null
    const n = Number(s)
    if (!/^\d+$/.test(s) || !Number.isSafeInteger(n) || n <= 0 || n > 2147483647) throw new LabError("Identificador inválido.")
    return n
}
const unit = (f: FormData, required = true) => {
    const u = txt(f, "unidad", 8)
    if (!u && !required) return null
    if (!unidadValida(u)) throw new LabError("Elegí una unidad válida.")
    return u
}
async function lockInsumo(tx: Prisma.TransactionClient, codigo: string) {
    const r = await tx.$queryRaw<{codigo: string}[]>`SELECT "codigo" FROM "LabInsumo" WHERE "codigo" = ${codigo} FOR UPDATE`
    if (!r.length) throw new LabError("El insumo no existe.")
    return tx.labInsumo.findUniqueOrThrow({ where: { codigo } })
}
async function ajustar(tx: Prisma.TransactionClient, insumo: Awaited<ReturnType<typeof lockInsumo>>, tipo: string, cantidad: Prisma.Decimal, motivo: string, actor: Actor, compraId?: number, solicitudId?:string) {
    if (!insumo.unidad || !insumo.activo) throw new LabError("Confirmá la unidad y activá el insumo primero.")
    cantidadValida(insumo.unidad, cantidad)
    const saldo = calcularMovimiento(insumo.stock, tipo, cantidad)
    await tx.labInsumo.update({ where: { codigo: insumo.codigo }, data: { stock: saldo } })
    await tx.labMovimiento.create({ data: { insumoCodigo: insumo.codigo, tipo, cantidad, saldoAnterior: insumo.stock, saldo,
        unidad: insumo.unidad, motivo, actorId: actor.id, actorNombre: actor.nombre, compraId, solicitudId } })
}
async function lockFormula(tx: Prisma.TransactionClient, codigo: string) {
    const r = await tx.$queryRaw<{codigo: string}[]>`SELECT "codigo" FROM "LabFormula" WHERE "codigo" = ${codigo} FOR UPDATE`
    if (!r.length) throw new LabError("La fórmula no existe.")
    return tx.labFormula.findUniqueOrThrow({where:{codigo}})
}
export async function ejecutarOperacion(f: FormData, actor: Actor) {
    switch (txt(f, "accion", 50, true)) {
        case "guardar-ficha": return guardarFicha(f.get("ficha"))
        case "alta-insumo": {
            const i=await prisma.$transaction(tx=>altaInsumo(tx,f,actor,f.get("primera")==="si"))
            return {vista:"inventario",q:i.nombre}
        }
        case "compra-unitaria": {
            const codigo=code(f)
            await prisma.$transaction(async tx=>registrarCompra(tx,f,actor,await lockInsumo(tx,codigo)))
            return
        }
        case "crear-insumo":
        case "editar-insumo": {
            const nuevo = f.get("accion") === "crear-insumo"
            const nombre = txt(f, "nombre", 300, true), tipo = txt(f, "tipo", 40, true)
            if (!(TIPOS as readonly string[]).includes(tipo)) throw new LabError("Tipo inválido.")
            const unidad = unit(f, false), minimo = numero(f.get("minimo"), "stock mínimo", {optional:true})
            const manual=numero(f.has("costoManualPrecio")?f.get("costoManualPrecio"):f.get("costoManual"),"precio de referencia",{optional:true,scale:8})
            const costoManual=manual&&f.has("costoManualPrecio")&&unidad?manual.div(factorPrecio(unidad)).toDecimalPlaces(8):manual
            if (!unidad && (minimo != null || costoManual != null)) throw new LabError("Confirmá la unidad antes de ingresar el mínimo o costo.")
            if (unidad && minimo != null) cantidadValida(unidad, minimo)
            const densidad=unidad&&unidad!=="u"?numero(f.get("densidad"),"densidad",{optional:true,positive:true}):null
            if(tipo==="ENVASE"&&unidad!=="u")throw new LabError("Los envases se controlan por unidades.")
            const data = {nombre, tipo, unidad, minimo, costoManual, densidad, nombreClave:nombreClave(nombre), articulo:txt(f,"articulo",300)||null,nombreComercial:txt(f,"nombreComercial",300)||null,notas: txt(f,"notas",2000)||null, activo: f.get("activo") !== "no"}
            if (nuevo) {
                const codigo = txt(f, "codigo", 40) ? code(f) : newCode("I")
                await prisma.$transaction(async tx=>{await asegurarNombre(tx,nombre);await tx.labInsumo.create({data:{codigo,...data,busqueda:busquedaInsumo({...data,codigo}),costoUnitario:costoManual}})})
                return {vista:"inventario",codigo}
            } else await prisma.$transaction(async tx => {
                const codigo = code(f), actual = await lockInsumo(tx, codigo)
                if (actual.unidad && actual.unidad !== unidad && (actual.stock != null || actual.costoUnitario != null ||
                    await tx.labCompra.count({where:{insumoCodigo:codigo,historica:false}}) || await tx.labComponente.count({where:{insumoCodigo:codigo,validado:true}}) ||
                    await tx.labEnvasePieza.count({where:{insumoCodigo:codigo,validado:true}}))) {
                    throw new LabError("La unidad ya se usa en stock, compras, costos o fichas validadas; no puede cambiarse.")
                }
                if(actual.nombreClave!==data.nombreClave)await asegurarNombre(tx,nombre,codigo)
                await tx.labInsumo.update({where:{codigo},data:{...data,busqueda:busquedaInsumo({...data,codigo})}})
                await actualizarCosto(tx,codigo,costoManual,unidad)
                if((actual.densidad?.toString()??null)!==(densidad?.toString()??null)){
                    const relacionados=await tx.labComponente.findMany({where:{insumoCodigo:codigo,validado:true,OR:[{unidadIngresada:"%"},{unidadIngresada:{in:["g","ml"],not:unidad??""}}]},select:{id:true,formulaCodigo:true}})
                    if(relacionados.length)await tx.labComponente.updateMany({where:{id:{in:relacionados.map(c=>c.id)}},data:{validado:false}})
                }

            })
            return
        }
        case "movimiento": {
            const codigo = code(f), tipo = txt(f,"tipoMovimiento",20,true), cantidad = numero(f.get("cantidad"),"cantidad")!
            const motivo = txt(f,"motivo",400,true), solicitudId=solicitud(f)
            await prisma.$transaction(async tx => {
                const insumo = await lockInsumo(tx,codigo)
                // Counts from stale screens must not overwrite another partner's movements.
                if (tipo === "CONTEO" && insumo.actualizadoEn.toISOString() !== txt(f,"stockVersion",50)) throw new LabError("El stock cambió desde que abriste la pantalla. Actualizala antes de contar.")
                await ajustar(tx,insumo,tipo,cantidad,motivo,actor,undefined,solicitudId)
            })
            return
        }
        case "crear-proveedor":
        case "editar-proveedor": {
            const nombre = txt(f,"nombre",200,true), email = txt(f,"email",200)
            if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new LabError("Correo inválido.")
            const data = {nombre,clave:claveProveedor(nombre),contacto:txt(f,"contacto",200)||null,telefono:txt(f,"telefono",100)||null,email:email||null,notas:txt(f,"notas",2000)||null,activo:f.get("activo")!=="no"}
            if(f.get("accion")==="crear-proveedor") {const p=await prisma.labProveedor.create({data});return {vista:"proveedores",codigo:String(p.id)}}
            else await prisma.labProveedor.update({where:{id:id(f,"id")!},data})
            return
        }
        case "compra": {
            const codigo = code(f), cantidad = numero(f.get("cantidad"),"cantidad comprada",{positive:true})!, importe = numero(f.get("importe"),"importe final",{scale:2})!
            const fechaTexto = txt(f,"fecha",10,true), fecha = new Date(fechaTexto+"T00:00:00Z")
            if(!/^\d{4}-\d{2}-\d{2}$/.test(fechaTexto)||!Number.isFinite(+fecha)||fecha.toISOString().slice(0,10)!==fechaTexto) throw new LabError("Fecha inválida.")
            const proveedorId = id(f,"proveedorId",true), solicitudId=solicitud(f)
            await prisma.$transaction(async tx=>{
                const insumo = await lockInsumo(tx,codigo)
                if(!insumo.unidad || !insumo.activo) throw new LabError("Confirmá la unidad y activá el insumo primero.")
                cantidadValida(insumo.unidad,cantidad)
                precioUnitario(importe,cantidad) // validates
                if(proveedorId && !await tx.labProveedor.findFirst({where:{id:proveedorId,activo:true},select:{id:true}})) throw new LabError("El proveedor no está disponible.")
                const compra = await tx.labCompra.create({data:{insumoCodigo:codigo,proveedorId,fecha,cantidad,unidad:insumo.unidad,importe,notas:txt(f,"notas",1000)||null,actorId:actor.id,solicitudId}})
                if(f.get("ingresarStock")==="si") await ajustar(tx,insumo,"ENTRADA",cantidad,"Recepción de compra",actor,compra.id)
                await actualizarCosto(tx,codigo,insumo.costoManual,insumo.unidad)
            })
            return
        }
        case "crear-formula":
        case "editar-formula": {
            const nombre=txt(f,"nombre",300,true), lote=numero(f.get("lote"),"cantidad de referencia",{positive:true,optional:true}), unidad=unit(f,false)
            if(lote&&unidad)cantidadValida(unidad,lote)
            if((lote==null)!==(unidad==null)) throw new LabError("Completá cantidad y unidad juntas.")
            const esperados=numero(f.get("esperados"),"componentes esperados",{scale:0,optional:true})
            if(esperados?.gt(500)) throw new LabError("Demasiados componentes.")
            const data={nombre,lote,unidad,esperados:esperados?.toNumber()??null,notas:txt(f,"notas",2000)||null,revisada:false}
            if(f.get("accion")==="crear-formula") {const formula=await prisma.labFormula.create({data:{...data,codigo:txt(f,"codigo",40)?code(f):newCode("F")}});return {vista:"formulas",codigo:formula.codigo}}
            else await prisma.$transaction(async tx=>{
                const codigo=code(f), actual=await lockFormula(tx,codigo)
                if((actual.lote?.toString()!==lote?.toString()||actual.unidad!==unidad)&&await tx.labComponente.count({where:{formulaCodigo:codigo,validado:true}})) {
                    // Quantities explicitly confirmed for the old batch are no longer valid.
                    await tx.labComponente.updateMany({where:{formulaCodigo:codigo,validado:true},data:{validado:false}})
                }
                await tx.labFormula.update({where:{codigo},data})
                await tx.labPresentacion.updateMany({where:{formulaCodigo:codigo},data:{revisada:false}})
            })
            return
        }
        case "componente": {
            const formulaCodigo=code(f,"formulaCodigo"), insumoCodigo=code(f,"insumoCodigo"), componenteId=id(f,"componenteId",true)
            const cantidad=numero(f.get("cantidad"),"cantidad para el lote",{positive:true})!
            await prisma.$transaction(async tx=>{
                await lockFormula(tx,formulaCodigo)
                const insumo=await lockInsumo(tx,insumoCodigo)
                if(!insumo.unidad||!insumo.activo) throw new LabError("El insumo debe estar activo y tener unidad confirmada.")
                cantidadValida(insumo.unidad,cantidad)
                const data={insumoCodigo,cantidad,unidad:insumo.unidad,validado:true,notas:txt(f,"notas",1000)||null}
                if(componenteId){
                    const r=await tx.labComponente.updateMany({where:{id:componenteId,formulaCodigo,tipo:"Insumo"},data})
                    if(r.count!==1) throw new LabError("El componente no existe.")
                }else await tx.labComponente.create({data:{formulaCodigo,...data}})
                await tx.labFormula.update({where:{codigo:formulaCodigo},data:{revisada:false}})
                await tx.labPresentacion.updateMany({where:{formulaCodigo},data:{revisada:false}})
            })
            return
        }
        case "quitar-componente": {
            const formulaCodigo=code(f,"formulaCodigo"), componenteId=id(f,"componenteId")!
            await prisma.$transaction(async tx=>{
                await lockFormula(tx,formulaCodigo)
                const r=await tx.labComponente.deleteMany({where:{id:componenteId,formulaCodigo,tipo:"Insumo",origen:{equals:Prisma.DbNull}}})
                if(r.count!==1) throw new LabError("Las líneas originales se conservan; solo podés quitar líneas agregadas manualmente.")
                await tx.labFormula.update({where:{codigo:formulaCodigo},data:{revisada:false}})
                await tx.labPresentacion.updateMany({where:{formulaCodigo},data:{revisada:false}})
            })
            return
        }
        case "revisar-formula": {
            const codigo=code(f)
            await prisma.$transaction(async tx=>{
                const formula=await lockFormula(tx,codigo)
                const comp=await tx.labComponente.findMany({where:{formulaCodigo:codigo,tipo:"Insumo"},include:{insumo:{select:{unidad:true,activo:true}}}})
                if(!formula.lote?.gt(0)||!unidadValida(formula.unidad)||!comp.length||comp.length!==formula.esperados||comp.some(c=>!c.validado||!c.cantidad?.gt(0)||!c.insumo?.activo||c.unidad!==c.insumo.unidad)) throw new LabError("Confirmá el lote y todas las cantidades; la cantidad de componentes debe coincidir con los esperados.")
                if(f.get("confirmar")!=="si") throw new LabError("Confirmá la revisión de cantidades de referencia.")
                await tx.labFormula.update({where:{codigo},data:{revisada:true}})
            })
            return
        }
        case "guardar-envase": {
            const codigo=txt(f,"codigo",40)?code(f):newCode("E")
            const nombre=txt(f,"nombre",300,true), notas=txt(f,"notas",1000)||null
            if(f.get("nuevo")==="si") {await prisma.labEnvase.create({data:{codigo,nombre,notas}});return {vista:"envases",codigo}}
            else await prisma.labEnvase.update({where:{codigo},data:{nombre,notas,revisado:false}})
            return
        }
        case "pieza-envase": {
            const envaseCodigo=code(f,"envaseCodigo"), insumoCodigo=code(f,"insumoCodigo"), piezaId=id(f,"piezaId",true)
            const cantidad=numero(f.get("cantidad"),"unidades",{positive:true,scale:0})!
            await prisma.$transaction(async tx=>{
                const [envase]=await tx.$queryRaw<{codigo:string}[]>`SELECT "codigo" FROM "LabEnvase" WHERE "codigo"=${envaseCodigo} FOR UPDATE`
                if(!envase) throw new LabError("Envase inexistente.")
                const insumo=await lockInsumo(tx,insumoCodigo)
                if(insumo.unidad!=="u"||!insumo.activo) throw new LabError("La pieza debe ser un insumo activo contado por unidades.")
                const data={insumoCodigo,cantidad,validado:true}
                if(piezaId){const r=await tx.labEnvasePieza.updateMany({where:{id:piezaId,envaseCodigo},data});if(r.count!==1)throw new LabError("Pieza inexistente.")}
                else await tx.labEnvasePieza.create({data:{envaseCodigo,...data}})
                await tx.labEnvase.update({where:{codigo:envaseCodigo},data:{revisado:false}})
            })
            return
        }
        case "quitar-pieza": {
            const codigo=code(f,"envaseCodigo"), piezaId=id(f,"piezaId")!
            if(f.get("confirmar")!=="si")throw new LabError("Confirmá que querés quitar la pieza.")
            await prisma.$transaction(async tx=>{
                const [envase]=await tx.$queryRaw<{codigo:string}[]>`SELECT "codigo" FROM "LabEnvase" WHERE "codigo"=${codigo} FOR UPDATE`
                if(!envase)throw new LabError("Envase inexistente.")
                const r=await tx.labEnvasePieza.deleteMany({where:{id:piezaId,envaseCodigo:codigo}})
                if(r.count!==1)throw new LabError("Pieza inexistente.")
                await tx.labEnvase.update({where:{codigo},data:{revisado:false}})
            })
            return
        }
        case "revisar-envase": {
            const codigo=code(f), extraConfirmado=numero(f.get("extraConfirmado"),"cargos extra por conjunto",{scale:2})!
            if(f.get("confirmar")!=="si") throw new LabError("Confirmá la lista completa de piezas y cargos extra.")
            await prisma.$transaction(async tx=>{
                const [envase]=await tx.$queryRaw<{codigo:string}[]>`SELECT "codigo" FROM "LabEnvase" WHERE "codigo"=${codigo} FOR UPDATE`
                if(!envase)throw new LabError("Envase inexistente.")
                const piezas=await tx.labEnvasePieza.findMany({where:{envaseCodigo:codigo},include:{insumo:{select:{activo:true,unidad:true}}}})
                if(!piezas.length||piezas.some(p=>!p.validado||!p.insumo.activo||p.insumo.unidad!=="u"))throw new LabError("Confirmá todas las piezas primero.")
                await tx.labEnvase.update({where:{codigo},data:{extraConfirmado,revisado:true}})
            })
            return
        }
        case "guardar-presentacion": {
            const codigo=txt(f,"codigo",40)?code(f):newCode("P")
            const nombre=txt(f,"nombre",300,true), variante=txt(f,"variante",200)||null, cantidad=numero(f.get("cantidad"),"cantidad final",{positive:true,optional:true}), unidad=unit(f,false)
            if(cantidad&&unidad)cantidadValida(unidad,cantidad)
            if((cantidad==null)!==(unidad==null)) throw new LabError("Completá cantidad y unidad juntas.")
            const formulaCodigo=txt(f,"formulaCodigo",40)||null, envaseCodigo=txt(f,"envaseCodigo",40)||null
            const data={nombre,variante,cantidad,unidad,formulaCodigo,envaseCodigo,revisada:false,notas:txt(f,"notas",2000)||null}
            if(f.get("nuevo")==="si") {await prisma.labPresentacion.create({data:{codigo,...data}});return {vista:"presentaciones",codigo}}
            else await prisma.labPresentacion.update({where:{codigo},data})
            return
        }
        case "revisar-presentacion": {
            const codigo=code(f)
            if(f.get("confirmar")!=="si")throw new LabError("Confirmá que el prorrateo y el conjunto de envases son correctos.")
            await prisma.$transaction(async tx=>{
                const [fila]=await tx.$queryRaw<{codigo:string}[]>`SELECT "codigo" FROM "LabPresentacion" WHERE "codigo"=${codigo} FOR UPDATE`
                if(!fila)throw new LabError("Ficha inexistente.")
                const p=await tx.labPresentacion.findUniqueOrThrow({where:{codigo},include:{formula:{select:{lote:true,unidad:true}},envase:{select:{codigo:true}},componentesKit:{select:{id:true}}}})
                if(p.componentesKit.length||!p.cantidad?.gt(0)||!p.formula?.lote?.gt(0)||p.unidad!==p.formula.unidad||!p.envase)throw new LabError("Completá fórmula, tamaño y envase. Las unidades deben coincidir; los kits quedan para revisión.")
                await tx.labPresentacion.update({where:{codigo},data:{revisada:true}})
            })
            return
        }
        case "vincular-presentacion": {
            const codigo=code(f), productoId=id(f,"productoId",true), presentacionId=id(f,"presentacionId",true)
            if(!productoId && presentacionId) throw new LabError("Elegí un producto.")
            await prisma.$transaction(async tx=>{
                if(productoId){
                    const producto=await tx.producto.findUnique({where:{id:productoId},select:{id:true,presentaciones:{select:{id:true}}}})
                    if(!producto) throw new LabError("El producto no existe.")
                    if(presentacionId ? !producto.presentaciones.some(p=>p.id===presentacionId) : producto.presentaciones.length>0) throw new LabError("Seleccioná una presentación de ese producto.")
                }
                await tx.labPresentacion.update({where:{codigo},data:{productoId,presentacionId,vinculoTipo:productoId?(presentacionId?"VARIANTE":"BASE"):null}})
            })
            return
        }
        default: throw new LabError("Operación no válida.")
    }
}
