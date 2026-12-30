"use client"
import {useRef,useState} from "react"
import {useRouter} from "next/navigation"
import {boton,campo} from "./estilos"

const labels:Record<string,string>={insumos:"Insumos",proveedores:"Proveedores identificados",compras:"Compras históricas",formulas:"Fórmulas",componentes:"Líneas de componentes",envases:"Conjuntos de envases",piezas:"Piezas de envases",presentaciones:"Presentaciones",kits:"Componentes de kits"}
export default function ImportarLab(){
    const input=useRef<HTMLInputElement>(null), router=useRouter()
    const [busy,setBusy]=useState(false),[error,setError]=useState(""),[preview,setPreview]=useState<{hash:string;resumen:Record<string,number>;advertencias?:Record<string,number>}|null>(null),[confirmar,setConfirmar]=useState(false)
    async function enviar(accion:"previsualizar"|"importar"){
        const archivo=input.current?.files?.[0]
        if(!archivo||busy)return
        if(accion==="importar"&&(!preview||!confirmar))return
        setBusy(true);setError("")
        try{
            const fd=new FormData();fd.set("archivo",archivo);fd.set("accion",accion)
            if(preview&&accion==="importar")fd.set("hash",preview.hash)
            const r=await fetch("/api/admin/laboratorio/importar",{method:"POST",body:fd})
            const body=await r.json().catch(()=>({error:"El archivo no pudo procesarse."}))
            if(!r.ok)throw Error(body.error||"No se pudo procesar.")
            if(accion==="previsualizar"){setPreview(body);setConfirmar(false)}
            else {setPreview(null);router.refresh()}
        }catch(e){setError(e instanceof Error?e.message:"No se pudo importar.")}
        finally{setBusy(false)}
    }
    return <div className="space-y-4">
        <label className="block text-sm font-medium">Excel de gestión (.xlsx, hasta 4 MB)<input ref={input} type="file" accept=".xlsx" className={campo+" mt-1"} disabled={busy} onChange={()=>{setPreview(null);setConfirmar(false);setError("")}}/></label>
        <button type="button" className={boton} disabled={busy} onClick={()=>enviar("previsualizar")}>{busy?"Procesando…":"Revisar archivo"}</button>
        {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
        {preview&&<div className="rounded-xl border p-4 space-y-4">
            <h3 className="font-semibold">Vista previa · todavía no se guardó nada</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{Object.entries(preview.resumen).map(([k,v])=><div key={k} className="p-3 rounded-lg bg-[#F5F5F0]"><p className="text-xl font-semibold">{v}</p><p className="text-xs text-gray-600">{labels[k]||k}</p></div>)}</div>
            {preview.advertencias&&Object.values(preview.advertencias).some(Boolean)&&<div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 space-y-1"><p className="font-semibold">Datos para revisar después de importar</p>{!!preview.advertencias.comprasSinPrecioFinal&&<p>{preview.advertencias.comprasSinPrecioFinal} compras sin precio final informado.</p>}{!!preview.advertencias.comprasSinProveedor&&<p>{preview.advertencias.comprasSinProveedor} compras sin proveedor identificado.</p>}{!!preview.advertencias.componentesSinInsumo&&<p>{preview.advertencias.componentesSinInsumo} líneas de fórmula sin coincidencia única de insumo.</p>}</div>}<p className="text-sm text-gray-700">Las compras quedan como historial; el stock, las unidades de insumos y las equivalencias quedan pendientes de confirmar. Los precios públicos no cambian.</p>
            <label className="flex gap-2 text-sm items-start"><input type="checkbox" checked={confirmar} onChange={e=>setConfirmar(e.target.checked)} className="mt-1"/> Confirmo la importación inicial. Conservaré el Excel original para las fotos y criterios históricos.</label>
            <button type="button" className={boton} disabled={!confirmar||busy} onClick={()=>enviar("importar")}>Importar referencias al laboratorio</button>
        </div>}
    </div>
}
