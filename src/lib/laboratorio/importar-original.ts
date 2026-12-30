import type { Prisma } from "@prisma/client"
import type { Workbook, Worksheet } from "exceljs"
import { claveProveedor, LabError } from "./calculos"
import { normalizarInsumo } from "./busqueda-insumos"

type Scalar = string | number | boolean | null
type Compra = Prisma.LabCompraCreateManyInput & {claveProveedor: string | null}
type Datos = {
    insumos: Prisma.LabInsumoCreateManyInput[]; proveedores: {clave:string;nombre:string}[];
    compras: Compra[]; formulas: Prisma.LabFormulaCreateManyInput[];
    componentes: Prisma.LabComponenteCreateManyInput[]; envases: Prisma.LabEnvaseCreateManyInput[];
    piezas: Prisma.LabEnvasePiezaCreateManyInput[]; presentaciones: Prisma.LabPresentacionCreateManyInput[];
    kits: Prisma.LabKitPiezaCreateManyInput[];
}
const normal = normalizarInsumo
const text = (v: Scalar) => v == null ? "" : String(v).trim()
function value(s: Worksheet, row:number, col:number): Scalar {
    const cell=s.getRow(row).getCell(col), raw=cell.value
    const v=raw && typeof raw==="object" && "result" in raw ? raw.result : raw
    if(v instanceof Date)return v.toISOString()
    if(typeof v==="string"||typeof v==="boolean"||typeof v==="number")return v
    if(v&&typeof v==="object"&&"error" in v)return String(v.error)
    if(cell.formula)return null
    return cell.text || null
}
const price=(v:Scalar,scale=8):string|null=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<1e12?v.toFixed(scale):null
const date=(v:Scalar):Date|null=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T/.test(v)&&Number.isFinite(Date.parse(v))?new Date(v.slice(0,10)+"T00:00:00Z"):null
function source(s:Worksheet,r:number,cols:number[]) {
    const datos:Record<string,Scalar>={}
    for(const c of cols){
        const cell=s.getRow(r).getCell(c)
        datos[cell.address]=value(s,r,c)
        if(cell.formula)datos[cell.address+"_formula"]=cell.formula
    }
    return {hoja:s.name,fila:r,datos}
}
function size(name:string):{cantidad:string|null; unidad:string|null} {
    const m=name.match(/(?:^|\s|X)\s*(\d+(?:[.,]\d+)?)\s*(ML|CC|G(?:R)?|KG|COMP(?:RIMIDOS)?|CAPS(?:ULAS)?)\b/i)
    if(!m)return {cantidad:null,unidad:null}
    const tipo=m[2].toLowerCase(), n=Number(m[1].replace(",","."))
    if(n<=0||n>1e9)return {cantidad:null,unidad:null}
    return {cantidad:String(tipo==="kg"?n*1000:n),unidad:tipo==="ml"||tipo==="cc"?"ml":tipo==="g"||tipo==="gr"||tipo==="kg"?"g":"u"}
}
// Read the original source, never evaluate spreadsheet formulas or access external links.
// Ambiguous prices, units, amounts and formula references are left for human confirmation.
export function leerExcelOriginal(w:Workbook):Datos {
    const d:Datos={insumos:[],proveedores:[],compras:[],formulas:[],componentes:[],envases:[],piezas:[],presentaciones:[],kits:[]}
    const sheet=(n:string)=>{
        const s=w.getWorksheet(n)
        if(!s||s.rowCount>5000||s.columnCount>80)throw new LabError("Falta la hoja "+n+" o excede los límites.")
        return s
    }
    const drogas=sheet("COMPRA DROGAS"), env=sheet("COMPRA ENVASES"), formulas=sheet("FORMULAS Y COSTOS")
    if(normal(text(value(drogas,3,2)))!=="descripcion"||normal(text(value(env,4,3)))!=="articulo"||normal(text(value(formulas,3,2)))!=="droga")throw new LabError("El Excel original no tiene los encabezados esperados.")
    const materias=new Map<string,Prisma.LabInsumoCreateManyInput>(), envases=new Map<string,Prisma.LabInsumoCreateManyInput>()
    const proveedores=new Map<string,{clave:string;nombre:string}>()
    function purchase(s:Worksheet,r:number,i:Prisma.LabInsumoCreateManyInput, fecha:Date|null, neto:string|null, final:string|null, proveedor:string, notas:string) {
        const clave=proveedor?claveProveedor(proveedor):null
        if(clave&&!proveedores.has(clave))proveedores.set(clave,{clave,nombre:proveedor})
        if(final!==null&&(i.referenciaExcel==null||Number(final)>Number(i.referenciaExcel)))i.referenciaExcel=final
        const origen=source(s,r,s===drogas?[1,2,3,4,5,6,7,8]:[2,3,4,5,6,7,8,9,10])
        if(!fecha){
            // An undated row is not a purchase. Preserve it as reference on the item, not a fictitious date.
            i.origen={...origen,pendiente:"Fecha de compra no disponible"}
            i.notas=[i.notas,"Fecha de compra original pendiente"].filter(Boolean).join("; ")
            return
        }
        d.compras.push({insumoCodigo:i.codigo,fecha,claveProveedor:clave,importe:null,precioNeto:neto,precioFinal:final,unidadPrecio:s===drogas?"kg/l":"u",historica:true,cantidad:null,unidad:null,origen,notas: [notas,final===null?"Precio final no informado; no se supone IVA":null].filter(Boolean).join(". ")||null})
    }
    for(let r=4;r<=drogas.rowCount;r++){
        const desc=text(value(drogas,r,2)), f=date(value(drogas,r,1)), n=price(value(drogas,r,4)), p=price(value(drogas,r,6)), proveedor=text(value(drogas,r,5))
        if(!desc&&!f&&n===null&&p===null)continue
        const key=desc?normal(desc):"sin-nombre-fila-"+r
        let i=materias.get(key)
        if(!i){i={codigo:"D-"+r,nombre:desc||"Compra sin identificar · fila "+r,tipo:"MATERIA_PRIMA",unidad:null,stock:null,minimo:null,origen:source(drogas,r,[1,2,3,4,5,6,7,8]),notas:desc?null:"Revisar descripción faltante del Excel"};materias.set(key,i);d.insumos.push(i)}
        purchase(drogas,r,i,f,n,p,proveedor,"Precio histórico por kg/l; confirmar unidad de control")
    }
    for(let r=5;r<=env.rowCount;r++){
        const interno=text(value(env,r,2)), articulo=text(value(env,r,3)), comercial=text(value(env,r,4)), f=date(value(env,r,5)),n=price(value(env,r,6)),p=price(value(env,r,7))
        if(!interno&&!articulo&&!comercial&&!f)continue
        // Article alone can be shared by different vendors or items (e.g. generic vendor code).
        const key=normal(articulo)+"|"+normal(comercial||interno)
        let i=envases.get(key)
        if(!i){i={codigo:"E-I-"+r,nombre:interno||comercial||articulo||"Envase sin identificar · fila "+r,tipo:"ENVASE",unidad:"u",articulo:articulo||null,nombreComercial:comercial||null,stock:null,minimo:null,origen:source(env,r,[2,3,4,5,6,7,8,9,10])};envases.set(key,i);d.insumos.push(i)}
        purchase(env,r,i,f,n,p,"","Precio histórico por unidad; proveedor no identificado")
    }
    const matches=new Map<string,Set<Prisma.LabInsumoCreateManyInput>>()
    for(const i of d.insumos)for(const alias of [i.nombre,i.articulo,i.nombreComercial]){
        if(!alias)continue
        const key=normal(alias), set=matches.get(key)??new Set()
        set.add(i);matches.set(key,set)
    }
    const seen=new Set<number>()
    function addFormula(s:Worksheet,r:number,name:string,rows:number[],complex:boolean,totalRow=r){
        const prefix=s===formulas?"F":"F1000", codigo=prefix+"-"+r
        const medida=size(name), nota=complex?"Cálculo derivado o referencias múltiples; verificar cantidades, cantidades de envase y escalado.":"Confirmar cantidades y unidades del Excel antes de costear."
        const componentes:Datos["componentes"]=[], piezas=new Map<string,Prisma.LabEnvasePiezaCreateManyInput>()
        const envaseCodigo="EC-"+codigo
        for(const row of rows){
            const desc=text(value(s,row,2))
            if(!desc)continue
            if(s===formulas)seen.add(row)
            const ids=matches.get(normal(desc)), i=ids?.size===1?[...ids][0]:null
            const cantidad=price(value(s,row,3),6)
            const tipo=i?.tipo==="ENVASE"?"Envase":"Insumo"
            const origen=source(s,row,[2,3,4,5])
            componentes.push({formulaCodigo:codigo,insumoCodigo:i?.codigo??null,nombreReferencia:desc,tipo,modo:complex?"Referencia derivada":"Referencia Excel",cantidad,unidad:null,validado:false,origen,notas:!i?"Insumo sin coincidencia única; revisar":null})
            if(tipo==="Envase"&&i&&cantidad!==null&&Number(cantidad)>0&&Number.isInteger(Number(cantidad))&&!piezas.has(i.codigo))piezas.set(i.codigo,{envaseCodigo,insumoCodigo:i.codigo,cantidad,validado:false})
        }
        const referenciaExcel=price(value(s,totalRow,5),2)
        d.formulas.push({codigo,nombre:name,lote:medida.cantidad,unidad:medida.unidad,esperados:componentes.filter(c=>c.tipo==="Insumo").length,revisada:false,notas:nota,origen:{...source(s,r,[2,3,4,5,6]),filasComponentes:rows}})
        d.componentes.push(...componentes)
        if(piezas.size){d.envases.push({codigo:envaseCodigo,nombre:"Envases de "+name,revisado:false,notas:"Piezas encontradas por coincidencia exacta; confirmar lista completa."});d.piezas.push(...piezas.values())}
        d.presentaciones.push({codigo:"P-"+codigo,nombre:name,cantidad:medida.cantidad,unidad:medida.unidad,formulaCodigo:codigo,envaseCodigo:piezas.size?envaseCodigo:null,referenciaExcel,estadoExcel:"Por revisar",notas:nota,origen:source(s,totalRow,[2,3,4,5,6])})
    }
    // Identify subtotal rows from stored SUM references, not from the formatting or blank quantities.
    for(let r=4;r<=formulas.rowCount;r++){
        const name=text(value(formulas,r,2)), expression=formulas.getRow(r).getCell(5).formula?.toUpperCase()??""
        const ranges=[...expression.matchAll(/SUM\(\$?E\$?(\d+):\$?E\$?(\d+)\)/g)]
        if(!name||!ranges.length||ranges.some(m=>+m[1]<4||+m[2]>=r||+m[1]>+m[2]))continue
        const refs=new Set<number>()
        for(const m of ranges)for(let x=+m[1];x<=+m[2];x++)refs.add(x)
        const rest=expression.replace(/SUM\(\$?E\$?\d+:\$?E\$?\d+\)/g,"")
        for(const m of rest.matchAll(/\$?E\$?(\d+)/g))if(+m[1]>=4&&+m[1]<r)refs.add(+m[1])
        seen.add(r)
        addFormula(formulas,r,name,[...refs].sort((a,b)=>a-b),rest.trim()!=="")
    }
    // Preserve unassigned contiguous rows, including incomplete formulas with no subtotal.
    let pendientes:number[]=[]
    function flush(){
        if(!pendientes.length)return
        const last=pendientes[pendientes.length-1], label=text(value(formulas,last,2))
        const looksTitle=value(formulas,last,3)===null&&!formulas.getRow(last).getCell(4).formula
        addFormula(formulas,last,looksTitle?label:"Ficha sin subtotal · filas "+pendientes[0]+"–"+last,looksTitle?pendientes.slice(0,-1):pendientes,true)
        pendientes=[]
    }
    for(let r=4;r<=formulas.rowCount;r++){
        if(seen.has(r)||!text(value(formulas,r,2)))flush()
        else pendientes.push(r)
    }
    flush()
    const bulk=w.getWorksheet("COSTOS X 1000")
    if(bulk){
        sheet("COSTOS X 1000")
        for(let r=2;r<=bulk.rowCount;r++){
            const name=text(value(bulk,r,2)), f=bulk.getRow(r).getCell(6).formula??""
            const m=f.match(/\bE(\d+)\b/i)
            if(!name||!m||+m[1]<=r||+m[1]>bulk.rowCount)continue
            addFormula(bulk,r,name,Array.from({length:+m[1]-r-1},(_,i)=>r+i+1),true,+m[1])
        }
    }
    const final=w.getWorksheet("COSTOS FINAL")
    if(final){
        sheet("COSTOS FINAL")
        for(let r=3;r<=final.rowCount;r++){
            const name=text(value(final,r,2))
            if(!name)continue
            const candidates=d.presentaciones.filter(p=>normal(p.nombre)===normal(name))
            const origen=source(final,r,[2,3])
            if(candidates.length===1){
                candidates[0].origen={...candidates[0].origen as object,resumenFinal:origen}
            }else d.presentaciones.push({codigo:"RES-"+r,nombre:name,referenciaExcel:price(value(final,r,3),2),estadoExcel:"Referencia sin vincular",notas:"Costo resumen del archivo; revisar vínculo con la fórmula.",origen})
        }
    }
    d.proveedores=[...proveedores.values()]
    return d
}
