import {notFound} from "next/navigation"
import DemoInventario from "./DemoInventario"
export const dynamic="force-dynamic"
export const metadata={title:"Prueba de inventario · Datos ficticios",robots:{index:false,follow:false}}
export default function Page(){
    if(process.env.VERCEL_ENV==="production"||(process.env.VERCEL_ENV!=="preview"&&process.env.LAB_DEMO_ENABLED!=="true"))notFound()
    return <DemoInventario/>
}
