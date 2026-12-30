"use client"
import {useMemo,useState} from "react"
import Link from "next/link"
import {Plus,Trash2} from "lucide-react"
import FormularioLab from "./FormularioLab"
import SelectorInsumo from "./SelectorInsumo"
import {campo} from "./estilos"
import {hrefLab} from "./navegacion"
import {Campo,panel,secundario} from "@/app/prueba-inventario/DemoCampos"
import type {FichaEntrada} from "@/lib/laboratorio/ficha"
import type {OpcionInsumo} from "@/lib/laboratorio/busqueda-insumos"
import {resolverComponente} from "@/app/prueba-inventario/conversion-demo"
import type {Formula,Unidad} from "@/app/prueba-inventario/modelo-demo"

type Opcion=OpcionInsumo &{costo:string|null;densidad:string|null}
type Referencia={id:number;texto:string;soloLectura:boolean;original:boolean}
const numeric=(s:string)=>Number(s.replace(",","."))
const money=(n:number|null)=>n==null||!Number.isFinite(n)?"Pendiente":n.toLocaleString("es-AR",{style:"currency",currency:"ARS"})
const nuevoComponente=():FichaEntrada["componentes"][number]=>({insumoCodigo:"",cantidad:"",unidad:"g",unidadPorcentaje:"g",omitir:false})
function Medida({value,onChange,percent=false,disabled=false}:{value:string;onChange:(s:string)=>void;percent?:boolean;disabled?:boolean}){
    return <select className={campo} value={value} disabled={disabled} onChange={e=>onChange(e.target.value)}><option value="">Sin confirmar</option><option value="g">g</option><option value="ml">ml</option><option value="u">Unidades</option>{percent&&<option value="%">%</option>}</select>
}
function Decimal({value,onChange,placeholder="Ej. 0,1"}:{value:string;onChange:(s:string)=>void;placeholder?:string}){
    return <input type="text" inputMode="decimal" className={campo} value={value} maxLength={32} placeholder={placeholder} onChange={e=>onChange(e.target.value)}/>
}
export default function FichaPreparado({inicial,insumos,referencias}:{inicial:FichaEntrada;insumos:Opcion[];referencias:Referencia[]}){
    const [f,setF]=useState(inicial)
    const ingredientes=useMemo(()=>insumos.filter(i=>i.tipo!=="ENVASE"),[insumos]),envases=useMemo(()=>insumos.filter(i=>i.tipo==="ENVASE"&&i.unidad==="u"),[insumos])
    const indices=useMemo(()=>new Map(insumos.map(i=>[i.codigo,i])),[insumos])
    const cambiar=(p:Partial<FichaEntrada>)=>setF(prev=>({...prev,...p,confirmada:false}))
    const comp=(n:number,p:Partial<FichaEntrada["componentes"][number]>)=>cambiar({componentes:f.componentes.map((c,i)=>i===n?{...c,...p}:c)})
    const tam=(n:number,p:Partial<FichaEntrada["presentaciones"][number]>)=>cambiar({presentaciones:f.presentaciones.map((v,i)=>i===n?{...v,...p}:v)})
    const producto=(c:FichaEntrada["componentes"][number])=>{
        const i=indices.get(c.insumoCodigo)
        if(!i?.unidad||!f.unidad||!c.unidad)return {error:"Confirmá unidad y cantidad."}
        return resolverComponente({insumoCodigo:c.insumoCodigo,cantidad:numeric(c.cantidad),unidad:c.unidad,unidadPorcentaje:c.unidadPorcentaje||undefined},
            {codigo:f.codigo,nombre:f.nombre,lote:numeric(f.lote),unidad:f.unidad,componentes:[],revisada:false,...(f.baseUnidad?{basePorcentaje:{cantidad:numeric(f.baseCantidad),unidad:f.baseUnidad}}:{})} as Formula,
            {unidad:i.unidad as Unidad,densidad:i.densidad?Number(i.densidad):undefined})
    }
    const usados=f.componentes.filter(c=>!c.omitir&&!referencias.find(r=>r.id===c.id)?.soloLectura)
    const costos=usados.map(c=>{const p=producto(c),i=indices.get(c.insumoCodigo);return "cantidad" in p&&i?.costo!=null?p.cantidad*Number(i.costo):null})
    const materiales=costos.length&&costos.every(c=>c!==null)?costos.reduce<number>((sum,c)=>sum+(c??0),0):null
    return <FormularioLab accion="guardar-ficha" submit="Guardar preparado">
        <input type="hidden" name="ficha" value={JSON.stringify(f)}/>
        <div className={panel}>
            <h3 className="text-lg font-semibold">1. ¿Qué preparado vas a cargar?</h3>
            <Campo nombre="Nombre"><input className={campo} maxLength={300} required value={f.nombre} onChange={e=>cambiar({nombre:e.target.value})}/></Campo>
            <div className="grid sm:grid-cols-2 gap-3"><Campo nombre="Tamaño habitual"><Decimal value={f.lote} placeholder="Ej. 30" onChange={lote=>cambiar({lote,...(!f.codigo&&f.presentaciones.length===1?{presentaciones:[{...f.presentaciones[0],cantidad:lote}]}:{})})}/></Campo><Campo nombre="Unidad"><Medida value={f.unidad} onChange={unidad=>cambiar({unidad:unidad as FichaEntrada["unidad"],...(!f.codigo?{presentaciones:f.presentaciones.map(p=>({...p,unidad:unidad as FichaEntrada["unidad"]}))}:{})})}/></Campo></div>
            <p className="text-sm text-gray-600">Cargá las cantidades para el tamaño habitual, no para un lote de producción. Si cambiás el tamaño de referencia, revisá todas las cantidades.</p>
        </div>
        <div className={panel}>
            <div className="flex flex-wrap justify-between gap-2"><h3 className="text-lg font-semibold">2. ¿Qué lleva {f.lote&&f.unidad?f.lote+" "+f.unidad:"el tamaño habitual"}?</h3><button type="button" className={secundario} onClick={()=>cambiar({componentes:[...f.componentes,nuevoComponente()]})}><Plus size={16}/> Agregar insumo</button></div>
            {f.unidad==="u"&&usados.some(c=>c.unidad==="%")&&<div className="grid sm:grid-cols-2 gap-2 rounded-xl bg-[#F5F5F0] p-3"><Campo nombre="Peso o volumen total de las unidades"><Decimal value={f.baseCantidad} onChange={baseCantidad=>cambiar({baseCantidad})}/></Campo><Campo nombre="Unidad de referencia"><select className={campo} value={f.baseUnidad} onChange={e=>cambiar({baseUnidad:e.target.value as FichaEntrada["baseUnidad"]})}><option value="">Elegir</option><option value="g">g</option><option value="ml">ml</option></select></Campo></div>}
            {f.componentes.map((c,n)=>{
                const r=referencias.find(r=>r.id===c.id),p=producto(c),i=indices.get(c.insumoCodigo)
                if(r?.soloLectura)return <div key={c.id} className="rounded-xl border bg-gray-50 p-3 text-sm text-gray-600">Referencia original (no se costea como insumo): {r.texto}</div>
                return <div key={c.id??"nuevo-"+n} className="rounded-xl border p-3 space-y-2">
                    {r&&<p className="text-xs text-amber-800">Excel: {r.texto}</p>}
                    {r?.original&&<label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={c.omitir} onChange={e=>comp(n,{omitir:e.target.checked})}/> Conservar como referencia sin costear</label>}
                    {!c.omitir&&<>
                        <SelectorInsumo insumos={ingredientes} value={c.insumoCodigo} onChange={insumoCodigo=>comp(n,{insumoCodigo})} excluidos={usados.filter(v=>v!==c).map(v=>v.insumoCodigo)}/>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2"><Campo nombre="Cantidad"><Decimal value={c.cantidad} onChange={cantidad=>comp(n,{cantidad})}/></Campo><Campo nombre="Unidad ingresada"><Medida percent value={c.unidad} onChange={unidad=>comp(n,{unidad:unidad as typeof c.unidad})}/></Campo>{c.unidad==="%"&&<Campo nombre="Porcentaje expresado en"><select className={campo} value={c.unidadPorcentaje} onChange={e=>comp(n,{unidadPorcentaje:e.target.value as typeof c.unidadPorcentaje})}><option value="">Elegir</option><option value="g">g por 100 de referencia</option><option value="ml">ml por 100 de referencia</option></select></Campo>}</div>
                        {c.insumoCodigo&&<p className="text-xs text-gray-600">{"cantidad" in p?("Equivale a "+p.cantidad.toLocaleString("es-AR",{maximumFractionDigits:6})+" "+p.unidad+" · "+money(i?.costo==null?null:p.cantidad*Number(i.costo))):p.error}</p>}
                    </>}
                    {!r?.original&&<button className={secundario} type="button" onClick={()=>cambiar({componentes:f.componentes.filter((_,j)=>j!==n)})}><Trash2 size={15}/> Quitar</button>}
                </div>
            })}
            <p className="text-xs text-gray-600">Las conversiones g/ml necesitan densidad confirmada. Los porcentajes usan el tamaño habitual; en comprimidos y cápsulas, el peso o volumen total indicado. Si falta un insumo, crealo en <Link href={hrefLab("inventario")} target="_blank" className="underline">Inventario (nueva pestaña)</Link> y luego actualizá la ficha.</p>
        </div>
        <div className={panel}>
            <div className="flex flex-wrap justify-between gap-2"><h3 className="text-lg font-semibold">3. ¿En qué tamaños lo vendés?</h3><button type="button" className={secundario} onClick={()=>cambiar({presentaciones:[...f.presentaciones,{codigo:"",nombre:"",cantidad:"",unidad:f.unidad,extra:"0",piezas:[]}]})}><Plus size={16}/> Agregar tamaño</button></div>
            {f.presentaciones.map((p,n)=>{
                const m=materiales!==null&&numeric(f.lote)>0&&numeric(p.cantidad)>0&&f.unidad===p.unidad?materiales*numeric(p.cantidad)/numeric(f.lote):null
                const env=p.piezas.map(e=>{const i=indices.get(e.insumoCodigo);return i?.costo!=null&&numeric(e.cantidad)>0?Number(i.costo)*numeric(e.cantidad):null})
                const ec=env.length&&env.every(e=>e!==null)&&p.extra!==""&&Number.isFinite(numeric(p.extra))?env.reduce<number>((s,e)=>s+(e??0),numeric(p.extra)):null
                return <div key={p.codigo||"nuevo-"+n} className="rounded-xl border p-3 space-y-3">
                    <div className="flex justify-between gap-2"><strong>{p.nombre||"Presentación "+(n+1)}</strong>{!p.codigo&&<button type="button" className={secundario} onClick={()=>cambiar({presentaciones:f.presentaciones.filter((_,j)=>j!==n)})}>Quitar tamaño</button>}</div>
                    <div className="grid sm:grid-cols-3 gap-2"><Campo nombre="Contenido"><Decimal value={p.cantidad} onChange={cantidad=>tam(n,{cantidad})}/></Campo><Campo nombre="Unidad"><Medida value={p.unidad} onChange={unidad=>tam(n,{unidad:unidad as typeof p.unidad})}/></Campo><Campo nombre="Nombre (opcional)"><input className={campo} value={p.nombre} onChange={e=>tam(n,{nombre:e.target.value})}/></Campo></div>
                    <p className="text-sm font-medium">Envases y accesorios por presentación</p>
                    {p.piezas.map((e,j)=><div key={j} className="grid grid-cols-[minmax(0,1fr)_5rem_auto] gap-2 items-end"><SelectorInsumo nombre="Pieza" insumos={envases} value={e.insumoCodigo} excluidos={p.piezas.filter((_,k)=>k!==j).map(x=>x.insumoCodigo)} onChange={insumoCodigo=>tam(n,{piezas:p.piezas.map((v,k)=>k===j?{...v,insumoCodigo}:v)})}/><Campo nombre="Unidades"><Decimal value={e.cantidad} onChange={cantidad=>tam(n,{piezas:p.piezas.map((v,k)=>k===j?{...v,cantidad}:v)})}/></Campo><button type="button" className={secundario} aria-label="Quitar pieza" onClick={()=>tam(n,{piezas:p.piezas.filter((_,k)=>k!==j)})}><Trash2 size={15}/></button></div>)}
                    <button type="button" className={secundario} onClick={()=>tam(n,{piezas:[...p.piezas,{insumoCodigo:"",cantidad:"1"}]})}><Plus size={16}/> Agregar pieza</button>
                    <div className="sm:max-w-xs"><Campo nombre="Otros cargos de envase (ARS, 0 si no aplica)"><Decimal value={p.extra} onChange={extra=>tam(n,{extra})}/></Campo></div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 rounded-xl bg-[#F5F5F0] p-3 text-sm"><div>Materiales<br/><strong>{money(m)}</strong></div><div>Envases<br/><strong>{money(ec)}</strong></div><div>Costo directo {f.confirmada?"":"estimado"}<br/><strong>{money(m===null||ec===null?null:m+ec)}</strong></div></div>
                    {p.codigo&&<Link href={hrefLab("presentaciones",{codigo:p.codigo})} className="text-sm underline">Ver referencia y vínculo con catálogo</Link>}
                </div>
            })}
            <p className="text-xs text-gray-600">Los envases no se escalan con el contenido. Los costos no cambian el precio de venta. Una composición distinta requiere una ficha independiente.</p>
        </div>
        <div className={panel}><Campo nombre="Notas"><textarea className={campo} value={f.notas} maxLength={2000} rows={3} onChange={e=>cambiar({notas:e.target.value})}/></Campo><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={f.confirmada} onChange={e=>setF(v=>({...v,confirmada:e.target.checked}))}/> Confirmo las cantidades, piezas de envase y que todos los tamaños mantienen la misma proporción.</label>{!f.confirmada&&<p className="text-xs text-gray-600">Se guardará pendiente de revisión. Las cifras de la vista previa son orientativas.</p>}</div>
    </FormularioLab>
}
