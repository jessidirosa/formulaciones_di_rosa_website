"use client"
import { useState } from "react"
import { boton, campo } from "@/components/admin/laboratorio/estilos"
import { Ayuda, Campo, enviar, panel, secundario, Unidades } from "./DemoCampos"
import { DecimalCampo } from "./DemoDecimal"
import { CompraCampos, PrecioCampos, leerCompra, leerPrecio } from "./DemoCompraCampos"
import { numeroValido, TIPOS, type InsumoBase, type TipoInsumo, type Unidad, type CompraNueva } from "./modelo-demo"
import { decimal, precioValido } from "./precios-demo"
import { nombreDuplicado, normalizarBusqueda } from "./inventario-demo"

export default function DemoAltaInsumo({ existentes, proveedores, crear, cancelar, nombreInicial="", primeraObligatoria=false }: {
    existentes: InsumoBase[]; proveedores:string[]; nombreInicial?:string; primeraObligatoria?:boolean; crear: (i: Omit<InsumoBase,"codigo">, compra:CompraNueva|null) => void; cancelar: () => void
}) {
    const [tipo, setTipo] = useState<TipoInsumo>("Materia prima")
    const [unidad, setUnidad] = useState<Unidad>("g")
    const [primeraOpcional,setPrimera]=useState(false)
    const primera=primeraObligatoria||primeraOpcional
    const [error, setError] = useState("")
    return <section className={primeraObligatoria?"min-w-0 space-y-4":panel}>
        {!primeraObligatoria&&<><div className="flex items-center justify-between gap-3"><h2 className="font-bold text-lg">Nuevo insumo</h2><button type="button" className={secundario} onClick={cancelar}>Cancelar</button></div>
        <Ayuda>Creá el insumo una sola vez. El historial registra los proveedores, fechas y precios sin duplicar el insumo.</Ayuda></>}
        <form className="space-y-4" onSubmit={e => enviar(e, d => {
            const nombre = String(d.get("nombre") ?? "").trim()
            const minimo = decimal(d.get("minimo"))
            const precio = leerPrecio(d)
            if (!normalizarBusqueda(nombre) || nombre.length>120 || !numeroValido(minimo, unidad, true) || precio!==null&&!precioValido(precio)) { setError("Revisá el nombre, mínimo, precio e IVA."); return }
            if (nombreDuplicado(existentes,nombre)) { setError("Ya existe un insumo con ese nombre."); return }
            const compra=primera?leerCompra(d,unidad,proveedores):null
            if(primera&&!compra){setError("Completá el proveedor, la fecha y el precio de la compra; revisá los decimales.");return}
            crear({ nombre, tipo, unidad, stock: null, minimo, referencia:primera?null:precio },compra)
        })}>
            <Campo nombre="Nombre"><input name="nombre" defaultValue={nombreInicial} autoFocus required maxLength={120} placeholder="Ej. Insumo de prueba C" className={campo}/></Campo>
            <div className="grid sm:grid-cols-2 gap-3">
                <Campo nombre="Tipo"><select name="tipo" className={campo} value={tipo} onChange={e => { const t = e.target.value as TipoInsumo; setTipo(t); if(t === "Envase") setUnidad("u") }}>{TIPOS.map(t => <option key={t}>{t}</option>)}</select></Campo>
                <Campo nombre="Unidad de control">{tipo === "Envase" ? <select className={campo} value="u" onChange={() => {}}><option value="u">Unidades (u)</option></select> : <Unidades value={unidad} onChange={setUnidad}/>}</Campo>
                <Campo nombre={`Stock mínimo (${unidad})`}><DecimalCampo name="minimo" defaultValue="0" entero={unidad==="u"} required/></Campo>
            </div>
            <div className="border-t pt-4 space-y-3">
                <h3 className="font-semibold">{primeraObligatoria?"Primera compra":"Precio inicial"}</h3>
                {!primeraObligatoria&&<label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={primera} onChange={e=>setPrimera(e.target.checked)}/> Registrar este precio como primera compra (con proveedor y fecha).</label>}
                {primera&&<CompraCampos proveedores={proveedores} unidad={unidad}/>}
                <PrecioCampos unidad={unidad} requerido={primera}/>
                {!primera&&<p className="text-xs text-gray-600">Sin proveedor y fecha se guarda como referencia de costo, no como una compra real. Podés registrar compras más adelante.</p>}
            </div>
            <p className="text-xs text-gray-600">El stock empieza sin contar. Registrá las existencias físicas desde la ficha del insumo.</p>
            {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
            <div className="flex flex-wrap gap-2 sm:justify-end">{primeraObligatoria&&<button type="button" className={secundario+" flex-1 sm:flex-none"} onClick={cancelar}>Cancelar</button>}<button type="submit" className={boton+(primeraObligatoria?" flex-1 sm:flex-none":"")}>{primeraObligatoria?"Crear insumo y guardar compra":"Crear insumo"}</button></div>
        </form>
    </section>
}
