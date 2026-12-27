import { notFound } from "next/navigation"
import DemoLaboratorio from "./DemoLaboratorio"

export const dynamic = "force-dynamic"
export const metadata = { title: "Prueba de laboratorio · Datos ficticios", robots: { index: false, follow: false } }

export default function PruebaLaboratorio() {
    // Interactive prototype only on branch previews, never on the production domain.
    if (process.env.VERCEL_ENV === "production" || (process.env.VERCEL_ENV !== "preview" && process.env.LAB_DEMO_ENABLED !== "true")) notFound()
    return <DemoLaboratorio />
}
