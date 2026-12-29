import prisma from "@/lib/prisma"
import {Prisma} from "@prisma/client"
import Link from "next/link"
import {costoFormula} from "@/lib/laboratorio/calculos"
import FormularioLab from "./FormularioLab"
import {boton,campo} from "./estilos"
import {Campo,dineroLab,Fila,Filtros,hrefLab,Lista,Notas,Numero,numeroLab,Paginador,Panel,Texto,Unidad,Vacio} from "./Elementos"

const selectInsumo={codigo:true,nombre:true,unidad:true,activo:true,costoUnitario:true} as const
export async function Formulas({q,filtro,pagina,codigo,nuevo}:{q:string;filtro:string;pagina:number;codigo:string;nuevo:boolean}){
    if(codigo||nuevo)return <DetalleFormula codigo={codigo} nuevo={nuevo}/>
    const where:Prisma.LabFormulaWhereInput={...(q?{OR:[{codigo:{contains:q,mode:"insensitive"}},{nombre:{contains:q,mode:"insensitive"}}]}:{}),...(filtro==="pendientes"?{revisada:false}:filtro==="revisadas"?{revisada:true}:{})}
    const [total,items]=await Promise.all([prisma.labFormula.count({where}),prisma.labFormula.findMany({where,orderBy:[{nombre:"asc"},{codigo:"asc"}],skip:(pagina-1)*40,take:40,select:{codigo:true,nombre:true,lote:true,unidad:true,revisada:true,_count:{select:{componentes:true,presentaciones:true}}}})])
    return <><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">Fórmulas internas</h2><Link prefetch={false} href={hrefLab("formulas",{nuevo:"1"})} className={boton}>+ Nueva fórmula</Link></div><Filtros vista="formulas" q={q} filtro={filtro} opciones={[{value:"pendientes",label:"Pendientes de revisión"},{value:"revisadas",label:"Revisadas"}]}/><Paginador vista="formulas" q={q} filtro={filtro} pagina={pagina} total={total}/>
    {items.length?<Lista>{items.map(f=><Fila key={f.codigo} href={hrefLab("formulas",{codigo:f.codigo})} titulo={f.nombre} detalle={`${f.codigo} · ${numeroLab(f.lote)} ${f.unidad??""} · ${f._count.presentaciones} presentaciones`} derecha={<span className={f.revisada?"text-green-700":"text-amber-800"}>{f.revisada?"Revisada":"Por revisar"}</span>}/>)}</Lista>:<Vacio/>}</>
}
async function DetalleFormula({codigo,nuevo}:{codigo:string;nuevo:boolean}){
    const f=nuevo?null:await prisma.labFormula.findUnique({where:{codigo},include:{componentes:{orderBy:{id:"asc"},include:{insumo:{select:selectInsumo}}},presentaciones:{select:{codigo:true,nombre:true,variante:true},take:50}}})
    if(!nuevo&&!f)return <Vacio texto="Fórmula inexistente."/>
    const insumos=f?await prisma.labInsumo.findMany({where:{activo:true,unidad:{not:null}},select:{codigo:true,nombre:true,unidad:true},orderBy:{nombre:"asc"}}):[]
    const costo=f?costoFormula(f):null
    const opciones=(valor?:string|null)=><input name="insumoCodigo" list="lab-insumos-formula" defaultValue={valor??""} required maxLength={40} className={campo} placeholder="Buscá el nombre o código del insumo"/>

    return <>
        <Link prefetch={false} href={hrefLab("formulas")} className="underline text-sm">← Volver a fórmulas</Link>
        <h2 className="font-bold text-xl sm:text-2xl break-words">{f?.nombre??"Nueva fórmula"} {f&&<span className="text-sm font-normal">{f.codigo}</span>}</h2>
        {costo&&<div className="grid sm:grid-cols-2 gap-3"><div className="bg-white border rounded-xl p-4"><p className="text-sm text-gray-600">{costo.completo?"Costo directo de materiales / lote":"Costo conocido de líneas confirmadas (parcial)"}</p><p className="text-xl font-bold text-[#4A5D45]">{costo.completo||costo.conocido.gt(0)?dineroLab(costo.conocido):"Pendiente"}</p></div><div className="bg-white border rounded-xl p-4"><p className="text-sm text-gray-600">Estado de la ficha</p><p className="font-semibold">{f!.revisada?"Cantidades revisadas":"Pendiente de revisión"}</p><p className="text-sm text-gray-600">{costo.faltantes} líneas sin cantidad/costo confirmado.</p></div></div>}
        <Panel titulo="Ficha de referencia">
            <FormularioLab accion={f?"editar-formula":"crear-formula"} submit={f?"Guardar ficha":"Crear fórmula"}>
                {f?<input type="hidden" name="codigo" value={codigo}/>:<Texto name="codigo" label="Código (opcional)" max={40}/>}
                <Texto name="nombre" label="Nombre de la ficha" valor={f?.nombre} required/>
                <div className="grid sm:grid-cols-3 gap-3"><Numero name="lote" label="Tamaño del lote de referencia" valor={f?.lote}/><Unidad valor={f?.unidad}/><Numero name="esperados" label="Líneas de insumos esperadas" valor={f?.esperados} step="1"/></div>
                {f?.unidad&&!["g","ml","u"].includes(f.unidad)&&<p className="text-sm text-amber-800">Unidad original: {f.unidad}. Para costearla, confirmá su rendimiento.</p>}
                <Notas valor={f?.notas}/>
                {f?.origen!=null&&<p className="text-xs text-gray-600">Los datos originales y sus modos de cálculo se conservan como referencia; no se recalculan supuestos del Excel.</p>}
            </FormularioLab>
        </Panel>
        {f&&<>
            <Panel titulo="Componentes de la ficha">
                <datalist id="lab-insumos-formula">{insumos.map(i=><option key={i.codigo} value={i.codigo} label={i.nombre+" ("+i.unidad+")"}/>)}</datalist>
                <p className="text-sm text-gray-600">Confirmá la cantidad real para el lote y la unidad de cada insumo. Esto sirve para costeo, no constituye una instrucción de elaboración ni valida una receta.</p>
                {f.componentes.length?<Lista>{f.componentes.map(c=><div key={c.id} className="p-3 space-y-2">
                    <div className="flex flex-wrap justify-between gap-2"><div><p className="font-semibold">{c.insumo?<Link prefetch={false} href={hrefLab("inventario",{codigo:c.insumo.codigo})} className="underline">{c.insumo.nombre}</Link>:c.nombreReferencia??"Insumo pendiente"}</p><p className="text-xs text-gray-600">{c.origen!=null?`Modo original: ${c.modo} · `:""}{numeroLab(c.cantidad)} {c.unidad??"(unidad por confirmar)"}</p></div><span className={"text-xs font-semibold "+(c.validado?"text-green-700":"text-amber-800")}>{c.tipo==="Envase"?"Envase de referencia":c.validado?"Cantidad confirmada":"Sin confirmar"}</span></div>
                    {c.origen!=null&&typeof c.origen==="object"&&!Array.isArray(c.origen)&&"datos" in c.origen&&c.origen.datos&&typeof c.origen.datos==="object"&&!Array.isArray(c.origen.datos)&&<details className="text-xs text-gray-600"><summary className="cursor-pointer">Datos originales del Excel</summary><dl className="grid sm:grid-cols-2 gap-1 mt-2">{Object.entries(c.origen.datos).filter(([k,v])=>["Dato","Cantidad","Factor","Divisor","Original","Lote","Control","DatoV8","SinCosto","Notas"].includes(k)&&v!=null&&v!=="").map(([k,v])=><div key={k}><dt className="font-semibold inline">{k}: </dt><dd className="inline break-words">{String(v)}</dd></div>)}</dl></details>}
                    {c.tipo==="Insumo"&&<details className="text-sm"><summary className="cursor-pointer text-[#4A5D45] font-medium">{c.validado?"Editar cantidad":"Confirmar cantidad"}</summary><div className="mt-3">
                        <FormularioLab accion="componente" submit="Guardar cantidad"><input name="formulaCodigo" type="hidden" value={codigo}/><input name="componenteId" type="hidden" value={c.id}/><Campo label="Insumo y unidad confirmada">{opciones(c.insumoCodigo)}</Campo><Numero name="cantidad" label="Cantidad para el lote (unidad del insumo)" valor={c.validado?c.cantidad:null} min="0.000001" required/><Notas valor={c.notas}/></FormularioLab>
                        {c.origen==null&&<div className="mt-3"><FormularioLab accion="quitar-componente" submit="Quitar línea manual"><input type="hidden" name="formulaCodigo" value={codigo}/><input type="hidden" name="componenteId" value={c.id}/></FormularioLab></div>}
                    </div></details>}
                </div>)}</Lista>:<Vacio texto="No hay componentes cargados."/>}
                <details className="border rounded-xl p-4"><summary className="cursor-pointer font-semibold">+ Agregar insumo al lote</summary><div className="mt-3"><FormularioLab accion="componente" submit="Agregar insumo"><input type="hidden" name="formulaCodigo" value={codigo}/><Campo label="Insumo">{opciones()}</Campo><Numero name="cantidad" label="Cantidad para el lote (unidad del insumo)" min="0.000001" required/><Notas/></FormularioLab></div></details>
                {!insumos.length&&<p className="text-sm text-amber-800">Primero confirmá las unidades de los insumos en Inventario.</p>}
                <FormularioLab accion="revisar-formula" submit="Marcar cantidades revisadas"><input type="hidden" name="codigo" value={codigo}/><label className="flex gap-2 items-start text-sm"><input type="checkbox" name="confirmar" value="si" required className="mt-1"/> Confirmo que las cantidades y unidades de todas las líneas corresponden a este lote de referencia para costeo.</label></FormularioLab>
            </Panel>
            <Panel titulo="Presentaciones relacionadas">{f.presentaciones.length?<Lista>{f.presentaciones.map(p=><Fila key={p.codigo} href={hrefLab("presentaciones",{codigo:p.codigo})} titulo={p.nombre} detalle={p.variante}/>)}</Lista>:<Vacio texto="Vinculá esta fórmula desde Presentaciones."/>}</Panel>
        </>}
    </>
}
