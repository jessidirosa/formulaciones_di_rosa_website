import {NextResponse} from "next/server"
import {demoPlanDisponible,demoPedidosMaterial} from "@/lib/laboratorio/planificacion-demo"
export const dynamic="force-dynamic"
export async function GET(req:Request){
    const headers={"Cache-Control":"no-store"}
    if(!demoPlanDisponible())return new Response(null,{status:404,headers})
    const q=new URL(req.url).searchParams,codigo=q.get("codigo"),pagina=Number(q.get("pagina")??1)
    if(!codigo||codigo.length>100||!Number.isSafeInteger(pagina)||pagina<1||pagina>100000)return NextResponse.json({error:"Parámetros inválidos."},{status:400,headers})
    return NextResponse.json(demoPedidosMaterial(codigo,q.get("espera")==="1",pagina),{headers})
}
