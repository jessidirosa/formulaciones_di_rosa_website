"use client"
import { useState } from "react"
import { boton } from "@/components/admin/laboratorio/estilos"
import { enviar, secundario } from "./DemoCampos"
import { CompraCampos, EntradaStockCampos, PrecioCampos, leerCompra } from "./DemoCompraCampos"
import { prepararCompra } from "./inventario-demo"
import type { CompraNueva, InsumoBase } from "./modelo-demo"

type Props={
    insumo:Pick<InsumoBase,"codigo"|"unidad"|"stock">
    proveedores:string[]
    guardar:(c:CompraNueva,recibida:boolean)=>void
    cancelar:()=>void
}

export default function DemoFormularioCompra({insumo,proveedores,guardar,cancelar}:Props) {
    const [error,setError]=useState("")
    const [sumarStock,setSumarStock]=useState(true)
    return <form className="space-y-4" onSubmit={e=>enviar(e,d=>{
        setError("")
        const c=leerCompra(d,insumo.unidad,proveedores)
        const recibida=d.get("recibido")==="si"
        if(!c){setError("Revisá el proveedor, la fecha, la cantidad, el precio y el IVA.");return}
        const resultado=prepararCompra(insumo,c,recibida)
        if(!resultado.ok){setError(resultado.mensaje);return}
        guardar(c,recibida)
    })}>
        <EntradaStockCampos sumarStock={sumarStock} onChange={setSumarStock} stock={insumo.stock}/>
        <CompraCampos proveedores={proveedores} unidad={insumo.unidad} sumarStock={sumarStock}/>
        <PrecioCampos unidad={insumo.unidad} requerido/>

        {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
        <div className="flex flex-wrap gap-2 sm:justify-end">
            <button type="button" className={secundario+" flex-1 sm:flex-none"} onClick={cancelar}>Cancelar</button>
            <button type="submit" className={boton+" flex-1 sm:flex-none"}>Guardar compra</button>
        </div>
    </form>
}
