import prisma from "@/lib/prisma"
import {Prisma} from "@prisma/client"
import Link from "next/link"
import FormularioLab from "./FormularioLab"
import {boton} from "./estilos"
import {Activo,dineroLab,fechaLab,Fila,Filtros,hrefLab,Lista,Notas,numeroLab,Paginador,Panel,Texto,Vacio} from "./Elementos"

export async function Proveedores({q,filtro,pagina,codigo,nuevo}:{q:string;filtro:string;pagina:number;codigo:string;nuevo:boolean}){
    if(codigo||nuevo){
        const id=Number(codigo)
        const p=nuevo||!Number.isSafeInteger(id)||id<1?null:await prisma.labProveedor.findUnique({where:{id}})
        if(!nuevo&&!p)return <Vacio texto="Proveedor inexistente."/>
        const compras=p?await prisma.labCompra.findMany({where:{proveedorId:p.id},orderBy:[{fecha:"desc"},{id:"desc"}],take:50,include:{insumo:{select:{nombre:true,codigo:true}}}}):[]
        return <>
            <Link prefetch={false} href={hrefLab("proveedores")} className="text-sm underline">← Volver a proveedores</Link>
            <div className="grid lg:grid-cols-2 gap-4 items-start"><Panel titulo={p?.nombre??"Nuevo proveedor"}><FormularioLab accion={p?"editar-proveedor":"crear-proveedor"} submit={p?"Guardar proveedor":"Crear proveedor"}>
                {p&&<input type="hidden" name="id" value={p.id}/>}<Texto label="Razón social o nombre" name="nombre" valor={p?.nombre} required max={200}/><Texto label="Contacto" name="contacto" valor={p?.contacto}/><Texto label="Teléfono" name="telefono" valor={p?.telefono} type="tel"/><Texto label="Correo" name="email" valor={p?.email} type="email"/><Activo valor={p?.activo}/><Notas valor={p?.notas}/>
            </FormularioLab></Panel>{p&&<Panel titulo="Últimas 50 compras">{compras.length?<Lista>{compras.map(c=><Fila key={c.id} href={hrefLab("inventario",{codigo:c.insumoCodigo})} titulo={c.insumo.nombre} detalle={`${fechaLab(c.fecha)} · ${numeroLab(c.cantidad)} ${c.unidad??"referencia"}${c.historica?" · Histórica":""}`} derecha={dineroLab(c.precioFinal??c.importe)}/>)}</Lista>:<Vacio texto="No hay compras registradas."/>}</Panel>}</div>
        </>
    }
    const where:Prisma.LabProveedorWhereInput={activo:filtro!=="archivados",...(q?{nombre:{contains:q,mode:"insensitive"}}:{})}
    const [total,proveedores]=await Promise.all([prisma.labProveedor.count({where}),prisma.labProveedor.findMany({where,orderBy:[{nombre:"asc"},{id:"asc"}],skip:(pagina-1)*40,take:40,select:{id:true,nombre:true,contacto:true,telefono:true,_count:{select:{compras:true}}}})])
    return <><div className="flex flex-wrap gap-2 items-center justify-between"><h2 className="font-semibold text-xl">Proveedores</h2><Link prefetch={false} href={hrefLab("proveedores",{nuevo:"1"})} className={boton}>+ Nuevo proveedor</Link></div><Filtros vista="proveedores" q={q} filtro={filtro} opciones={[{value:"archivados",label:"Archivados"}]}/><Paginador vista="proveedores" q={q} filtro={filtro} pagina={pagina} total={total}/>{proveedores.length?<Lista>{proveedores.map(p=><Fila key={p.id} href={hrefLab("proveedores",{codigo:String(p.id)})} titulo={p.nombre} detalle={[p.contacto,p.telefono].filter(Boolean).join(" · ")} derecha={p._count.compras+" compras"}/>)}</Lista>:<Vacio/>}</>
}
