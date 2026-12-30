"use client"
import { useMemo, useRef, useState } from "react"
import { Boxes, Truck, FlaskConical, Plus, ChevronRight, ShoppingCart } from "lucide-react"
import { boton, campo } from "@/components/admin/laboratorio/estilos"
import { Ayuda, Campo, enviar, panel, secundario } from "./DemoCampos"
import DemoAltaInsumo from "./DemoAltaInsumo"
import DemoPreparados from "./DemoPreparados"
import DemoDetalleInsumo from "./DemoDetalleInsumo"
import DemoFormularioCompra from "./DemoFormularioCompra"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type {Identificacion} from "./DemoIdentificacionInsumo"
import { buscarInventario, esFaltante, estadoStock, prepararCompra } from "./inventario-demo"
import { factorPrecio, unidadPrecio } from "./precios-demo"
import { cantidad, datosIniciales, insumosConCosto, money, siguienteCodigo, type Compra, type CompraNueva, type Formula, type InsumoBase, type Movimiento, type Presentacion, type TipoInsumo } from "./modelo-demo"

const tabs = [["inventario","Inventario",Boxes],["proveedores","Proveedores",Truck],["preparados","Preparados y costos",FlaskConical]] as const
type Vista = typeof tabs[number][0]
type CompraRapida = {tipo:"existente";codigo:string}|{tipo:"nuevo";nombre:string}

export default function DemoInventario(){
    const [bases,setBases]=useState<InsumoBase[]>(()=>datosIniciales().bases)
    const [proveedores,setProveedores]=useState(()=>datosIniciales().proveedores)
    const [formulas,setFormulas]=useState<Formula[]>(()=>datosIniciales().formulas)
    const [presentaciones,setPresentaciones]=useState<Presentacion[]>(()=>datosIniciales().presentaciones)
    const [compras,setCompras]=useState<Compra[]>(()=>datosIniciales().compras)
    const [movimientos,setMovimientos]=useState<Movimiento[]>([])
    const [vista,setVista]=useState<Vista>("inventario")
    const [filtro,setFiltro]=useState("")
    const [filtroTipo,setFiltroTipo]=useState<TipoInsumo|"">("")
    const [q,setQ]=useState("")
    const [codigo,setCodigo]=useState("")
    const [alta,setAlta]=useState(false)
    const [compraRapida,setCompraRapida]=useState<CompraRapida|null>(null)
    const buscador=useRef<HTMLInputElement>(null)
    const disparador=useRef<HTMLElement|null>(null)
    const compraGuardada=useRef(false)
    const [msg,setMsg]=useState("")
    const [error,setError]=useState(false)
    const [version,setVersion]=useState(0)
    const insumos=useMemo(()=>insumosConCosto(bases,compras),[bases,compras])
    const seleccionado=insumos.find(i=>i.codigo===codigo)
    const faltantes=insumos.filter(esFaltante).length
    const {lista,encontrados,nombreNuevo}=useMemo(()=>buscarInventario(insumos,q,filtro,filtroTipo),[insumos,q,filtro,filtroTipo])
    const insumoRapido=compraRapida?.tipo==="existente"?insumos.find(i=>i.codigo===compraRapida.codigo):undefined
    const notificar=(s:string,e=false)=>{setMsg(s);setError(e)}
    function cambiar(v:Vista){setVista(v);setCodigo("");setAlta(false);setCompraRapida(null);setQ("");setFiltro("");setFiltroTipo("");setMsg("")}
    function abrirCompra(compra:CompraRapida,origen:HTMLElement){disparador.current=origen;compraGuardada.current=false;setMsg("");setCompraRapida(compra)}
    function reiniciar(){const d=datosIniciales();setBases(d.bases);setProveedores(d.proveedores);setFormulas(d.formulas);setPresentaciones(d.presentaciones);setCompras(d.compras);setMovimientos([]);setVersion(v=>v+1);cambiar("inventario")}
    function actualizarStock(codigo:string,stock:number){setBases(prev=>prev.map(i=>i.codigo===codigo?{...i,stock}:i))}
    function asegurarProveedor(nombre:string){setProveedores(prev=>prev.includes(nombre)?prev:[...prev,nombre])}
    function crearInsumo(i:Omit<InsumoBase,"codigo">,compra:CompraNueva|null,recibida:boolean,desdeBusqueda=false){
        const nuevo={...i,codigo:siguienteCodigo("I",bases)}
        if(desdeBusqueda&&!compra)return
        if(compra){
            const resultado=prepararCompra(nuevo,compra,recibida)
            if(!resultado.ok){notificar(resultado.mensaje,true);return}
            asegurarProveedor(compra.proveedor)
            setCompras(prev=>[resultado.registro.compra,...prev])
            if(resultado.registro.movimiento){
                const movimiento=resultado.registro.movimiento
                nuevo.stock=movimiento.saldo
                setMovimientos(prev=>[movimiento,...prev])
            }
        }
        setBases(prev=>[...prev,nuevo])
        setAlta(false)
        if(desdeBusqueda){
            compraGuardada.current=true;setCompraRapida(null);setCodigo("");setQ(nuevo.nombre);setFiltro("");setFiltroTipo("")
        }else setCodigo(nuevo.codigo)
        notificar("Insumo creado"+(compra?" con su primera compra"+(recibida?" y entrada al stock.":"."):"."))
    }
    function guardarCompra(codigoInsumo:string,c:CompraNueva,recibida:boolean){
        const insumo=bases.find(i=>i.codigo===codigoInsumo)
        if(!insumo)return
        const resultado=prepararCompra(insumo,c,recibida)
        if(!resultado.ok){notificar(resultado.mensaje,true);return}
        const {compra,movimiento}=resultado.registro
        asegurarProveedor(compra.proveedor)
        setCompras(prev=>[compra,...prev])
        if(movimiento){
            actualizarStock(codigoInsumo,movimiento.saldo)
            setMovimientos(prev=>[movimiento,...prev])
        }
        if(compraRapida)compraGuardada.current=true
        setCompraRapida(null)
        notificar("Compra de "+insumo.nombre+" registrada."+(movimiento?" Se sumó al stock.":" Se guardó solo en el historial."))
    }
    function guardarIdentificacion(codigoInsumo:string,identificacion:Identificacion){
        setBases(prev=>prev.map(i=>i.codigo===codigoInsumo?{...i,...identificacion}:i));notificar("Datos del insumo actualizados.")
    }
    function guardarAviso(codigoInsumo:string,minimo:number|null){
        setBases(prev=>prev.map(i=>i.codigo===codigoInsumo?{...i,minimo}:i));notificar(minimo===null?"Aviso de reposición desactivado.":"Aviso de reposición actualizado.")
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
        {vista==="inventario"&&alta&&<DemoAltaInsumo tipoInicial={filtroTipo||"Materia prima"} existentes={bases} proveedores={proveedores} crear={crearInsumo} cancelar={()=>setAlta(false)}/>}
        {vista==="inventario"&&!alta&&!seleccionado&&<>
            <div className="flex flex-wrap gap-2 justify-between items-start"><div><h2 className="text-xl font-semibold">Inventario</h2><p className="text-sm text-gray-600">Materias primas (incluye excipientes) y envases.</p></div><button className={boton} onClick={()=>{setAlta(true);setMsg("")}}><Plus size={17}/> Nuevo insumo</button></div>
            <Ayuda>Buscá el insumo y registrá la compra directamente en el listado. Los preparados usan el precio final más alto registrado.</Ayuda>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">{[["Insumos",insumos.length],["Faltantes",faltantes],["Sin contar",insumos.filter(i=>i.stock==null).length]].map(([l,v])=><div key={l} className="bg-white border rounded-xl p-3"><p className="text-xs text-gray-600">{l}</p><p className="text-2xl font-bold text-[#4A5D45]">{v}</p></div>)}</div>
            <div className="flex flex-wrap gap-2"><input ref={buscador} type="search" aria-label="Buscar insumo" maxLength={120} value={q} onChange={e=>setQ(e.target.value)} placeholder="Nombre, artículo o código…" className={campo+" flex-1 min-w-40"}/><select aria-label="Filtrar por tipo" value={filtroTipo} onChange={e=>setFiltroTipo(e.target.value as TipoInsumo|"")} className={campo+" sm:w-48"}><option value="">Todos los tipos</option><option value="Materia prima">Materias primas / drogas</option><option value="Envase">Envases</option></select><select aria-label="Filtrar inventario" value={filtro} onChange={e=>setFiltro(e.target.value)} className={campo+" sm:w-48"}><option value="">Todo el stock</option><option value="faltantes">Faltantes</option><option value="sin-contar">Sin contar</option></select></div>
            {lista.length>0?<div className="bg-white rounded-xl border divide-y overflow-hidden">{lista.map(i=><div key={i.codigo} className="flex flex-col sm:flex-row sm:items-center gap-2 p-3 sm:p-4">
                <button type="button" onClick={()=>{setCodigo(i.codigo);setMsg("")}} className="flex items-center justify-between gap-3 text-left min-w-0 flex-1 rounded-lg hover:bg-[#F5F5F0] px-1 py-1" aria-label={"Ver detalle de "+i.nombre}>
                    <div className="min-w-0"><strong className="break-words">{i.nombre}</strong>{i.tipo==="Envase"&&(i.articulo||i.nombreComercial)&&<p className="text-xs text-gray-600 break-words">{[i.articulo&&"Art. "+i.articulo,i.nombreComercial].filter(Boolean).join(" · ")}</p>}<p className="text-xs text-gray-600">{i.tipo} · Cotizar / {unidadPrecio(i.unidad)}: {money(i.costo==null?null:i.costo*factorPrecio(i.unidad))} (IVA incl.)</p></div>
                    <div className="text-right shrink-0"><p className="font-semibold">{cantidad(i.stock)} {i.stock!=null?i.unidad:""}</p><p className={"text-xs "+(estadoStock(i)==="Disponible"?"text-green-800":"text-amber-800")}>{estadoStock(i)}</p></div><ChevronRight size={17} className="shrink-0 text-gray-500"/>
                </button>
                <button type="button" className={secundario+" w-full sm:w-auto shrink-0"} aria-haspopup="dialog" aria-label={"Registrar compra de "+i.nombre} onClick={e=>abrirCompra({tipo:"existente",codigo:i.codigo},e.currentTarget)}><ShoppingCart size={16}/> Registrar compra</button>
            </div>)}</div>:<div className="bg-white rounded-xl border p-5 space-y-3">
                {nombreNuevo?<><p className="text-sm text-gray-700">No encontramos <strong className="break-words">{nombreNuevo}</strong> en el inventario.</p><button type="button" className={boton+" w-full sm:w-auto"} aria-haspopup="dialog" onClick={e=>abrirCompra({tipo:"nuevo",nombre:nombreNuevo},e.currentTarget)}><Plus size={17} className="shrink-0"/> Crear insumo y registrar compra</button></>:encontrados.length>0?<><p className="text-sm text-gray-700">Hay insumos que coinciden con la búsqueda, pero no con los filtros seleccionados.</p><button type="button" className={secundario} onClick={()=>{setFiltro("");setFiltroTipo("")}}>Ver coincidencias</button></>:<p className="text-sm text-gray-600">No hay insumos que coincidan con la búsqueda.</p>}
            </div>}

        </>}
        {vista==="inventario"&&seleccionado&&!alta&&<>
            <div className="flex flex-wrap gap-2 justify-between"><button onClick={()=>{setCodigo("");setMsg("")}} className="underline text-sm">← Volver a inventario</button><button className={secundario} onClick={()=>{setCodigo("");setAlta(true);setMsg("")}}><Plus size={16}/> Nuevo insumo</button></div>
            <DemoDetalleInsumo key={seleccionado.codigo} insumo={seleccionado} proveedores={proveedores} compras={compras.filter(c=>c.insumo===seleccionado.codigo)} movimientos={movimientos.filter(m=>m.insumo===seleccionado.codigo)} guardarCompra={(c,recibida)=>guardarCompra(seleccionado.codigo,c,recibida)} guardarMovimiento={guardarMovimiento} guardarAviso={minimo=>guardarAviso(seleccionado.codigo,minimo)} guardarIdentificacion={datos=>guardarIdentificacion(seleccionado.codigo,datos)} abrirPreparados={()=>cambiar("preparados")} notificar={notificar}/>
        </>}
        {vista==="proveedores"&&<div className="grid md:grid-cols-2 gap-3 items-start"><section className={panel}><h2 className="font-semibold">Nuevo proveedor</h2><form className="space-y-3" onSubmit={e=>enviar(e,d=>{const n=String(d.get("nombre")).trim();if(!n||proveedores.some(p=>p.toLowerCase()===n.toLowerCase())){notificar("Ese proveedor ya existe o el nombre está vacío.",true);return}setProveedores(p=>[...p,n]);notificar("Proveedor creado.")})}><Campo nombre="Nombre"><input required name="nombre" className={campo}/></Campo><button className={boton}>Crear proveedor</button></form></section><section className={panel}><h2 className="font-semibold">Proveedores</h2>{proveedores.map(p=><div key={p} className="border-t pt-2"><p className="font-semibold text-sm">{p}</p><p className="text-sm text-gray-600">{compras.filter(c=>c.proveedor===p).length} compras</p><div className="flex flex-wrap gap-2 mt-2">{insumos.filter(i=>compras.some(c=>c.proveedor===p&&c.insumo===i.codigo)).map(i=><button key={i.codigo} className="text-sm underline text-[#4A5D45]" onClick={()=>{cambiar("inventario");setCodigo(i.codigo)}}>{i.nombre}</button>)}</div></div>)}</section></div>}
        <Dialog open={compraRapida!==null} onOpenChange={abierto=>{if(!abierto)setCompraRapida(null)}}>
            <DialogContent className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain p-4 sm:p-6 sm:max-w-2xl" onPointerDownOutside={e=>e.preventDefault()} onCloseAutoFocus={e=>{
                e.preventDefault()
                if(compraGuardada.current&&buscador.current){buscador.current.focus();buscador.current.select()}
                else if(disparador.current?.isConnected)disparador.current.focus()
                else buscador.current?.focus()
            }}>
                <DialogHeader className="text-left pr-8">
                    <DialogTitle>{compraRapida?.tipo==="nuevo"?"Nuevo insumo y primera compra":"Registrar compra"}</DialogTitle>
                    <DialogDescription className="break-words">{compraRapida?.tipo==="nuevo"?"Completá los datos básicos y la primera compra.":insumoRapido?.nombre??"Insumo"}</DialogDescription>
                </DialogHeader>
                {compraRapida?.tipo==="nuevo"?<DemoAltaInsumo key="alta-rapida" tipoInicial={filtroTipo||"Materia prima"} existentes={bases} proveedores={proveedores} nombreInicial={compraRapida.nombre} primeraObligatoria crear={(i,c,recibida)=>crearInsumo(i,c,recibida,true)} cancelar={()=>setCompraRapida(null)}/>:insumoRapido?<DemoFormularioCompra key={insumoRapido.codigo} insumo={insumoRapido} proveedores={proveedores} guardar={(c,recibida)=>guardarCompra(insumoRapido.codigo,c,recibida)} cancelar={()=>setCompraRapida(null)}/>:null}
            </DialogContent>
        </Dialog>
        {/* Keep the prepared-product draft while creating missing inventory items. */}
        <div hidden={vista!=="preparados"} className="space-y-4"><DemoPreparados key={version} formulas={formulas} insumos={insumos} presentaciones={presentaciones} guardar={guardarFicha} abrirInventario={()=>cambiar("inventario")}/></div>
    </main>
}
