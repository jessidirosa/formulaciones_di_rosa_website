"use client"
import { useState } from "react"
import { Boxes, ClipboardList, Truck, FlaskConical, Plus, ChevronRight } from "lucide-react"
import { boton, campo } from "@/components/admin/laboratorio/estilos"
import { Ayuda, Campo, enviar, panel, secundario } from "./DemoCampos"
import DemoAltaInsumo from "./DemoAltaInsumo"
import DemoFormulas from "./DemoFormulas"
import DemoPresentaciones from "./DemoPresentaciones"
import { cantidad, datosIniciales, money, numeroValido, siguienteCodigo, type Compra, type Formula, type Insumo, type Movimiento, type Presentacion } from "./modelo-demo"

const tabs = [["inventario","Inventario",Boxes],["proveedores","Proveedores",Truck],["formulas","Fórmulas",FlaskConical],["presentaciones","Presentaciones",ClipboardList]] as const
type Vista = typeof tabs[number][0]

export default function DemoInventario(){
    const [insumos,setInsumos]=useState<Insumo[]>(()=>datosIniciales().insumos)
    const [proveedores,setProveedores]=useState(()=>datosIniciales().proveedores)
    const [formulas,setFormulas]=useState<Formula[]>(()=>datosIniciales().formulas)
    const [presentaciones,setPresentaciones]=useState<Presentacion[]>(()=>datosIniciales().presentaciones)
    const [compras,setCompras]=useState<Compra[]>([])
    const [movimientos,setMovimientos]=useState<Movimiento[]>([])
    const [vista,setVista]=useState<Vista>("inventario")
    const [filtro,setFiltro]=useState("")
    const [q,setQ]=useState("")
    const [codigo,setCodigo]=useState("")
    const [alta,setAlta]=useState(false)
    const [msg,setMsg]=useState("")
    const [error,setError]=useState(false)
    const [formulaInicial,setFormulaInicial]=useState("")
    const [version,setVersion]=useState(0)
    const seleccionado=insumos.find(i=>i.codigo===codigo)
    const faltantes=insumos.filter(i=>i.stock!=null&&i.stock<=i.minimo).length
    const lista=insumos.filter(i=>(i.nombre+" "+i.codigo+" "+i.tipo).toLowerCase().includes(q.toLowerCase())&&(filtro==="faltantes"?i.stock!=null&&i.stock<=i.minimo:filtro==="sin-contar"?i.stock==null:true))
    const notificar=(s:string,e=false)=>{setMsg(s);setError(e)}
    function cambiar(v:Vista){setVista(v);setCodigo("");setAlta(false);setQ("");setFiltro("");setMsg("")}
    function reiniciar(){const d=datosIniciales();setInsumos(d.insumos);setProveedores(d.proveedores);setFormulas(d.formulas);setPresentaciones(d.presentaciones);setCompras([]);setMovimientos([]);setFormulaInicial("");setVersion(v=>v+1);cambiar("inventario")}
    function actualizar(i:Insumo){setInsumos(prev=>prev.map(r=>r.codigo===i.codigo?i:r))}
    function crearInsumo(i:Omit<Insumo,"codigo">){const nuevo={...i,codigo:siguienteCodigo("I",insumos)};setInsumos(prev=>[...prev,nuevo]);setAlta(false);setCodigo(nuevo.codigo);notificar("Insumo creado. Ya podés registrarle stock, compras o seleccionarlo en fórmulas.")}
    function guardarFormula(f:Formula){
        const anterior=formulas.find(a=>a.codigo===f.codigo)
        setFormulas(prev=>anterior?prev.map(a=>a.codigo===f.codigo?f:a):[...prev,f])
        if(anterior && (anterior.lote!==f.lote||anterior.unidad!==f.unidad||JSON.stringify(anterior.componentes)!==JSON.stringify(f.componentes)))
            setPresentaciones(prev=>prev.map(p=>p.formulaCodigo===f.codigo?{...p,revisada:false}:p))
    }
    function guardarPresentacion(p:Presentacion){setPresentaciones(prev=>prev.some(a=>a.codigo===p.codigo)?prev.map(a=>a.codigo===p.codigo?p:a):[...prev,p])}
    return <main className="max-w-6xl mx-auto px-4 py-7 sm:py-9 space-y-5 text-left">
        <aside className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><strong>Demo interactiva · datos 100% ficticios.</strong> No se conecta a la base. Los cambios se reinician al recargar; no cargues información real.</aside>
        <div className="flex flex-wrap gap-3 items-center justify-between"><div><h1 className="text-2xl sm:text-3xl font-bold text-[#3A4031]">Gestión del laboratorio</h1><p className="text-sm text-gray-600 mt-1">Compras e insumos → Fórmulas → Presentaciones y costos.</p></div><button className={secundario} onClick={reiniciar}>Reiniciar demo</button></div>
        <nav aria-label="Módulos de laboratorio" className="flex flex-wrap gap-1 rounded-xl border p-1 bg-white w-fit">{tabs.map(([id,label,Icon])=><button key={id} onClick={()=>cambiar(id)} aria-current={vista===id?"page":undefined} className={"rounded-lg px-3 py-2 flex items-center gap-2 text-sm font-semibold "+(vista===id?"bg-[#4A5D45] text-white":"text-[#4A5D45]")}><Icon size={16}/>{label}</button>)}</nav>
        {msg&&<div role="status" className={"p-3 rounded-xl text-sm "+(error?"bg-red-50 text-red-800":"bg-green-50 text-green-800")}>{msg}</div>}
        {vista==="inventario"&&alta&&<DemoAltaInsumo existentes={insumos} crear={crearInsumo} cancelar={()=>setAlta(false)}/>}
        {vista==="inventario"&&!alta&&!seleccionado&&<>
            <div className="flex flex-wrap gap-2 justify-between items-start"><div><h2 className="text-xl font-semibold">Inventario</h2><p className="text-sm text-gray-600">Materias primas, excipientes y envases.</p></div><button className={boton} onClick={()=>{setAlta(true);setMsg("")}}><Plus size={17}/> Nuevo insumo</button></div>
            <Ayuda>Creá los insumos una sola vez. Cargá el costo por unidad y registrá un conteo físico; ese mismo insumo aparecerá después en todas las fichas que lo usen.</Ayuda>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">{[["Insumos",insumos.length],["Faltantes",faltantes],["Sin contar",insumos.filter(i=>i.stock==null).length]].map(([l,v])=><div key={l} className="bg-white border rounded-xl p-3"><p className="text-xs text-gray-600">{l}</p><p className="text-2xl font-bold text-[#4A5D45]">{v}</p></div>)}</div>
            <div className="flex flex-wrap gap-2"><input aria-label="Buscar insumo" value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar insumo…" className={campo+" flex-1 min-w-40"}/><select aria-label="Filtrar inventario" value={filtro} onChange={e=>setFiltro(e.target.value)} className={campo+" sm:w-48"}><option value="">Todos</option><option value="faltantes">Faltantes</option><option value="sin-contar">Sin contar</option></select></div>
            <div className="bg-white rounded-xl border divide-y overflow-hidden">{lista.map(i=><button key={i.codigo} onClick={()=>{setCodigo(i.codigo);setMsg("")}} className="w-full flex items-center justify-between gap-3 p-4 text-left hover:bg-[#F5F5F0]"><div className="min-w-0"><strong className="break-words">{i.nombre}</strong><p className="text-xs text-gray-600">{i.tipo} · Costo/{i.unidad} {money(i.costo)}</p></div><div className="text-right shrink-0"><p className="font-semibold">{cantidad(i.stock)} {i.stock!=null?i.unidad:""}</p><p className={"text-xs "+(i.stock==null||i.stock<=i.minimo?"text-amber-800":"text-green-800")}>{i.stock==null?"Pendiente de conteo":i.stock<=i.minimo?"Bajo mínimo":"Disponible"}</p></div><ChevronRight size={17} className="shrink-0 text-gray-500"/></button>)}{!lista.length&&<p className="p-4 text-sm text-gray-600">No hay insumos que coincidan con esos filtros.</p>}</div>
        </>}
        {vista==="inventario"&&seleccionado&&!alta&&<>
            <div className="flex flex-wrap gap-2 justify-between"><button onClick={()=>{setCodigo("");setMsg("")}} className="underline text-sm">← Volver a inventario</button><button className={secundario} onClick={()=>{setCodigo("");setAlta(true);setMsg("")}}><Plus size={16}/> Nuevo insumo</button></div>
            <div><h2 className="text-xl font-semibold break-words">{seleccionado.nombre}</h2><p className="text-sm text-gray-600">{seleccionado.tipo} · Unidad: {seleccionado.unidad}</p></div>
            <div className="grid grid-cols-3 gap-2">{[["Stock",cantidad(seleccionado.stock)],["Mínimo",cantidad(seleccionado.minimo)],[`Costo/${seleccionado.unidad}`,money(seleccionado.costo)]].map(([l,v])=><div key={l} className="bg-white border rounded-xl p-3"><p className="text-xs text-gray-600">{l}</p><p className="font-semibold break-words">{v}</p></div>)}</div>
            <div className="grid md:grid-cols-2 gap-3 items-start">
                <section className={panel}><h3 className="font-semibold">Registrar movimiento</h3><form className="space-y-3" onSubmit={e=>enviar(e,d=>{
                    const tipo=String(d.get("tipo")),n=Number(d.get("cantidad")),stock=seleccionado.stock
                    if(!numeroValido(n,seleccionado.unidad,tipo==="Conteo")||(tipo!=="Conteo"&&stock==null)){notificar("Cantidad no válida; registrá primero un conteo.",true);return}
                    const saldo=tipo==="Conteo"?n:tipo==="Entrada"?stock!+n:stock!-n
                    if(saldo<0){notificar("La salida supera el stock disponible.",true);return}
                    actualizar({...seleccionado,stock:saldo});setMovimientos(m=>[{insumo:seleccionado.codigo,tipo,cantidad:n,saldo,motivo:String(d.get("motivo"))},...m]);notificar("Movimiento guardado en la demo.")
                })}><Campo nombre="Movimiento"><select name="tipo" className={campo}><option>Conteo</option>{seleccionado.stock!=null&&<><option>Entrada</option><option>Salida</option></>}</select></Campo><Campo nombre={`Cantidad (${seleccionado.unidad})`}><input required type="number" name="cantidad" min="0" step={seleccionado.unidad==="u"?"1":"0.001"} className={campo}/></Campo><Campo nombre="Motivo"><input required name="motivo" className={campo}/></Campo><button className={boton}>Registrar movimiento</button></form></section>
                <section className={panel}><h3 className="font-semibold">Registrar compra</h3><form className="space-y-3" onSubmit={e=>enviar(e,d=>{
                    const n=Number(d.get("cantidad")),importe=Number(d.get("importe"))
                    if(!numeroValido(n,seleccionado.unidad)||!numeroValido(importe,undefined,true)){notificar("Cantidad o importe inválidos.",true);return}
                    const recibido=d.get("recibido")==="si",saldo=recibido&&seleccionado.stock!=null?seleccionado.stock+n:seleccionado.stock
                    actualizar({...seleccionado,stock:saldo,costo:Math.max(seleccionado.costo??0,importe/n)});setCompras(c=>[{proveedor:String(d.get("proveedor")),insumo:seleccionado.codigo,cantidad:n,importe},...c]);if(recibido&&saldo!=null)setMovimientos(m=>[{insumo:seleccionado.codigo,tipo:"Entrada",cantidad:n,saldo,motivo:"Recepción de compra"},...m]);notificar("Compra guardada en la demo.")
                })}><Campo nombre="Proveedor"><select name="proveedor" className={campo}>{proveedores.map(p=><option key={p}>{p}</option>)}</select></Campo><Campo nombre={`Cantidad comprada (${seleccionado.unidad})`}><input required name="cantidad" type="number" min={seleccionado.unidad==="u"?"1":"0.001"} step={seleccionado.unidad==="u"?"1":"0.001"} className={campo}/></Campo><Campo nombre="Importe total (ARS)"><input required name="importe" type="number" min="0" step="0.01" className={campo}/></Campo>{seleccionado.stock!=null?<label className="flex gap-2 text-sm"><input type="checkbox" name="recibido" value="si"/> Recibida: sumar al stock</label>:<p className="text-xs text-gray-600">Para sumar la compra al stock, registrá un conteo primero.</p>}<button className={boton}>Registrar compra</button></form></section>
                <section className={panel}><h3 className="font-semibold">Historial de movimientos</h3>{movimientos.filter(m=>m.insumo===seleccionado.codigo).map((m,i)=><div key={i} className="border-t pt-2 text-sm"><strong>{m.tipo} · {cantidad(m.cantidad)}</strong><p>Saldo: {cantidad(m.saldo)} · {m.motivo}</p></div>)}{!movimientos.some(m=>m.insumo===seleccionado.codigo)&&<p className="text-sm text-gray-600">Todavía no hay movimientos.</p>}</section>
                <section className={panel}><h3 className="font-semibold">Historial de compras</h3>{compras.filter(c=>c.insumo===seleccionado.codigo).map((c,i)=><div key={i} className="border-t pt-2 text-sm"><strong>{c.proveedor}</strong><p>{cantidad(c.cantidad)} · {money(c.importe)} · {money(c.importe/c.cantidad)} por {seleccionado.unidad}</p></div>)}{!compras.some(c=>c.insumo===seleccionado.codigo)&&<p className="text-sm text-gray-600">Todavía no hay compras.</p>}</section>
            </div>
            <button className={secundario} onClick={()=>cambiar(seleccionado.tipo==="Envase"?"presentaciones":"formulas")}>Usar en {seleccionado.tipo==="Envase"?"presentaciones":"fórmulas"} <ChevronRight size={16}/></button>
        </>}
        {vista==="proveedores"&&<div className="grid md:grid-cols-2 gap-3 items-start"><section className={panel}><h2 className="font-semibold">Nuevo proveedor</h2><form className="space-y-3" onSubmit={e=>enviar(e,d=>{const n=String(d.get("nombre")).trim();if(!n||proveedores.some(p=>p.toLowerCase()===n.toLowerCase())){notificar("Ese proveedor ya existe o el nombre está vacío.",true);return}setProveedores(p=>[...p,n]);notificar("Proveedor creado.")})}><Campo nombre="Nombre"><input required name="nombre" className={campo}/></Campo><button className={boton}>Crear proveedor</button></form></section><section className={panel}><h2 className="font-semibold">Proveedores</h2>{proveedores.map(p=><div key={p} className="border-t pt-2"><p className="font-semibold text-sm">{p}</p><p className="text-sm text-gray-600">{compras.filter(c=>c.proveedor===p).length} compras</p></div>)}</section></div>}
        {/* Keep drafts when switching tabs to create a missing insumo. */}
        <div hidden={vista!=="formulas"} className="space-y-4"><DemoFormulas key={version} formulas={formulas} insumos={insumos} presentaciones={presentaciones} guardar={guardarFormula} abrirPresentaciones={id=>{setFormulaInicial(id);cambiar("presentaciones")}} abrirInventario={()=>cambiar("inventario")}/></div>
        <div hidden={vista!=="presentaciones"} className="space-y-4"><DemoPresentaciones key={version+":"+formulaInicial} formulas={formulas} insumos={insumos} presentaciones={presentaciones} guardar={guardarPresentacion} formulaInicial={formulaInicial} abrirFormulas={()=>cambiar("formulas")}/></div>
    </main>
}
