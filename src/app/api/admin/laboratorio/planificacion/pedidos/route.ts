import {NextResponse} from "next/server"
import {actorLaboratorio,laboratorioDisponible} from "@/lib/laboratorio/acceso"
import {pedidosDelInsumo} from "@/lib/laboratorio/demanda-produccion"
export const dynamic="force-dynamic"
export const runtime="nodejs"
export async function GET(req:Request){
    const headers={"Cache-Control":"private, no-store"}
    if(!await actorLaboratorio())return NextResponse.json({error:"No autorizado."},{status:401,headers})
    const q=new URL(req.url).searchParams,codigo=q.get("codigo"),pagina=Number(q.get("pagina")??1)
    if(!codigo||codigo.length>100||!Number.isSafeInteger(pagina)||pagina<1||pagina>100000)return NextResponse.json({error:"Parámetros inválidos."},{status:400,headers})
    if(!await laboratorioDisponible())return NextResponse.json({error:"Laboratorio no disponible."},{status:503,headers})
    try{return NextResponse.json(await pedidosDelInsumo(codigo,q.get("espera")==="1",pagina),{headers})}
    catch(e){console.error("Error consultando pedidos del insumo",e instanceof Error?e.name:"desconocido");return NextResponse.json({error:"No se pudo consultar. Intentá nuevamente."},{status:500,headers})}
}
