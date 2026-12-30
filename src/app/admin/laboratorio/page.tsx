import Link from "next/link"
import prisma from "@/lib/prisma"
import {exigirAdminLaboratorio,laboratorioDisponible} from "@/lib/laboratorio/acceso"
import {Inventario} from "@/components/admin/laboratorio/Inventario"
import {Planificacion} from "@/components/admin/laboratorio/Planificacion"
import {Proveedores} from "@/components/admin/laboratorio/Proveedores"
import {Preparados} from "@/components/admin/laboratorio/Preparados"
import {Formulas} from "@/components/admin/laboratorio/Formulas"
import {Envases} from "@/components/admin/laboratorio/Envases"
import {Presentaciones} from "@/components/admin/laboratorio/Presentaciones"
import ImportarLab from "@/components/admin/laboratorio/ImportarLab"
import {hrefLab,Panel} from "@/components/admin/laboratorio/Elementos"
const vistas=[["inventario","Inventario"],["proveedores","Proveedores"],["preparados","Preparados y costos"],["planificacion","Planificación"],["importar","Importar Excel"]] as const
export default async function Laboratorio({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
    await exigirAdminLaboratorio()
    if(!await laboratorioDisponible())return null
    const r=await searchParams
    const vista=(vistas.some(([v])=>v===r.vista)||["formulas","envases","presentaciones"].includes(r.vista??""))?r.vista!:"inventario"
    const string=(v:unknown,max:number)=>typeof v==="string"?v.trim().slice(0,max):""
    const q=string(r.q,100),filtro=string(r.filtro,40),codigo=string(r.codigo,40),nuevo=r.nuevo==="1"
    const pagina=typeof r.pagina==="string"&&/^\d+$/.test(r.pagina)?Math.max(1,Math.min(1000,Number(r.pagina))):1
    const props={q,filtro,codigo,nuevo,pagina,tipo:string(r.tipo,20)}
    return <>
        <nav aria-label="Módulos del laboratorio" className="flex flex-wrap gap-1 p-1 bg-white border rounded-xl w-fit">{vistas.map(([v,label])=><Link href={hrefLab(v)} prefetch={false} key={v} aria-current={v===vista?"page":undefined} className={"px-3 py-2 rounded-lg text-sm font-semibold "+(v===vista?"bg-[#4A5D45] text-white":"text-[#4A5D45] hover:bg-gray-50")}>{label}</Link>)}</nav>
        {vista==="inventario"?<Inventario {...props}/>:vista==="proveedores"?<Proveedores {...props}/>:vista==="preparados"?<Preparados {...props}/>:vista==="planificacion"?<Planificacion incluirEspera={r.espera==="1"}/>:vista==="formulas"?<Formulas {...props}/>:vista==="envases"?<Envases {...props}/>:vista==="presentaciones"?<Presentaciones {...props}/>:<Importar/>}
    </>
}
async function Importar(){
    const [importacion,insumos,proveedores,formulas,envases,presentaciones]=await Promise.all([prisma.labImportacion.findUnique({where:{id:1}}),prisma.labInsumo.count(),prisma.labProveedor.count(),prisma.labFormula.count(),prisma.labEnvase.count(),prisma.labPresentacion.count()])
    return <Panel titulo="Importación inicial del Excel de gestión"><p className="text-sm text-gray-600">Admite INSUMOS Y COSTOS.xlsx y Di_Rosa_Simple.xlsx. Las compras, artículos y fórmulas se importan con sus referencias originales. Las unidades y equivalencias ambiguas quedan para revisar. No importa stock supuesto ni cambia el catálogo público.</p>{importacion?<p className="text-sm text-green-800 font-semibold">Importación realizada: {importacion.archivo}. No se permite volver a cargar para evitar duplicados o sobrescrituras.</p>:insumos+proveedores+formulas+envases+presentaciones>0?<p className="text-sm text-amber-800">El módulo ya contiene datos. La carga inicial está deshabilitada para protegerlos.</p>:<ImportarLab/>}</Panel>
}
