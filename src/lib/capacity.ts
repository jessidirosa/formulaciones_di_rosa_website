import { addWeeks, addDays, startOfWeek, isWeekend, nextMonday, format } from "date-fns"
import { es } from "date-fns/locale"
import prisma from "./prisma"

// 1. Configuración de capacidad (usa el .env o 17 por defecto)
export const CAPACIDAD_SEMANAL = parseInt(process.env.CAPACIDAD_SEMANAL || "17", 10)

// 2. Estados que "consumen" el cupo de producción
const ESTADOS_CAPACIDAD = [
  "confirmado",
  "en_produccion",
  "listo_envio",
  "pending_payment_transfer",
  "transfer_proof_sent"
]

/** Busca el mismo jueves y devuelve también el conteo ya consultado. */
async function encontrarFechaDisponible(semanasAAgregar: number) {
  while (true) {
    const hoy = new Date();
    const lunesBase = addDays(startOfWeek(hoy, { weekStartsOn: 1 }), 7);
    const juevesIntento = addDays(addWeeks(lunesBase, semanasAAgregar), 3);

    const ocupados = await prisma.pedido.count({
      where: {
        estado: { in: ESTADOS_CAPACIDAD },
        fechaEstimadaEnvio: {
          gte: new Date(juevesIntento.setHours(0, 0, 0, 0)),
          lte: new Date(juevesIntento.setHours(23, 59, 59, 999))
        }
      }
    });

    if (ocupados < CAPACIDAD_SEMANAL) {
      return { fecha: juevesIntento, ocupados };
    }
    semanasAAgregar++;
  }
}

/**
 * Lógica central: Calcula el jueves de despacho según carga de trabajo y saltos manuales
 */
export async function calcularFechaEstimada(): Promise<Date> {
  const config = await prisma.config.findUnique({ where: { id: 1 } });
  const { fecha } = await encontrarFechaDisponible(config?.semanasDesplazadas || 0);
  return fecha;
}
/**
 * Exportación para el Panel de Admin
 */
export async function obtenerResumenCapacidad() {
  try {
    // 1. Obtenemos la configuración de saltos (el botón que agregamos antes)
    const config = await prisma.config.findUnique({ where: { id: 1 } });
    const semanasSaltadas = config?.semanasDesplazadas || 0;

    // La búsqueda de fecha ya cuenta los pedidos de cada jueves. Reutilizamos ese conteo
    // en el panel en lugar de volver a consultar configuración y cantidad para el mismo día.
    const { fecha: proximaFecha, ocupados: pedidosEnEsaFecha } = await encontrarFechaDisponible(semanasSaltadas);

    const capacidadDisponible = Math.max(0, CAPACIDAD_SEMANAL - pedidosEnEsaFecha)

    return {
      capacidadTotal: CAPACIDAD_SEMANAL,
      pedidosPendientes: pedidosEnEsaFecha, // Ahora representa los de ESTA fecha
      capacidadDisponible,
      proximaFechaEstimada: proximaFecha,
      semanasSaltadas
    }
  } catch (error) {
    console.error("❌ Error al obtener resumen:", error)
    return {
      capacidadTotal: CAPACIDAD_SEMANAL,
      pedidosPendientes: 0,
      capacidadDisponible: CAPACIDAD_SEMANAL,
      proximaFechaEstimada: new Date(),
      semanasSaltadas: 0
    }
  }
}

/**
 * Formateadores de fecha consistentes
 */
export function formatearFechaArgentina(fecha: Date): string {
  return format(fecha, "dd/MM/yyyy", { locale: es })
}

export function formatearRangoDeFecha(fechaCentral: Date): string {
  const inicio = addDays(fechaCentral, -3) // Miércoles
  const fin = addDays(fechaCentral, 1)    // Viernes

  const diaInicio = format(inicio, "d")
  const diaFin = format(fin, "d")
  const mes = format(fin, "MMMM", { locale: es })

  return `${diaInicio} al ${diaFin} de ${mes}`
}

export function obtenerFraseElaboracion(): string {
  return "Cada producto es formulado y elaborado específicamente para vos, respetando los tiempos de preparación magistral."
}