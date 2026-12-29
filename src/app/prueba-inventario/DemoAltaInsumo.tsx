"use client"
import { useState } from "react"
import { boton, campo } from "@/components/admin/laboratorio/estilos"
import { Ayuda, Campo, enviar, panel, secundario, Unidades } from "./DemoCampos"
import { numeroValido, TIPOS, type Insumo, type TipoInsumo, type Unidad } from "./modelo-demo"

export default function DemoAltaInsumo({ existentes, crear, cancelar }: { existentes: Insumo[]; crear: (i: Omit<Insumo,"codigo">) => void; cancelar: () => void }) {
    const [tipo, setTipo] = useState<TipoInsumo>("Materia prima")
    const [unidad, setUnidad] = useState<Unidad>("g")
    const [error, setError] = useState("")
    return <section className={panel}>
        <div className="flex items-center justify-between gap-3"><h2 className="font-bold text-lg">Nuevo insumo</h2><button type="button" className={secundario} onClick={cancelar}>Cancelar</button></div>
        <Ayuda>Registrá la droga, excipiente o envase una sola vez. Podrás seleccionarlo después en todas las fórmulas o presentaciones que lo utilicen.</Ayuda>
        <form className="space-y-4" onSubmit={e => enviar(e, d => {
            const nombre = String(d.get("nombre") ?? "").trim()
            const minimo = Number(d.get("minimo"))
            const costo = d.get("costo") === "" ? null : Number(d.get("costo"))
            if (!nombre || !numeroValido(minimo, unidad, true) || costo != null && !numeroValido(costo, undefined, true)) { setError("Revisá el nombre, mínimo y costo."); return }
            if (existentes.some(i => i.nombre.toLocaleLowerCase("es") === nombre.toLocaleLowerCase("es"))) { setError("Ya existe un insumo con ese nombre."); return }
            crear({ nombre, tipo, unidad, stock: null, minimo, costo })
        })}>
            <Campo nombre="Nombre"><input name="nombre" autoFocus required maxLength={120} placeholder="Ej. Insumo de prueba C" className={campo}/></Campo>
            <div className="grid sm:grid-cols-2 gap-3">
                <Campo nombre="Tipo"><select name="tipo" className={campo} value={tipo} onChange={e => { const t = e.target.value as TipoInsumo; setTipo(t); if(t === "Envase") setUnidad("u") }}>{TIPOS.map(t => <option key={t}>{t}</option>)}</select></Campo>
                <Campo nombre="Unidad de control">{tipo === "Envase" ? <select className={campo} value="u" onChange={() => {}}><option value="u">Unidades (u)</option></select> : <Unidades value={unidad} onChange={setUnidad}/>}</Campo>
                <Campo nombre={`Stock mínimo (${unidad})`}><input name="minimo" defaultValue="0" required type="number" min="0" step={unidad === "u" ? "1" : "0.001"} className={campo}/></Campo>
                <Campo nombre={`Costo inicial por ${unidad} (ARS, opcional)`}><input name="costo" type="number" min="0" step="0.000001" placeholder="Sin costo confirmado" className={campo}/></Campo>
            </div>
            <p className="text-xs text-gray-600">El nuevo insumo empieza sin contar. Registrá las existencias físicas después de guardarlo.</p>
            {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
            <button className={boton}>Crear insumo</button>
        </form>
    </section>
}
