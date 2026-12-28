'use client'
const steps = ['Carrito','Datos','Entrega','Pago']
export default function CheckoutProgress({step}:{step:0|1|2|3}) {
    return <nav aria-label="Progreso de compra" className="grid grid-cols-4 gap-1 w-full max-w-xl mx-auto my-4">
        {steps.map((label,index)=><div key={label} aria-current={step===index?'step':undefined} className="min-w-0 flex flex-col items-center text-center gap-1">
            <div className={`w-8 h-8 rounded-full grid place-items-center font-bold text-xs ${step>=index?'bg-[#4A5D45] text-white':'bg-[#E9E9E0] text-[#5B6350]'}`}>{step>index?'✓':index+1}</div>
            <span className={`text-[11px] sm:text-sm font-semibold ${step===index?'text-[#3A4031]':'text-[#5B6350]'}`}>{label}</span>
        </div>)}
    </nav>
}
