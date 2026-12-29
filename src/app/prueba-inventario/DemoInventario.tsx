"use client"
import { useMemo, useState } from "react"
import { Boxes, Truck, FlaskConical, Plus, ChevronRight } from "lucide-react"
import { boton, campo } from "@/components/admin/laboratorio/estilos"
import { Ayuda, Campo, enviar, panel, secundario } from "./DemoCampos"
import DemoAltaInsumo from "./DemoAltaInsumo"
import DemoPreparados from "./DemoPreparados"
import DemoDetalleInsumo from "./DemoDetalleInsumo"
import { factorPrecio, unidadPrecio } from "./precios-demo"
import { cantidad, datosIniciales, insumosConCosto, money, siguienteCodigo, type Compra, type CompraNueva, type Formula, type InsumoBase, type Movimiento, type Presentacion } from "./modelo-demo"

const tabs = [["inventario","Inventario",Boxes],["proveedores","Proveedores",Truck],["preparados","Preparados y costos",FlaskConical]] as const
type Vista = typeof tabs[number][0]

export default function DemoInventario(){
    const [bases,setBases]=useState<InsumoBase[]>(()=>datosIniciales().bases)
    const [proveedores,setProveedores]=useState(()=>datosIniciales().proveedores)
    const [formulas,setFormulas]=useState<Formula[]>(()=>datosIniciales().formulas)
    const [presentaciones,setPresentaciones]=useState<Presentacion[]>(()=>datosIniciales().presentaciones)
    const [compras,setCompras]=useState<Compra[]>(()=>datosIniciales().compras)
    const [movimientos,setMovimientos]=useState<Movimiento[]>([])
    const [vista,setVista]=useState<Vista>("inventario")
    const [filtro,setFiltro]=useState("")
    const [q,setQ]=useState("")
    const [codigo,setCodigo]=useState("")
    const [alta,setAlta]=useState(false)
    const [msg,setMsg]=useState("")
    const [error,setError]=useState(false)
    const [version,setVersion]=useState(0)
    const insumos=useMemo(()=>insumosConCosto(bases,compras),[bases,compras])
    const seleccionado=insumos.find(i=>i.codigo===codigo)
    const faltantes=insumos.filter(i=>i.stock!=null&&i.stock<=i.minimo).length
    const lista=insumos.filter(i=>(i.nombre+" "+i.codigo+" "+i.tipo).toLowerCase().includes(q.toLowerCase())&&(filtro==="faltantes"?i.stock!=null&&i.stock<=i.minimo:filtro==="sin-contar"?i.stock==null:true))
    const notificar=(s:string,e=false)=>{setMsg(s);setError(e)}
    function cambiar(v:Vista){setVista(v);setCodigo("");setAlta(false);setQ("");setFiltro("");setMsg("")}
    function reiniciar(){const d=datosIniciales();setBases(d.bases);setProveedores(d.proveedores);setFormulas(d.formulas);setPresentaciones(d.presentaciones);setCompras(d.compras);setMovimientos([]);setVersion(v=>v+1);cambiar("inventario")}
    function actualizarStock(codigo:string,stock:number){setBases(prev=>prev.map(i=>i.codigo===codigo?{...i,stock}:i))}
    function asegurarProveedor(nombre:string){setProveedores(prev=>prev.includes(nombre)?prev:[...prev,nombre])}
    function crearInsumo(i:Omit<InsumoBase,"codigo">,compra:CompraNueva|null){
        const nuevo={...i,codigo:siguienteCodigo("I",bases)}
        setBases(prev=>[...prev,nuevo])
        if(compra){asegurarProveedor(compra.proveedor);setCompras(prev=>[{...compra,insumo:nuevo.codigo},...prev])}
        setAlta(false);setCodigo(nuevo.codigo);notificar("Insumo creado"+(compra?" con su primera compra.":"."))
    }
    function guardarCompra(c:CompraNueva,recibida:boolean){
        if(!seleccionado)return
        asegurarProveedor(c.proveedor)
        setCompras(prev=>[{...c,insumo:seleccionado.codigo},...prev])
        if(recibida&&seleccionado.stock!=null&&c.cantidad!=null){
            const n=Number((c.cantidad*factorPrecio(seleccionado.unidad)).toFixed(6)),saldo=Number((seleccionado.stock+n).toFixed(6))
            actualizarStock(seleccionado.codigo,saldo)
            setMovimientos(prev=>[{insumo:seleccionado.codigo,tipo:"Entrada",cantidad:n,saldo,motivo:"Recepción de compra"},...prev])
        }
        notificar("Compra registrada. Se actualizaron los precios y el historial del insumo.")
    }
    function guardarMovimiento(m:Movimiento){
        actualizarStock(m.insumo,m.saldo);setMovimientos(prev=>[m,...prev]);notificar("Movimiento guardado en la demo.")
    }
    function guardarFicha({formula,presentaciones:nuevas}:{formula:Formula;presentaciones:Presentacion[]}){
        setFormulas(prev=>prev.some(a=>a.codigo===formula.codigo)?prev.map(a=>a.codigo===formula.codigo?formula:a):[...prev,formula])
        setPresentaciones(prev=>[...prev.filter(p=>p.formulaCodigo!==formula.codigo),...nuevas])
    }
    return <main className="max-w-6xl mx-auto px-4 py-7 sm:py-9 space-y-5 text-left">
        <aside className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><strong>Demo interactiva · datos 100% ficticios.</strong> No se conecta a la base. Los cambios se reinician al recargar; no cargues información real.</aside>
        <div className="flex flex-wrap gap-3 items-center justify-between"><div><h1 className="text-2xl sm:text-3xl font-bold text-[#3A4031]">Gestión del laboratorio</h1><p className="text-sm text-gray-600 mt-1">Inventario y compras → Preparados y costos.</p></div><button className={secundario} onClick={reiniciar}>Reiniciar demo</button></div>
        <nav aria-label="Módulos de laboratorio" className="flex flex-wrap gap-1 rounded-xl border p-1 bg-white w-fit">{tabs.map(([id,label,Icon])=><button key={id} onClick={()=>cambiar(id)} aria-current={vista===id?"page":undefined} className={"rounded-lg px-3 py-2 flex items-center gap-2 text-sm font-semibold "+(vista===id?"bg-[#4A5D45] text-white":"text-[#4A5D45]")}><Icon size={16}/>{label}</button>)}</nav>
        {msg&&<div role="status" className={"p-3 rounded-xl text-sm "+(error?"bg-red-50 text-red-800":"bg-green-50 text-green-800")}>{msg}</div>}
        {vista==="inventario"&&alta&&<DemoAltaInsumo existentes={bases} proveedores={proveedores} crear={crearInsumo} cancelar={()=>setAlta(false)}/>}
        {vista==="inventario"&&!alta&&!seleccionado&&<>
            <div className="flex flex-wrap gap-2 justify-between items-start"><div><h2 className="text-xl font-semibold">Inventario</h2><p className="text-sm text-gray-600">Materias primas, excipientes y envases.</p></div><button className={boton} onClick={()=>{setAlta(true);setMsg("")}}><Plus size={17}/> Nuevo insumo</button></div>
            <Ayuda>Creá los insumos una sola vez. Registrá compras por kg, litro o unidad, con proveedor, fecha e IVA. Los preparados usan el precio final más alto registrado.</Ayuda>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">{[["Insumos",insumos.length],["Faltantes",faltantes],["Sin contar",insumos.filter(i=>i.stock==null).length]].map(([l,v])=><div key={l} className="bg-white border rounded-xl p-3"><p className="text-xs text-gray-600">{l}</p><p className="text-2xl font-bold text-[#4A5D45]">{v}</p></div>)}</div>
            <div className="flex flex-wrap gap-2"><input aria-label="Buscar insumo" value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar insumo…" className={campo+" flex-1 min-w-40"}/><select aria-label="Filtrar inventario" value={filtro} onChange={e=>setFiltro(e.target.value)} className={campo+" sm:w-48"}><option value="">Todos</option><option value="faltantes">Faltantes</option><option value="sin-contar">Sin contar</option></select></div>
            <div className="bg-white rounded-xl border divide-y overflow-hidden">{lista.map(i=><button key={i.codigo} onClick={()=>{setCodigo(i.codigo);setMsg("")}} className="w-full flex items-center justify-between gap-3 p-4 text-left hover:bg-[#F5F5F0]"><div className="min-w-0"><strong className="break-words">{i.nombre}</strong><p className="text-xs text-gray-600">{i.tipo} · Cotizar / {unidadPrecio(i.unidad)}: {money(i.costo==null?null:i.costo*factorPrecio(i.unidad))} (IVA incl.)</p></div><div className="text-right shrink-0"><p className="font-semibold">{cantidad(i.stock)} {i.stock!=null?i.unidad:""}</p><p className={"text-xs "+(i.stock==null||i.stock<=i.minimo?"text-amber-800":"text-green-800")}>{i.stock==null?"Pendiente de conteo":i.stock<=i.minimo?"Bajo mínimo":"Disponible"}</p></div><ChevronRight size={17} className="shrink-0 text-gray-500"/></button>)}{!lista.length&&<p className="p-4 text-sm text-gray-600">No hay insumos que coincidan con esos filtros.</p>}</div>
        </>}
        {vista==="inventario"&&seleccionado&&!alta&&<>
            <div className="flex flex-wrap gap-2 justify-between"><button onClick={()=>{setCodigo("");setMsg("")}} className="underline text-sm">← Volver a inventario</button><button className={secundario} onClick={()=>{setCodigo("");setAlta(true);setMsg("")}}><Plus size={16}/> Nuevo insumo</button></div>
            <DemoDetalleInsumo key={seleccionado.codigo} insumo={seleccionado} proveedores={proveedores} compras={compras.filter(c=>c.insumo===seleccionado.codigo)} movimientos={movimientos.filter(m=>m.insumo===seleccionado.codigo)} guardarCompra={guardarCompra} guardarMovimiento={guardarMovimiento} abrirPreparados={()=>cambiar("preparados")} notificar={notificar}/>
        </>}
        {vista==="proveedores"&&<div className="grid md:grid-cols-2 gap-3 items-start"><section className={panel}><h2 className="font-semibold">Nuevo proveedor</h2><form className="space-y-3" onSubmit={e=>enviar(e,d=>{const n=String(d.get("nombre")).trim();if(!n||proveedores.some(p=>p.toLowerCase()===n.toLowerCase())){notificar("Ese proveedor ya existe o el nombre está vacío.",true);return}setProveedores(p=>[...p,n]);notificar("Proveedor creado.")})}><Campo nombre="Nombre"><input required name="nombre" className={campo}/></Campo><button className={boton}>Crear proveedor</button></form></section><section className={panel}><h2 className="font-semibold">Proveedores</h2>{proveedores.map(p=><div key={p} className="border-t pt-2"><p className="font-semibold text-sm">{p}</p><p className="text-sm text-gray-600">{compras.filter(c=>c.proveedor===p).length} compras</p><div className="flex flex-wrap gap-2 mt-2">{insumos.filter(i=>compras.some(c=>c.proveedor===p&&c.insumo===i.codigo)).map(i=><button key={i.codigo} className="text-sm underline text-[#4A5D45]" onClick={()=>{cambiar("inventario");setCodigo(i.codigo)}}>{i.nombre}</button>)}</div></div>)}</section></div>}
        {/* Keep the prepared-product draft while creating missing inventory items. */}
        <div hidden={vista!=="preparados"} className="space-y-4"><DemoPreparados key={version} formulas={formulas} insumos={insumos} presentaciones={presentaciones} guardar={guardarFicha} abrirInventario={()=>cambiar("inventario")}/></div>
    </main>
}
