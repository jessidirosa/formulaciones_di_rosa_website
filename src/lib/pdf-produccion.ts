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
    const [W,H] = PageSizes.A4, M = 34, width = W - 2*M, top = M+28, bottom = H-40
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
    type Unit = { height: number; draw: (at: number) => void }
    type Block = { kind: "meta" | "product" | "note"; units: Unit[] }
    const heightOf = (units: Unit[]) => units.reduce((total, unit) => total + unit.height, 0)
    const tableHeight = 20, notesHeight = 18, separation = 14, productX = M+96
    function nueva() {
        page = pdf.addPage(PageSizes.A4)
        text("DI ROSA FORMULACIONES  /  PRODUCCIÓN", M, M, 10, bold, green)
        rule(M+17); y = top
    }
    function par(value: string, font = regular, size = 10, color = ink): Unit[] {
        return wrap(value, font, size, width).map(line => ({
            height: size+4, draw: at => text(line, M, at, size, font, color),
        }))
    }
    function paired(left: string, right: string, leftFont = regular, rightFont = regular, leftSize = 10, rightSize = 10): Unit[] {
        const col = (width-14)/2
        const a = wrap(left,leftFont,leftSize,col), b = wrap(right,rightFont,rightSize,col)
        return Array.from({length:Math.max(a.length,b.length)},(_,i)=>({
            height: Math.max(leftSize,rightSize)+4,
            draw: at => {
                if(a[i]!==undefined) text(a[i],M,at,leftSize,leftFont)
                if(b[i]!==undefined) text(b[i],M+col+14,at,rightSize,rightFont)
            },
        }))
    }
    function tableHeader() {
        page.drawRectangle({x:M,y:H-y-18,width,height:18,color:pale})
        text("LISTO", M+5,y+4,8,bold); text("CANT.",M+41,y+4,8,bold); text("PRODUCTO / PRESENTACIÓN",productX,y+4,8,bold); y+=tableHeight
    }
    function notesHeader() {
        text("Notas internas pendientes",M,y+2,10,bold,green); y+=notesHeight
    }
    function product(i: PedidoImpresion["items"][number]): Unit[] {
        const lines = [...wrap(i.nombreProducto,bold,10.5,width-102).map(t=>({t,f:bold,size:10.5})),
            ...(i.notas?wrap("Nota: "+i.notas,regular,9.5,width-102).map(t=>({t,f:regular,size:9.5})):[])]
        return lines.map((line,index)=>({
            height: 14+(index===0?3:0)+(index===lines.length-1?3:0),
            draw: at=>{
                const inset=index===0?3:0
                if(index===0){
                    const boxY=H-at-15
                    page.drawRectangle({x:M+9,y:boxY,width:12,height:12,borderColor:ink,borderWidth:.9})
                    if(i.preparado){
                        page.drawLine({start:{x:M+11,y:boxY+6},end:{x:M+14,y:boxY+2.5},color:green,thickness:1.6})
                        page.drawLine({start:{x:M+14,y:boxY+2.5},end:{x:M+19,y:boxY+10},color:green,thickness:1.6})
                    }
                    text(String(i.cantidad),M+44,at+inset,10.5,bold)
                }
                text(line.t,productX,at+inset,line.size,line.f)
                if(index===lines.length-1) rule(at+inset+16)
            },
        }))
    }
    function render(units: Unit[]) {
        for(const unit of units){unit.draw(y);y+=unit.height}
    }

    nueva()
    for (const p of pedidos) {
        const fecha = p.fechaEstimadaEnvio && !Number.isNaN(Date.parse(p.fechaEstimadaEnvio)) ? new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeZone: "UTC" }).format(new Date(p.fechaEstimadaEnvio)) : "Sin fecha"
        const blocks: Block[] = [
            {kind:"meta",units:paired(p.numero,"ENTREGA ESTIMADA: "+fecha,bold,bold,14,10)},
            {kind:"meta",units:paired("Cliente: "+([p.nombreCliente,p.apellidoCliente].filter(Boolean).join(" ")||"Sin nombre"),"Teléfono: "+(p.telefonoCliente||"Sin teléfono"))},
            {kind:"meta",units:paired("Tipo de entrega: "+entrega(p),"Responsable: "+(p.responsable||"Sin asignar"))},
            {kind:"meta",units:par("Etiquetas: "+(p.etiquetasProduccion.map(e=>e.texto).join("  ·  ")||"Sin etiquetas"),bold)},
            ...(p.notasCliente?[{kind:"meta" as const,units:par("Nota del pedido: "+p.notasCliente,regular,9.5,gray)}]:[]),
            ...p.items.map(i=>({kind:"product" as const,units:product(i)})),
            ...p.notasInternas.map(n=>({kind:"note" as const,units:par(etiquetaNota(n.tipo)+": "+n.texto)})),
        ]
        const fullHeight=blocks.reduce((total,b)=>total+heightOf(b.units),0)+(p.items.length?tableHeight:0)+(p.notasInternas.length?notesHeight:0)
        const remaining=bottom-y-(y>top?separation:0)
        // Keep ordinary orders together; a genuinely multi-page order may
        // use the remainder of the previous sheet when its start fits.
        const firstProduct=blocks.findIndex(b=>b.kind==="product")
        const openingHeight=firstProduct<0?fullHeight:blocks.slice(0,firstProduct).reduce((total,b)=>total+heightOf(b.units),0)+tableHeight+Math.min(40,heightOf(blocks[firstProduct].units))
        if(y>top && fullHeight>remaining && (fullHeight<=bottom-top || remaining<Math.min(openingHeight,200))) nueva()
        if(y>top) {
            // Strong order separator (distinct from thin product row rules).
            page.drawLine({start:{x:M,y:H-y-5},end:{x:W-M,y:H-y-5},thickness:1.1,color:green,dashArray:[4,3]})
            y+=separation
        }
        const continuation=par(p.numero+"  /  Continuación del pedido",bold,12,green)
        const continuationHeight=heightOf(continuation)+5
        let section: Block["kind"] | null=null
        function nextPage(){
            nueva();render(continuation);y+=5;section=null
        }
        const sectionHeight=(kind: Block["kind"])=>kind==="product"?tableHeight:kind==="note"?notesHeight:0
        function startSection(kind: Block["kind"]){
            if(section===kind)return
            if(kind==="product")tableHeader()
            if(kind==="note")notesHeader()
            section=kind
        }
        for(const block of blocks){
            const {kind,units}=block
            const total=heightOf(units)
            const heading=section!==kind?sectionHeight(kind):0
            // Keep short rows and notes whole. A very long description can
            // flow over the page break rather than leaving a large blank area.
            if(y+heading+total>bottom && total<=110 && total+sectionHeight(kind)<=bottom-top-continuationHeight) nextPage()
            let index=0
            while(index<units.length){
                const marker=index>0&&kind==="product"&&section===null?14:0
                const required=(section!==kind?sectionHeight(kind):0)+marker+units[index].height
                if(y+required>bottom){nextPage();continue}
                startSection(kind)
                if(marker){text("Continúa producto",productX,y,9,regular,gray);y+=14}
                units[index].draw(y);y+=units[index].height;index++
            }
        }
    }
    const pages = pdf.getPages()
    for(let i=0;i<pages.length;i++){ page=pages[i]; rule(H-32); text("Uso interno · Di Rosa Formulaciones",M,H-25,8,regular,gray); text(`Página ${i+1} de ${pages.length}`,W-M-100,H-25,8,regular,gray) }
    pdf.setTitle("Pedidos de producción")
    return pdf.save()
}
