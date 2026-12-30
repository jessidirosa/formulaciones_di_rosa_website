import {Prisma} from "@prisma/client"
import prisma from "@/lib/prisma"
import {estadoStock,TIPOS_LABEL,precioUnitario} from "@/lib/laboratorio/calculos"
import FormularioLab from "./FormularioLab"
import {campo,boton} from "./estilos"
import {Activo,Campo,fechaLab,Fila,Filtros,hrefLab,Lista,Notas,Numero,numeroLab,dineroLab,Paginador,Panel,Texto,Tipo,Unidad,Vacio} from "./Elementos"
import Link from "next/link"
import InventarioListado from "./InventarioListado"
import CompraInsumo from "./CompraInsumo"
import {normalizarInsumo} from "@/lib/laboratorio/busqueda-insumos"
import {factorPrecio,etiquetaPrecio,precioComparable} from "@/lib/laboratorio/entradas"

const unidadCosto=(v:{toString():string}|null)=>v==null?"—":Number(v.toString()).toLocaleString("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:8})
export async function Inventario({q,filtro,pagina,codigo,nuevo,tipo}:{q:string;filtro:string;pagina:number;codigo:string;nuevo:boolean;tipo:string}){
    if(codigo||nuevo)return <DetalleInsumo codigo={codigo} nuevo={nuevo}/>
    const terms=normalizarInsumo(q).split(" ").filter(Boolean)
    const match:Prisma.LabInsumoWhereInput=terms.length?{AND:terms.map(t=>({busqueda:{contains:t}}))}:{}
    const where:Prisma.LabInsumoWhereInput={AND:[match],activo:filtro!=="archivados"}
    if(filtro==="sin-contar")where.stock=null
    if(filtro==="sin-costo")where.costoUnitario=null
    if(filtro==="faltantes"){where.stock={not:null};where.OR=[{stock:0},{stock:{lte:prisma.labInsumo.fields.minimo}}]}
    if(tipo==="envases")where.tipo="ENVASE"
    if(tipo==="materias")where.tipo={in:["MATERIA_PRIMA","EXCIPIENTE"]}
    const [total,items,activos,faltantes,sinContar,coinciden,proveedores]=await Promise.all([prisma.labInsumo.count({where}),prisma.labInsumo.findMany({where,orderBy:[{nombre:"asc"},{codigo:"asc"}],skip:(pagina-1)*40,take:40,select:{codigo:true,nombre:true,articulo:true,nombreComercial:true,tipo:true,unidad:true,stock:true,minimo:true,costoUnitario:true,referenciaExcel:true}}),prisma.labInsumo.count({where:{activo:true}}),prisma.labInsumo.count({where:{activo:true,stock:{not:null},OR:[{stock:0},{stock:{lte:prisma.labInsumo.fields.minimo}}]}}),prisma.labInsumo.count({where:{activo:true,stock:null}}),q?prisma.labInsumo.count({where:match}):Promise.resolve(0),prisma.labProveedor.findMany({where:{activo:true},select:{nombre:true},orderBy:{nombre:"asc"}})])
    return <>
        <div className="grid grid-cols-3 gap-2 sm:gap-3">{[{label:"Insumos",numero:activos,filtro:undefined},{label:"Faltantes",numero:faltantes,filtro:"faltantes"},{label:"Sin contar",numero:sinContar,filtro:"sin-contar"}].map(k=><Link prefetch={false} href={hrefLab("inventario",{filtro:k.filtro})} key={k.label} className="rounded-xl border bg-white p-3 hover:bg-[#F5F5F0]"><p className="text-xs sm:text-sm text-gray-600">{k.label}</p><p className="text-2xl font-bold text-[#4A5D45]">{k.numero}</p></Link>)}</div>
        <InventarioListado q={q} filtro={filtro} tipo={tipo} coinciden={coinciden} proveedores={proveedores.map(p=>p.nombre)} items={items.map(i=>({codigo:i.codigo,nombre:i.nombre,tipo:i.tipo,unidad:i.unidad,articulo:i.articulo,nombreComercial:i.nombreComercial,stock:i.stock?.toString()??null,saldo:i.stock==null?"Sin contar":numeroLab(i.stock)+" "+i.unidad,estado:estadoStock(i),costo:i.costoUnitario!=null?"Cotizar / "+etiquetaPrecio(i.unidad)+": "+dineroLab(i.costoUnitario.mul(factorPrecio(i.unidad!)))+" (final)":i.referenciaExcel!=null?"Referencia Excel: "+dineroLab(i.referenciaExcel)+" · por confirmar":"Costo pendiente"}))}/>
        <div className="flex flex-wrap justify-between text-sm text-gray-600"><span>{total} registros · Página {pagina} de {Math.max(1,Math.ceil(total/40))}</span><div className="flex gap-3">{pagina>1&&<Link prefetch={false} href={hrefLab("inventario",{q,filtro,tipo,pagina:String(pagina-1)})}>Anterior</Link>}{pagina*40<total&&<Link prefetch={false} href={hrefLab("inventario",{q,filtro,tipo,pagina:String(pagina+1)})}>Siguiente</Link>}</div></div>
    </>
}
async function DetalleInsumo({codigo,nuevo}:{codigo:string;nuevo:boolean}){
    const item=nuevo?null:await prisma.labInsumo.findUnique({where:{codigo}})
    if(!nuevo&&!item)return <Vacio texto="No se encontró el insumo."/>
    const [proveedores,compras,movimientos]=item?await Promise.all([
        prisma.labProveedor.findMany({where:{activo:true},select:{id:true,nombre:true},orderBy:{nombre:"asc"}}),
        prisma.labCompra.findMany({where:{insumoCodigo:codigo},orderBy:[{fecha:"desc"},{id:"desc"}],include:{proveedor:{select:{nombre:true}},movimiento:{select:{id:true}}}}),
        prisma.labMovimiento.findMany({where:{insumoCodigo:codigo},orderBy:{id:"desc"},take:30})
    ]):[[],[],[]]
    const comparables=compras.map(c=>({c,precio:precioComparable(c,item?.unidad??null)})).filter(x=>x.precio!=null)
    const porProveedor=new Map<string,{ultimo:NonNullable<typeof comparables[number]["precio"]>;minimo:NonNullable<typeof comparables[number]["precio"]>}>()
    let min:NonNullable<typeof comparables[number]["precio"]>|null=null
    for(const {c,precio} of comparables){if(!precio)continue;if(!min||precio.lt(min))min=precio;if(c.proveedor){const actual=porProveedor.get(c.proveedor.nombre);if(!actual)porProveedor.set(c.proveedor.nombre,{ultimo:precio,minimo:precio});else if(precio.lt(actual.minimo))actual.minimo=precio}}
    const ranking=[...porProveedor.entries()].sort((a,b)=>a[1].ultimo.comparedTo(b[1].ultimo))
    return <>
        <Link className="text-sm underline" href={hrefLab("inventario")} prefetch={false}>← Volver a inventario</Link>
        <h2 className="text-xl sm:text-2xl font-bold text-[#3A4031] break-words">{item?.nombre??"Nuevo insumo"} {item&&<span className="text-sm font-normal text-gray-600">{item.codigo}</span>}</h2>
        {item&&<div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{[["Stock actual",item.stock==null?"Sin contar":numeroLab(item.stock)+" "+item.unidad],["Aviso de reposición",numeroLab(item.minimo)],["Cotizar por "+etiquetaPrecio(item.unidad),item.costoUnitario?dineroLab(item.costoUnitario.mul(factorPrecio(item.unidad!))):"Pendiente"]].map(([l,v])=><div key={l} className="rounded-xl border bg-white p-4"><p className="text-sm text-gray-600">{l}</p><p className="text-lg font-bold text-[#4A5D45] break-words">{v}</p></div>)}</div>}
        <div className="grid lg:grid-cols-2 gap-4 items-start">
            <Panel titulo="Datos del insumo">
                <FormularioLab accion={item?"editar-insumo":"crear-insumo"} submit={item?"Guardar datos":"Crear insumo"}>
                    {item?<input type="hidden" name="codigo" value={codigo}/>:<Texto name="codigo" label="Código (opcional, se genera si queda vacío)" max={40}/>}
                    <Texto name="nombre" label="Nombre" valor={item?.nombre} required/><div className="grid sm:grid-cols-2 gap-3"><Texto name="articulo" label="Artículo (envases)" valor={item?.articulo}/><Texto name="nombreComercial" label="Nombre comercial (envases)" valor={item?.nombreComercial}/></div>
                    <div className="grid sm:grid-cols-2 gap-3"><Tipo valor={item?.tipo}/><Unidad valor={item?.unidad}/><Numero name="minimo" label="Avisarme cuando queden…" valor={item?.minimo}/><Numero name="costoManualPrecio" label={"Referencia manual por "+etiquetaPrecio(item?.unidad??null)+" (final ARS)"} valor={item?.costoManual?.mul(factorPrecio(item.unidad!))} step="0.00000001"/><Numero name="densidad" label="Densidad (g/ml, opcional)" valor={item?.densidad}/></div>
                    <p className="text-xs text-gray-600">El costo para cotizar es el mayor precio final comparable de las compras y la referencia manual. Confirmá primero la unidad de control.</p>
                    {item?.referenciaExcel!=null&&<p className="text-sm rounded-lg bg-amber-50 p-3 text-amber-900">Referencia del Excel: {unidadCosto(item.referenciaExcel)} (precio registrado). Cantidad de compra original: {numeroLab(item.cantidadExcel)}; verificá su unidad.</p>}
                    <Activo valor={item?.activo}/><Notas valor={item?.notas}/>
                </FormularioLab>
            </Panel>
            {item&&<div className="space-y-4">
                <Panel titulo="Registrar movimiento">
                    {!item.unidad||!item.activo?<p className="text-sm text-amber-800">Confirmá la unidad y mantené el insumo activo para registrar stock.</p>:<FormularioLab accion="movimiento" submit="Registrar movimiento" key={item.stock?.toString()??"sin-stock"}>
                        <input type="hidden" name="codigo" value={codigo}/><input type="hidden" name="stockVersion" value={item.actualizadoEn.toISOString()}/>
                        <Campo label="Movimiento"><select name="tipoMovimiento" className={campo}><option value="CONTEO">Conteo físico (stock total actual)</option>{item.stock!=null&&<><option value="ENTRADA">Entrada manual</option><option value="SALIDA">Salida / consumo</option></>}</select></Campo>
                        <Numero name="cantidad" label={`Cantidad en ${item.unidad}`} required step={item.unidad==="u"?"1":undefined}/>
                        <Texto name="motivo" label="Motivo / referencia" max={400} required/>
                    </FormularioLab>}
                </Panel>
                <Panel titulo="Registrar compra">
                    {!item.activo?<p className="text-sm text-amber-800">Activá el insumo primero.</p>:<CompraInsumo item={{codigo:item.codigo,nombre:item.nombre,tipo:item.tipo,unidad:item.unidad,stock:item.stock?.toString()??null}} proveedores={proveedores.map(p=>p.nombre)}/>}
                </Panel>
            </div>}
        </div>
        {item&&<div className="grid lg:grid-cols-2 gap-4 items-start">
            <Panel titulo="Historial de stock · últimos 30">{movimientos.length?<Lista>{movimientos.map(m=><div key={m.id} className="p-3 text-sm break-words"><div className="flex justify-between gap-2"><strong>{m.tipo==="CONTEO"?"Conteo físico":m.tipo==="ENTRADA"?"Entrada":"Salida"} · {numeroLab(m.cantidad)} {m.unidad}</strong><span>{m.creadoEn.toLocaleString("es-AR",{timeZone:"America/Argentina/Buenos_Aires",dateStyle:"short",timeStyle:"short"})}</span></div><p className="text-gray-600">Saldo: {numeroLab(m.saldoAnterior)} → {numeroLab(m.saldo)} · {m.actorNombre}</p><p>{m.motivo}</p></div>)}</Lista>:<Vacio texto="Todavía no hay movimientos."/>}</Panel>
            <Panel titulo="Comparar proveedores">{ranking.length?<><p className="text-sm">Menor último precio registrado: <strong>{ranking[0][0]} · {dineroLab(ranking[0][1].ultimo)}</strong> (no garantiza vigencia).</p><p className="text-sm">Mínimo histórico: {dineroLab(min)} · Último precio comparable: {dineroLab(comparables[0]?.precio)}</p><Lista>{ranking.map(([nombre,p])=><div key={nombre} className="p-3 text-sm"><strong>{nombre}</strong><p>Último: {dineroLab(p.ultimo)} · Mínimo: {dineroLab(p.minimo)}</p></div>)}</Lista></>:<Vacio texto="Sin precios comparables con proveedor identificado."/>}</Panel>
            <Panel titulo={"Compras · "+compras.length+" registros"}>{compras.length?<Lista>{compras.map(c=><div key={c.id} className="p-3 text-sm break-words"><div className="flex justify-between gap-2"><strong>{c.proveedor?.nombre??"Sin proveedor identificado"}</strong><span>{c.precioFinal!=null?dineroLab(c.precioFinal):dineroLab(c.importe)}</span></div><p className="text-gray-600">{fechaLab(c.fecha)} · {numeroLab(c.cantidad)} {c.unidad??"unidad de referencia"} {c.historica?"· Histórica (sin stock)":c.movimiento?"· Sumó al stock":"· Solo historial"}</p>{!c.historica&&c.cantidad&&c.importe!=null&&<p>Por {c.unidad}: {unidadCosto(precioUnitario(c.importe!,c.cantidad))}</p>}{c.precioNeto!=null&&<p>Precio por {c.unidadPrecio??etiquetaPrecio(item.unidad)} antes de impuestos: {dineroLab(c.precioNeto)} · final: {dineroLab(c.precioFinal)}{c.iva!=null?" · IVA "+numeroLab(c.iva)+"%":""}</p>}{c.notas&&<p>{c.notas}</p>}</div>)}</Lista>:<Vacio texto="Todavía no hay compras."/>}</Panel>
        </div>}
    </>
}
