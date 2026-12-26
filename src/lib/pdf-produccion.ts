import { PDFDocument, PageSizes, rgb, type PDFFont, type PDFPage } from "pdf-lib"
import fontkit from "@pdf-lib/fontkit"
import { etiquetaNota } from "./notas-produccion"

export type PedidoImpresion = {
    numero: string; nombreCliente: string | null; apellidoCliente: string | null
    telefonoCliente: string | null; tipoEntrega: string | null; metodoEnvio?: string | null
    fechaEstimadaEnvio: string | null; responsable: string | null; notasCliente: string | null
    etiquetasProduccion: { texto: string }[]
    items: { nombreProducto: string; cantidad: number; notas: string | null; preparado: boolean }[]
    notasInternas: { tipo: string; texto: string }[]
}
export const MAX_PEDIDOS_PDF = 150
function entrega(p: PedidoImpresion) {
    const tipo = p.tipoEntrega || p.metodoEnvio || ""
    const nombres: Record<string, string> = { RETIRO_LOCAL: "Retiro local", SUCURSAL_CORREO: "Correo a sucursal", ENVIO_DOMICILIO: "Correo a domicilio", MOTOMENSAJERIA: "Motomensajería", DOMICILIO: "Domicilio", SUCURSAL: "Sucursal de correo" }
    return nombres[tipo.toUpperCase()] ?? (tipo && tipo !== "desconocido" ? tipo : "Sin especificar")
}
export async function generarPDFProduccion(pedidos: PedidoImpresion[], fuentes: [Uint8Array, Uint8Array]) {
    if (!pedidos.length || pedidos.length > MAX_PEDIDOS_PDF) throw new Error("Seleccioná entre 1 y 150 pedidos para imprimir.")
    const pdf = await PDFDocument.create()
    pdf.registerFontkit(fontkit)
    const regular = await pdf.embedFont(fuentes[0], { subset: true })
    const bold = await pdf.embedFont(fuentes[1], { subset: true })
    const charset = new Map([[regular, new Set(regular.getCharacterSet())], [bold, new Set(bold.getCharacterSet())]])
    const ink = rgb(.15,.18,.14), gray = rgb(.35,.37,.34), green = rgb(.25,.34,.23), pale = rgb(.93,.94,.92)
    const [W,H] = PageSizes.A4, M = 38, width = W - 2*M, bottom = H-42
    let page!: PDFPage; let y = 0
    const safe = (s: string, f: PDFFont) => [...s.normalize("NFC")].map(c => charset.get(f)!.has(c.codePointAt(0)!) ? c : c === "\t" ? " " : `[U+${c.codePointAt(0)!.toString(16).toUpperCase()}]`).join("")
    function wrap(raw: string, f: PDFFont, size: number, max: number) {
        const out: string[] = []
        for (const para of raw.replace(/\r\n?/g, "\n").split("\n")) {
            let line = ""
            for (const word of safe(para, f).split(/\s+/)) {
                if (!word) continue
                const candidate = line ? line + " " + word : word
                if (f.widthOfTextAtSize(candidate, size) <= max) { line = candidate; continue }
                if (line) out.push(line)
                line = ""
                for (const c of [...word]) {
                    if (line && f.widthOfTextAtSize(line + c, size) > max) { out.push(line); line = "" }
                    line += c
                }
            }
            out.push(line)
        }
        return out
    }
    function text(s: string, x: number, top: number, size = 10, font = regular, color = ink) {
        page.drawText(safe(s, font), { x, y: H-top-size, size, font, color })
    }
    function rule(top: number) { page.drawLine({ start: { x: M, y: H-top }, end: { x: W-M, y: H-top }, thickness: .65, color: rgb(.8,.82,.79) }) }
    function nueva(p: PedidoImpresion, continuacion = false) {
        page = pdf.addPage(PageSizes.A4); y = M
        text("DI ROSA FORMULACIONES  /  PRODUCCIÓN", M, y, 10, bold, green); y += 21
        for (const line of wrap(p.numero, bold, 22, width)) { text(line, M, y, 22, bold); y += 28 }
        if (continuacion) { text("Continuación del pedido", M, y, 11, regular, gray); y += 20 }
        rule(y); y += 13
    }
    const ensure = (p: PedidoImpresion, height: number) => { if (y + height > bottom) nueva(p, true) }
    function paragraph(p: PedidoImpresion, value: string, f = regular, size = 10, color = ink, indent = 0) {
        for (const line of wrap(value, f, size, width-indent)) { ensure(p, size+5); text(line, M+indent, y, size, f, color); y += size+5 }
    }
    function section(p: PedidoImpresion, label: string) {
        ensure(p, 42); y += 8; text(label, M, y, 11, bold, green); y += 19
    }
    function encabezadoTabla(p: PedidoImpresion) {
        ensure(p, 52)
        page.drawRectangle({x:M,y:H-y-24,width,height:24,color:pale})
        text("LISTO", M+6,y+6,9,bold); text("CANT.",M+70,y+6,9,bold); text("PRODUCTO / PRESENTACIÓN",M+130,y+6,9,bold); y+=26
    }
    for (const p of pedidos) {
        nueva(p)
        const fecha = p.fechaEstimadaEnvio && !Number.isNaN(Date.parse(p.fechaEstimadaEnvio)) ? new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeZone: "UTC" }).format(new Date(p.fechaEstimadaEnvio)) : "Sin fecha"
        paragraph(p, `ENTREGA ESTIMADA: ${fecha}`, bold, 13, green); y+=4
        paragraph(p, "Cliente: " + ([p.nombreCliente,p.apellidoCliente].filter(Boolean).join(" ") || "Sin nombre"))
        paragraph(p, "Teléfono: " + (p.telefonoCliente || "Sin teléfono"))
        paragraph(p, "Tipo de entrega: " + entrega(p))
        paragraph(p, "Responsable: " + (p.responsable || "Sin asignar"))
        paragraph(p, "Etiquetas: " + (p.etiquetasProduccion.map(e=>e.texto).join("  ·  ") || "Sin etiquetas"), bold, 10); y+=6
        if (p.notasCliente) { paragraph(p, "Nota del pedido: " + p.notasCliente, regular, 10, gray); y+=5 }
        section(p, "Checklist de productos")
        encabezadoTabla(p)
        for (const i of p.items) {
            const lines = [...wrap(i.nombreProducto, bold, 11, width-140).map(t=>({t,f:bold,size:11})), ...i.notas ? wrap("Nota: "+i.notas,regular,10,width-140).map(t=>({t,f:regular,size:10})) : []]
            if (y+Math.min(33+lines.length*16, 74)>bottom) { nueva(p,true); encabezadoTabla(p) }
            const boxY = H-y-19
            page.drawRectangle({x:M+11,y:boxY,width:14,height:14,borderColor:ink,borderWidth:1})
            if (i.preparado) {
                page.drawLine({start:{x:M+14,y:boxY+7},end:{x:M+17,y:boxY+3},color:green,thickness:2})
                page.drawLine({start:{x:M+17,y:boxY+3},end:{x:M+23,y:boxY+12},color:green,thickness:2})
            }
            text(String(i.cantidad),M+72,y+5,12,bold); y+=5
            for (const line of lines) {
                if(y+18>bottom){nueva(p,true);encabezadoTabla(p);text("Continúa producto", M+130,y,9,regular,gray);y+=15}
                text(line.t,M+130,y,line.size,line.f); y+=16
            }
            y+=7; rule(y); y+=5
        }
        if(p.notasInternas.length) {
            section(p, "Notas internas pendientes")
            for(const n of p.notasInternas){ paragraph(p, etiquetaNota(n.tipo)+": "+n.texto); y+=4 }
        }
    }
    const pages = pdf.getPages()
    for(let i=0;i<pages.length;i++){ page=pages[i]; rule(H-32); text("Uso interno · Di Rosa Formulaciones",M,H-25,8,regular,gray); text(`Página ${i+1} de ${pages.length}`,W-M-100,H-25,8,regular,gray) }
    pdf.setTitle("Pedidos de producción")
    return pdf.save()
}
