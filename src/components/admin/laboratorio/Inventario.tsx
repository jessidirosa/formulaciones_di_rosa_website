import {Prisma} from "@prisma/client"
import prisma from "@/lib/prisma"
import {estadoStock,TIPOS_LABEL,precioUnitario} from "@/lib/laboratorio/calculos"
import FormularioLab from "./FormularioLab"
import {campo,boton} from "./estilos"
import {Activo,Campo,fechaLab,Fila,Filtros,hrefLab,Lista,Notas,Numero,numeroLab,dineroLab,Paginador,Panel,Texto,Tipo,Unidad,Vacio} from "./Elementos"
import Link from "next/link"

const unidadCosto=(v:{toString():string}|null)=>v==null?"—":Number(v.toString()).toLocaleString("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:8})
export async function Inventario({q,filtro,pagina,codigo,nuevo}:{q:string;filtro:string;pagina:number;codigo:string;nuevo:boolean}){
    if(codigo||nuevo)return <DetalleInsumo codigo={codigo} nuevo={nuevo}/>
    const where:Prisma.LabInsumoWhereInput={activo:filtro!=="archivados",...(q?{OR:[{codigo:{contains:q,mode:"insensitive"}},{nombre:{contains:q,mode:"insensitive"}},{articulo:{contains:q,mode:"insensitive"}},{nombreComercial:{contains:q,mode:"insensitive"}}]}:{})}
    if(filtro==="sin-contar")where.stock=null
    if(filtro==="sin-costo")where.costoUnitario=null
    if(filtro==="faltantes")where.AND=[{stock:{not:null}},{OR:[{stock:0},{stock:{lte:prisma.labInsumo.fields.minimo}}]}]
    if(filtro==="envases")where.tipo="ENVASE"
    if(filtro==="materias")where.tipo={in:["MATERIA_PRIMA","EXCIPIENTE"]}
    const [total,items,activos,faltantes,sinContar]=await Promise.all([prisma.labInsumo.count({where}),prisma.labInsumo.findMany({where,orderBy:[{nombre:"asc"},{codigo:"asc"}],skip:(pagina-1)*40,take:40,select:{codigo:true,nombre:true,articulo:true,nombreComercial:true,tipo:true,unidad:true,stock:true,minimo:true,costoUnitario:true}}),prisma.labInsumo.count({where:{activo:true}}),prisma.labInsumo.count({where:{activo:true,stock:{not:null},OR:[{stock:0},{stock:{lte:prisma.labInsumo.fields.minimo}}]}}),prisma.labInsumo.count({where:{activo:true,stock:null}})])
    return <>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold text-[#3A4031]">Inventario</h2><Link href={hrefLab("inventario",{nuevo:"1"})} prefetch={false} className={boton}>+ Nuevo insumo</Link></div>
        <div className="grid grid-cols-3 gap-2 sm:gap-3">{[{label:"Insumos activos",numero:activos,filtro:undefined},{label:"Faltantes",numero:faltantes,filtro:"faltantes"},{label:"Sin contar",numero:sinContar,filtro:"sin-contar"}].map(k=><Link prefetch={false} href={hrefLab("inventario",{filtro:k.filtro})} key={k.label} className="rounded-xl border bg-white p-3 hover:bg-[#F5F5F0]"><p className="text-xs sm:text-sm text-gray-600">{k.label}</p><p className="text-2xl font-bold text-[#4A5D45]">{k.numero}</p></Link>)}</div>
        <Filtros vista="inventario" q={q} filtro={filtro} opciones={[{value:"faltantes",label:"Lista de compra · faltantes"},{value:"sin-contar",label:"Sin contar"},{value:"sin-costo",label:"Sin costo confirmado"},{value:"envases",label:"Envases"},{value:"materias",label:"Materias primas"},{value:"archivados",label:"Archivados"}]}/>
        <Paginador vista="inventario" q={q} filtro={filtro} pagina={pagina} total={total}/>
        {items.length?<Lista>{items.map(i=><Fila key={i.codigo} href={hrefLab("inventario",{codigo:i.codigo})} titulo={i.nombre} detalle={<>{i.codigo}{i.articulo&&" · Art. "+i.articulo}{i.nombreComercial&&" · "+i.nombreComercial} · {TIPOS_LABEL[i.tipo]??i.tipo} · Costo/u: {unidadCosto(i.costoUnitario)}</>} derecha={<><p className="font-semibold">{i.stock==null?"Sin contar":numeroLab(i.stock)+" "+i.unidad}</p><p className={estadoStock(i)==="Disponible"?"text-green-700":"text-amber-800"}>{estadoStock(i)}</p>{filtro==="faltantes"&&i.minimo&&i.stock&&i.minimo.gt(i.stock)&&<p className="text-xs text-gray-600">Faltan {numeroLab(i.minimo.minus(i.stock))} {i.unidad} para el mínimo</p>}</>}/>)}</Lista>:<Vacio/>}
        <p className="text-xs text-gray-600">La lista de compra incluye stock agotado o igual/inferior al mínimo. Los insumos aún no contados aparecen en un filtro separado.</p>
    </>
}
async function DetalleInsumo({codigo,nuevo}:{codigo:string;nuevo:boolean}){
    const item=nuevo?null:await prisma.labInsumo.findUnique({where:{codigo}})
    if(!nuevo&&!item)return <Vacio texto="No se encontró el insumo."/>
    const [proveedores,compras,movimientos]=item?await Promise.all([
        prisma.labProveedor.findMany({where:{activo:true},select:{id:true,nombre:true},orderBy:{nombre:"asc"}}),
        prisma.labCompra.findMany({where:{insumoCodigo:codigo},orderBy:[{fecha:"desc"},{id:"desc"}],take:40,include:{proveedor:{select:{nombre:true}}}}),
        prisma.labMovimiento.findMany({where:{insumoCodigo:codigo},orderBy:{id:"desc"},take:30})
    ]):[[],[],[]]
    return <>
        <Link className="text-sm underline" href={hrefLab("inventario")} prefetch={false}>← Volver a inventario</Link>
        <h2 className="text-xl sm:text-2xl font-bold text-[#3A4031] break-words">{item?.nombre??"Nuevo insumo"} {item&&<span className="text-sm font-normal text-gray-600">{item.codigo}</span>}</h2>
        {item&&<div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{[["Stock actual",item.stock==null?"Sin contar":numeroLab(item.stock)+" "+item.unidad],["Aviso de reposición",numeroLab(item.minimo)],["Costo confirmado por "+(item.unidad??"unidad"),unidadCosto(item.costoUnitario)]].map(([l,v])=><div key={l} className="rounded-xl border bg-white p-4"><p className="text-sm text-gray-600">{l}</p><p className="text-lg font-bold text-[#4A5D45] break-words">{v}</p></div>)}</div>}
        <div className="grid lg:grid-cols-2 gap-4 items-start">
            <Panel titulo="Datos del insumo">
                <FormularioLab accion={item?"editar-insumo":"crear-insumo"} submit={item?"Guardar datos":"Crear insumo"}>
                    {item?<input type="hidden" name="codigo" value={codigo}/>:<Texto name="codigo" label="Código (opcional, se genera si queda vacío)" max={40}/>}
                    <Texto name="nombre" label="Nombre" valor={item?.nombre} required/><div className="grid sm:grid-cols-2 gap-3"><Texto name="articulo" label="Artículo (envases)" valor={item?.articulo}/><Texto name="nombreComercial" label="Nombre comercial (envases)" valor={item?.nombreComercial}/></div>
                    <div className="grid sm:grid-cols-2 gap-3"><Tipo valor={item?.tipo}/><Unidad valor={item?.unidad}/><Numero name="minimo" label="Avisarme cuando queden…" valor={item?.minimo}/><Numero name="costoManual" label="Costo manual por unidad (ARS)" valor={item?.costoManual} step="0.00000001"/></div>
                    <p className="text-xs text-gray-600">El costo de referencia toma el mayor costo por unidad entre compras nuevas comparables y el costo manual. No incorpora automáticamente equivalencias del Excel.</p>
                    {item?.referenciaExcel!=null&&<p className="text-sm rounded-lg bg-amber-50 p-3 text-amber-900">Referencia del Excel: {unidadCosto(item.referenciaExcel)} por unidad de cálculo. Cantidad de compra original: {numeroLab(item.cantidadExcel)}; verificá su unidad.</p>}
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
                    {!item.unidad||!item.activo?<p className="text-sm text-amber-800">Confirmá la unidad antes de registrar compras nuevas.</p>:<FormularioLab accion="compra" submit="Registrar compra">
                        <input type="hidden" name="codigo" value={codigo}/>
                        <Campo label="Proveedor"><select name="proveedorId" className={campo}><option value="">Sin proveedor identificado</option>{proveedores.map(p=><option value={p.id} key={p.id}>{p.nombre}</option>)}</select></Campo>
                        <Texto name="fecha" label="Fecha de compra" type="date" required/>
                        <div className="grid sm:grid-cols-2 gap-3"><Numero name="cantidad" label={`Cantidad total (${item.unidad})`} required min={item.unidad==="u"?"1":"0.000001"} step={item.unidad==="u"?"1":undefined}/><Numero name="importe" label="Importe final (ARS)" step="0.01" required/></div>
                        <Notas/>
                        {item.stock!=null?<label className="flex gap-2 text-sm items-start"><input type="checkbox" name="ingresarStock" value="si" className="mt-1"/> La compra ya fue recibida; sumar al stock.</label>:<p className="text-xs text-gray-600">El historial de precio se guarda sin sumar existencias. Registrá un conteo físico primero.</p>}
                    </FormularioLab>}
                </Panel>
            </div>}
        </div>
        {item&&<div className="grid lg:grid-cols-2 gap-4 items-start">
            <Panel titulo="Historial de stock · últimos 30">{movimientos.length?<Lista>{movimientos.map(m=><div key={m.id} className="p-3 text-sm break-words"><div className="flex justify-between gap-2"><strong>{m.tipo==="CONTEO"?"Conteo físico":m.tipo==="ENTRADA"?"Entrada":"Salida"} · {numeroLab(m.cantidad)} {m.unidad}</strong><span>{m.creadoEn.toLocaleString("es-AR",{timeZone:"America/Argentina/Buenos_Aires",dateStyle:"short",timeStyle:"short"})}</span></div><p className="text-gray-600">Saldo: {numeroLab(m.saldoAnterior)} → {numeroLab(m.saldo)} · {m.actorNombre}</p><p>{m.motivo}</p></div>)}</Lista>:<Vacio texto="Todavía no hay movimientos."/>}</Panel>
            <Panel titulo="Compras · últimas 40">{compras.length?<Lista>{compras.map(c=><div key={c.id} className="p-3 text-sm break-words"><div className="flex justify-between gap-2"><strong>{c.proveedor?.nombre??"Sin proveedor identificado"}</strong><span>{c.precioFinal!=null?dineroLab(c.precioFinal):dineroLab(c.importe)}</span></div><p className="text-gray-600">{fechaLab(c.fecha)} · {numeroLab(c.cantidad)} {c.unidad??"unidad de referencia"} {c.historica?"· Histórica (sin stock)":""}</p>{!c.historica&&c.cantidad&&c.importe!=null&&<p>Por {c.unidad}: {unidadCosto(precioUnitario(c.importe!,c.cantidad))}</p>}{c.precioNeto!=null&&<p>Precio antes de impuestos: {dineroLab(c.precioNeto)} · final: {dineroLab(c.precioFinal)}</p>}{c.notas&&<p>{c.notas}</p>}</div>)}</Lista>:<Vacio texto="Todavía no hay compras."/>}</Panel>
        </div>}
    </>
}
