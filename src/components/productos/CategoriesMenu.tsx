"use client"

import { useRef, useState, useEffect } from "react"
import Link from "next/link"
import { useUser } from "@/contexts/UserContext" // ✅ Importamos el contexto
import { Badge } from "@/components/ui/badge"
import { FlaskConical, ChevronLeft, ChevronRight, Star } from "lucide-react"

export default function CategoriesMenu({
    categorias,
    categoriaActual = 'todos',
    onCategoria,
}: {
    categorias: { nombre: string; slug: string }[]
    categoriaActual?: string
    onCategoria: (slug?: string) => void
}) {
    const { user } = useUser() // ✅ Obtenemos el usuario
    const scrollRef = useRef<HTMLDivElement>(null)
    const [listOpen, setListOpen] = useState(false)
    const [showLeftArrow, setShowLeftArrow] = useState(false)
    const [showRightArrow, setShowRightArrow] = useState(true)

    const isProfesional = user?.tags === 'PROFESIONAL'

    const checkArrows = () => {
        if (scrollRef.current) {
            const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current
            setShowLeftArrow(scrollLeft > 5)
            setShowRightArrow(scrollLeft < scrollWidth - clientWidth - 5)
        }
    }

    useEffect(() => {
        const currentRef = scrollRef.current
        if (currentRef) {
            currentRef.addEventListener("scroll", checkArrows)
            setTimeout(checkArrows, 100)
            window.addEventListener("resize", checkArrows)
        }
        return () => {
            if (currentRef) currentRef.removeEventListener("scroll", checkArrows)
            window.removeEventListener("resize", checkArrows)
        }
    }, [categorias])

    const scroll = (direction: "left" | "right") => {
        if (scrollRef.current) {
            const scrollAmount = 300
            scrollRef.current.scrollBy({
                left: direction === "left" ? -scrollAmount : scrollAmount,
                behavior: "smooth"
            })
        }
    }

    return (
        <div className="w-full max-w-full text-left">
            <div className="flex items-center gap-2 mb-2 px-1">
                <FlaskConical className="w-3 h-3 text-[#A3B18A]" />
                <span className="text-[9px] uppercase tracking-[0.2em] font-bold text-[#A3B18A]">
                    {isProfesional ? "Panel de Especialista" : "Especialidades"}
                </span>
                <button type="button" className="ml-auto md:hidden text-sm font-semibold text-[#4A5D45] min-h-9 underline" aria-expanded={listOpen} onClick={()=>setListOpen(v=>!v)}>{listOpen ? "Cerrar categorías" : "Ver categorías"}</button>
            </div>
            {listOpen && <div className="md:hidden grid grid-cols-2 gap-1 max-h-64 overflow-y-auto pb-3">{[{nombre:"Todas",slug:"todos"},...categorias].map(cat=><button key={cat.slug} type="button" aria-pressed={categoriaActual===cat.slug} className="text-left text-sm border rounded-lg min-h-10 px-2 py-1 text-[#4A5D45]" onClick={()=>{onCategoria(cat.slug);setListOpen(false)}}>{cat.nombre}</button>)}</div>}

            <div className="relative max-w-full px-1">
                {showLeftArrow && (
                    <button
                        aria-label="Categorías anteriores" onClick={() => scroll("left")}
                        className="absolute -left-2 top-1/2 -translate-y-1/2 z-30 bg-white border border-[#E9E9E0] p-2 rounded-full shadow-md text-[#4A5D45] hover:bg-[#4A5D45] hover:text-white transition-all flex items-center justify-center"
                    >
                        <ChevronLeft className="w-4 h-4" />
                    </button>
                )}

                <div
                    ref={scrollRef}
                    className="flex items-center gap-2 overflow-x-auto pb-2 scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden w-full"
                >
                    <Link href="/tienda" prefetch={false} onNavigate={e => { e.preventDefault(); onCategoria() }} className="flex-shrink-0">
                        <Badge
                            variant="outline"
                            className={`px-5 py-2 cursor-pointer rounded-full transition-all duration-300 border font-bold uppercase text-[9px] tracking-widest
                  ${categoriaActual === 'todos'
                                    ? "bg-[#4A5D45] border-[#4A5D45] text-[#F5F5F0] shadow-md shadow-emerald-900/20"
                                    : "bg-white border-[#E9E9E0] text-[#5B6350] hover:border-[#4A5D45] hover:bg-[#F9F9F7]"}`}
                        >
                            Todas
                        </Badge>
                    </Link>

                    {categorias.map((cat) => {
                        const isActive = categoriaActual === cat.slug
                        const esPro = cat.slug === 'uso-profesional'

                        if (esPro && isProfesional) {
                            return (
                                <Link key={cat.slug} href={`/tienda?categoria=${cat.slug}`} prefetch={false} onNavigate={e => { e.preventDefault(); onCategoria(cat.slug) }} className="flex-shrink-0">
                                    <Badge
                                        variant="outline"
                                        className={`px-5 py-2 cursor-pointer rounded-full transition-all duration-300 border font-bold uppercase text-[9px] tracking-widest flex items-center gap-2
                                            ${isActive
                                                ? "bg-[#3A4031] border-[#3A4031] text-white shadow-lg shadow-black/20"
                                                : "bg-[#4A5D45] border-[#4A5D45] text-white hover:bg-[#3A4031]"
                                            }`}
                                    >
                                        <Star className={`w-3 h-3 ${isActive ? "text-amber-400 fill-amber-400" : "text-amber-300"}`} />
                                        {cat.nombre}
                                    </Badge>
                                </Link>
                            )
                        }

                        return (
                            <Link key={cat.slug} href={`/tienda?categoria=${cat.slug}`} prefetch={false} onNavigate={e => { e.preventDefault(); onCategoria(cat.slug) }} className="flex-shrink-0">
                                <Badge
                                    variant="outline"
                                    className={`px-5 py-2 cursor-pointer rounded-full transition-all duration-300 border font-bold uppercase text-[9px] tracking-widest
                      ${isActive
                                            ? "bg-[#4A5D45] border-[#4A5D45] text-[#F5F5F0] shadow-md shadow-emerald-900/20"
                                            : "bg-white border-[#E9E9E0] text-[#5B6350] hover:border-[#4A5D45] hover:bg-[#F9F9F7]"}`}
                                >
                                    {cat.nombre}
                                </Badge>
                            </Link>
                        )
                    })}
                </div>

                {showRightArrow && (
                    <button
                        aria-label="Más categorías" onClick={() => scroll("right")}
                        className="absolute -right-2 top-1/2 -translate-y-1/2 z-30 bg-white border border-[#E9E9E0] p-2 rounded-full shadow-md text-[#4A5D45] hover:bg-[#4A5D45] hover:text-white transition-all flex items-center justify-center"
                    >
                        <ChevronRight className="w-4 h-4" />
                    </button>
                )}

                <div className="absolute right-0 top-0 h-full w-8 bg-gradient-to-l from-[#F5F5F0] to-transparent pointer-events-none z-10 hidden md:block opacity-40" />
            </div>
        </div>
    )
}