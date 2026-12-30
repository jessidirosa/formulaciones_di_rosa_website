"use client"
import {useState} from "react"
import {CompraCampos,EntradaStockCampos,PrecioCampos} from "@/app/prueba-inventario/DemoCompraCampos"
import DemoAvisoReposicion from "@/app/prueba-inventario/DemoAvisoReposicion"
import DemoIdentificacionInsumo from "@/app/prueba-inventario/DemoIdentificacionInsumo"
import {Campo,Unidades,secundario} from "@/app/prueba-inventario/DemoCampos"
import type {Unidad} from "@/app/prueba-inventario/modelo-demo"
import {campo} from "./estilos"
import FormularioLab from "./FormularioLab"
export type CompraItem={codigo:string;nombre:string;tipo:string;unidad:string|null;stock:string|null}
export default function CompraInsumo({item,proveedores,nombreInicial="",primeraObligatoria=false,tipoInicial="MATERIA_PRIMA",onSaved,onCancel}:{item?:CompraItem;proveedores:string[];nombreInicial?:string;primeraObligatoria?:boolean;tipoInicial?:string;onSaved?:(destino?:string)=>void;onCancel?:()=>void}){
    const nuevo=!item
    const [tipo,setTipo]=useState(item?.tipo??tipoInicial)
    const [unidad,setUnidad]=useState<Unidad>(item?.unidad as Unidad||(tipo==="ENVASE"?"u":"g"))
    const [primera,setPrimera]=useState(!nuevo||primeraObligatoria)
    const [sumarStock,setSumarStock]=useState(true)
    return <FormularioLab accion={nuevo?"alta-insumo":"compra-unitaria"} submit={nuevo?(primera?"Crear insumo y guardar compra":"Crear insumo"):"Guardar compra"} onSaved={onSaved}>
        {item&&<input type="hidden" name="codigo" value={item.codigo}/>}
        {nuevo&&<>
            <Campo nombre="Nombre"><input name="nombre" required maxLength={120} className={campo} defaultValue={nombreInicial} autoFocus/></Campo>
            <div className="grid sm:grid-cols-2 gap-3">
                <Campo nombre="Tipo"><select name="tipo" value={tipo} className={campo} onChange={e=>{setTipo(e.target.value);setUnidad(e.target.value==="ENVASE"?"u":"g")}}><option value="MATERIA_PRIMA">Materia prima</option><option value="ENVASE">Envase</option></select></Campo>
                <DemoAvisoReposicion key={unidad} unidad={unidad}/>
            </div>
            <DemoIdentificacionInsumo key={tipo+unidad} tipo={tipo==="ENVASE"?"Envase":"Materia prima"} unidad={unidad}/>
        </>}
        {nuevo||!item?.unidad?<Campo nombre="Unidad de control">{tipo==="ENVASE"?<><input type="hidden" name="unidad" value="u"/><span className="block text-sm">Unidades (u)</span></>:<Unidades value={unidad} onChange={setUnidad}/>}</Campo>:<input type="hidden" name="unidad" value={unidad}/>}
        {nuevo&&!primeraObligatoria&&<label className="flex gap-2 items-start text-sm"><input type="checkbox" checked={primera} onChange={e=>setPrimera(e.target.checked)} className="mt-1"/> Registrar el precio inicial como primera compra</label>}
        {nuevo&&primera&&<input type="hidden" name="primera" value="si"/>}
        {primera&&<><EntradaStockCampos sumarStock={sumarStock} onChange={setSumarStock} stock={item?.stock==null?null:Number(item.stock)}/><CompraCampos unidad={unidad} proveedores={proveedores} sumarStock={sumarStock}/></>}
        <PrecioCampos unidad={unidad} requerido={primera}/>
        {primera&&<Campo nombre="Notas de compra (opcional)"><textarea name="notasCompra" className={campo} rows={2} maxLength={1000}/></Campo>}
        {onCancel&&<button className={secundario} type="button" onClick={onCancel}>Cancelar</button>}
    </FormularioLab>
}
