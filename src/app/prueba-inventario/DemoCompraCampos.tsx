"use client"
import { useState } from "react"
import { campo } from "@/components/admin/laboratorio/estilos"
import { Campo } from "./DemoCampos"
import { DecimalCampo } from "./DemoDecimal"
import { compraValida, decimal, decimalPrecio, fechaLocal, precioFinal, precioValido, unidadPrecio, type CompraNueva, type Precio } from "./precios-demo"
import { money, type Unidad } from "./modelo-demo"

export function leerPrecio(d:FormData):Precio|null {
    const raw=String(d.get("precio")??"").trim()
    if(!raw) return null
    return {precio:decimalPrecio(raw),iva:decimal(d.get("iva")),incluyeIva:d.get("incluyeIva")==="si"}
}
export function leerCompra(d:FormData,unidad:Unidad,proveedores:string[]):CompraNueva|null {
    const p=leerPrecio(d)
    if(!p) return null
    const elegido=String(d.get("proveedor")??"")
    const nuevo=String(d.get("nuevoProveedor")??"").trim()
    const proveedor=elegido==="__nuevo__" ? proveedores.find(v=>v.toLocaleLowerCase("es")===nuevo.toLocaleLowerCase("es"))??nuevo : proveedores.includes(elegido)?elegido:""
    const raw=String(d.get("cantidadCompra")??"").trim()
    const c={...p,proveedor,fecha:String(d.get("fechaCompra")??""),cantidad:raw?decimal(raw):null}
    return proveedor.length<=120&&compraValida(c,unidad)?c:null
}

export function PrecioCampos({unidad,requerido=false}:{unidad:Unidad;requerido?:boolean}) {
    const [precio,setPrecio]=useState("")
    const [iva,setIva]=useState("21")
    const [incluye,setIncluye]=useState(false)
    const p={precio:decimalPrecio(precio),iva:decimal(iva),incluyeIva:incluye}
    return <div className="space-y-3">
        <div className="grid sm:grid-cols-2 gap-3">
            <Campo nombre={`Precio por ${unidadPrecio(unidad)} (ARS${requerido?"":", opcional"})`}><input name="precio" type="text" inputMode="decimal" title="Formato argentino: 12.000,50 o 12000,50" maxLength={24} className={campo} value={precio} onChange={e=>setPrecio(e.target.value)} required={requerido} placeholder="Ej. 12.000,50"/></Campo>
            <Campo nombre="El precio ingresado"><select name="incluyeIva" className={campo} value={incluye?"si":"no"} onChange={e=>setIncluye(e.target.value==="si")}><option value="no">No incluye IVA</option><option value="si">Ya incluye IVA</option></select></Campo>
            <Campo nombre="IVA (%)"><input name="iva" type="text" inputMode="decimal" pattern="([0-9]+([.,][0-9]{1,6})?|[.,][0-9]{1,6})" className={campo} value={iva} onChange={e=>setIva(e.target.value)} required={requerido||!!precio.trim()} maxLength={8}/></Campo>
            <div className="rounded-lg bg-[#F5F5F0] px-3 py-2"><p className="text-xs text-gray-600">Precio final por {unidadPrecio(unidad)} (IVA incluido)</p><p className="font-bold text-lg text-[#4A5D45]">{money(precioValido(p)?precioFinal(p):null)}</p></div>
        </div>
        <p className="text-xs text-gray-600">Para precios usá coma decimal; el punto separa miles (12.000,50). Ajustá el porcentaje al que figura en el comprobante. El 21% inicial es editable; si no corresponde IVA, ingresá 0.</p>
    </div>
}

export function CompraCampos({proveedores,unidad,sumarStock=true}:{proveedores:string[];unidad:Unidad;sumarStock?:boolean}) {
    const [proveedor,setProveedor]=useState("")
    return <div className="space-y-3">
        <div className="grid sm:grid-cols-2 gap-3">
            <Campo nombre="Proveedor"><select name="proveedor" className={campo} value={proveedor} onChange={e=>setProveedor(e.target.value)} required><option value="">Seleccioná un proveedor</option>{proveedores.slice().sort((a,b)=>a.localeCompare(b,"es")).map(p=><option key={p}>{p}</option>)}<option value="__nuevo__">+ Nuevo proveedor</option></select></Campo>
            <Campo nombre="Fecha de compra"><input name="fechaCompra" required type="date" className={campo} defaultValue={fechaLocal()} max={fechaLocal()}/></Campo>
            {proveedor==="__nuevo__"&&<div className="sm:col-span-2"><Campo nombre="Nombre del nuevo proveedor"><input name="nuevoProveedor" className={campo} maxLength={120} required/></Campo></div>}
            <Campo nombre={`Cantidad comprada (${unidadPrecio(unidad)}${sumarStock?"":", opcional"})`}><DecimalCampo name="cantidadCompra" required={sumarStock} entero={unidad==="u"} placeholder={unidad==="u"?"Ej. 20":"Ej. 0,25"}/></Campo>
        </div>
        {!sumarStock&&<p className="text-xs text-gray-600">Para una compra histórica podés registrar el precio y la fecha aunque no recuerdes la cantidad.</p>}
    </div>
}

export function EntradaStockCampos({sumarStock,onChange,stock}:{sumarStock:boolean;onChange:(v:boolean)=>void;stock:number|null}) {
    return <div className="rounded-xl border border-[#D6D6C2] bg-[#F5F5F0] p-3 space-y-1">
        <label className="flex items-start gap-2 text-sm font-medium"><input className="mt-1" type="checkbox" name="recibido" value="si" checked={sumarStock} onChange={e=>onChange(e.target.checked)}/> Sumar al stock</label>
        <p className="text-xs text-gray-600">{sumarStock?(stock==null?"Si no había stock registrado, esta compra lo inicia. Las compras anteriores no se suman.":"La cantidad comprada se agrega al stock con conversión automática."):"Se guarda la compra solo en el historial, sin cambiar existencias."}</p>
    </div>
}
