// Shared, pure search for selectors in both the demo and authenticated admin.
// Search all rows; only truncate the visible matches after filtering.
export type OpcionInsumo={codigo:string;nombre:string;unidad?:string|null;tipo?:string;articulo?:string|null;nombreComercial?:string|null;detalle?:string}
export function normalizarInsumo(s:string){return s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("es").trim().replace(/\s+/g," ")}
export function buscarOpcionesInsumo<T extends OpcionInsumo>(insumos:T[],consulta:string,excluidos:readonly string[]=[],seleccionado="",limite=40){
    const palabras=normalizarInsumo(consulta).split(" ").filter(Boolean), bloqueados=new Set(excluidos)
    const opciones:T[]=[]
    let total=0
    for(const i of insumos){
        if(i.codigo!==seleccionado&&bloqueados.has(i.codigo))continue
        const nombre=normalizarInsumo([i.nombre,i.codigo,i.articulo,i.nombreComercial,i.tipo].filter(Boolean).join(" "))
        if(!palabras.every(p=>nombre.includes(p)))continue
        total++
        if(opciones.length<limite)opciones.push(i)
    }
    return {opciones,total}
}
