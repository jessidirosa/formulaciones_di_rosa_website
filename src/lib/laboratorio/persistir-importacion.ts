import type { PrismaClient } from "@prisma/client"
import { LabError, dec } from "./calculos"
import { normalizarInsumo } from "./busqueda-insumos"
import { type Importacion, resumenImportacion } from "./importar"

// One transaction, scoped exclusively to the new laboratory tables.
export async function persistirImportacion(prisma:PrismaClient,data:Importacion,archivo:string,actorId:number){
    const resumen=resumenImportacion(data)
    await prisma.$transaction(async tx=>{
        await tx.$executeRaw`LOCK TABLE "LabInsumo", "LabProveedor", "LabFormula", "LabEnvase", "LabPresentacion", "LabImportacion" IN SHARE ROW EXCLUSIVE MODE`
        const existentes=await Promise.all([tx.labInsumo.count(),tx.labProveedor.count(),tx.labFormula.count(),tx.labEnvase.count(),tx.labPresentacion.count(),tx.labImportacion.count()])
        if(existentes.some(Boolean))throw new LabError("La importación inicial requiere el módulo vacío; no se sobrescriben datos.")
        const preciosEnvase=new Map<string,ReturnType<typeof dec>>()
        for(const c of data.compras)if("unidadPrecio" in c&&c.unidadPrecio==="u"&&"precioFinal" in c&&c.precioFinal!=null){
            const precio=dec(String(c.precioFinal)),actual=preciosEnvase.get(c.insumoCodigo)
            if(!actual||precio.gt(actual))preciosEnvase.set(c.insumoCodigo,precio)
        }
        await tx.labInsumo.createMany({data:data.insumos.map(i=>({...i,nombreClave:normalizarInsumo(i.nombre),busqueda:normalizarInsumo([i.nombre,i.codigo,i.articulo,i.nombreComercial].filter(Boolean).join(" ")),costoUnitario:i.unidad==="u"?(preciosEnvase.get(i.codigo)??i.costoUnitario):i.costoUnitario}))})
        await tx.labProveedor.createMany({data:data.proveedores})
        const proveedores=new Map((await tx.labProveedor.findMany({select:{id:true,clave:true}})).map(p=>[p.clave,p.id]))
        await tx.labFormula.createMany({data:data.formulas})
        await tx.labComponente.createMany({data:data.componentes})
        await tx.labCompra.createMany({data:data.compras.map(({claveProveedor,...c})=>({...c,proveedorId:claveProveedor?proveedores.get(claveProveedor):null,actorId}))})
        await tx.labEnvase.createMany({data:data.envases})
        await tx.labEnvasePieza.createMany({data:data.piezas})
        await tx.labPresentacion.createMany({data:data.presentaciones})
        await tx.labKitPieza.createMany({data:data.kits})
        await tx.labImportacion.create({data:{id:1,archivo:archivo.slice(0,255),resumen,actorId}})
    },{timeout:30000,maxWait:5000})
    return resumen
}
