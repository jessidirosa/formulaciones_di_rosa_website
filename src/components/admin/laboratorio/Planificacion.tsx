import {demandaProduccion} from "@/lib/laboratorio/demanda-produccion"
import PlanificacionPanel from "./PlanificacionPanel"
import {hrefLab} from "./navegacion"

export async function Planificacion({incluirEspera}:{incluirEspera:boolean}){
    const plan=await demandaProduccion(incluirEspera)
    return <PlanificacionPanel plan={plan} incluirEspera={incluirEspera} alternarHref={hrefLab("planificacion",{espera:incluirEspera?undefined:"1"})}/>
}
