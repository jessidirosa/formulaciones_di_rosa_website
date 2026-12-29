"use client"
import { useState } from "react"
import FormularioLab from "./FormularioLab"
import {campo} from "./estilos"
type Producto={id:number;nombre:string;presentaciones:{id:number;nombre:string}[]}
export default function VincularProducto({codigo,productos,productoId,presentacionId}:{codigo:string;productos:Producto[];productoId:number|null;presentacionId:number|null}){
    const [producto,setProducto]=useState(String(productoId??"")), [presentacion,setPresentacion]=useState(String(presentacionId??""))
    const opciones=productos.find(p=>String(p.id)===producto)?.presentaciones??[]
    return <FormularioLab accion="vincular-presentacion" submit="Guardar vínculo">
        <input type="hidden" name="codigo" value={codigo}/>
        <label className="block text-sm font-medium">Producto de la tienda<select name="productoId" value={producto} onChange={e=>{setProducto(e.target.value);setPresentacion("")}} className={campo+" mt-1"}><option value="">Sin vincular</option>{productos.map(p=><option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
        {opciones.length>0&&<label className="block text-sm font-medium">Presentación de la tienda<select required name="presentacionId" value={presentacion} onChange={e=>setPresentacion(e.target.value)} className={campo+" mt-1"}><option value="">Elegí presentación</option>{opciones.map(p=><option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>}
    </FormularioLab>
}
