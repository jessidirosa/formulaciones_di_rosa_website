'use client'

import React, { createContext, useContext, useReducer, useEffect } from 'react'
import { useToast } from "@/components/ui/toaster"

// Tipos
export interface Producto {
  id: string | number
  nombre: string
  slug: string
  precio: number
  imagen: string
  categoria: string
  notasPersonalizadas?: string
}

export interface CartItem {
  producto: Producto
  cantidad: number
  subtotal: number
}

export interface CartState {
  items: CartItem[]
  total: number
  cantidadItems: number
  fechaEstimada: string | null
}

type CartAction =
  | { type: 'ADD_ITEM'; payload: { producto: Producto; cantidad: number } }
  // ✅ Agregamos notas?: string aquí
  | { type: 'REMOVE_ITEM'; payload: { productoId: string | number; notas?: string } }
  // ✅ Agregamos notas?: string aquí
  | { type: 'UPDATE_QUANTITY'; payload: { productoId: string | number; cantidad: number; notas?: string } }
  | { type: 'CLEAR_CART' }
  | { type: 'SET_ESTIMATED_DATE'; payload: { fecha: string | null } }
  | { type: 'LOAD_CART'; payload: CartState }

// Estado inicial
const initialState: CartState = {
  items: [],
  total: 0,
  cantidadItems: 0,
  fechaEstimada: null,
}

// Reducer
function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'ADD_ITEM': {
      const { producto, cantidad } = action.payload

      // ✅ Cambio clave: un item es "el mismo" solo si tiene el mismo ID Y las mismas NOTAS
      const existingItemIndex = state.items.findIndex(
        item => String(item.producto.id) === String(producto.id) &&
          item.producto.notasPersonalizadas === producto.notasPersonalizadas
      )

      let newItems: CartItem[]

      if (existingItemIndex >= 0) {
        newItems = state.items.map((item, index) =>
          index === existingItemIndex
            ? {
              ...item,
              cantidad: item.cantidad + cantidad,
              subtotal: (item.cantidad + cantidad) * item.producto.precio,
            }
            : item
        )
      } else {
        const newItem: CartItem = {
          producto,
          cantidad,
          subtotal: cantidad * producto.precio,
        }
        newItems = [...state.items, newItem]
      }

      const newTotal = newItems.reduce((sum, item) => sum + item.subtotal, 0)
      const newCantidadItems = newItems.reduce((sum, item) => sum + item.cantidad, 0)

      return {
        ...state,
        items: newItems,
        total: newTotal,
        cantidadItems: newCantidadItems,
      }
    }

    case 'REMOVE_ITEM': {
      const { productoId, notas } = action.payload;

      // ✅ Ahora filtramos comparando ID y NOTAS
      // "Mantené todos los ítems EXCEPTO el que coincide en ID Y en las notas"
      const newItems = state.items.filter(
        item => !(String(item.producto.id) === String(productoId) && item.producto.notasPersonalizadas === notas)
      );

      const newTotal = newItems.reduce((sum, item) => sum + item.subtotal, 0);
      const newCantidadItems = newItems.reduce((sum, item) => sum + item.cantidad, 0);

      return {
        ...state,
        items: newItems,
        total: newTotal,
        cantidadItems: newCantidadItems,
      };
    }

    case 'UPDATE_QUANTITY': {
      const { productoId, cantidad, notas } = action.payload // 👈 Recibimos notas

      if (cantidad <= 0) {
        return cartReducer(state, { type: 'REMOVE_ITEM', payload: { productoId, notas } })
      }

      const newItems = state.items.map(item =>
        // ✅ Comparamos ID Y NOTAS para actualizar la cantidad del ítem correcto
        String(item.producto.id) === String(productoId) && item.producto.notasPersonalizadas === notas
          ? {
            ...item,
            cantidad,
            subtotal: cantidad * item.producto.precio,
          }
          : item
      )

      const newTotal = newItems.reduce((sum, item) => sum + item.subtotal, 0)
      const newCantidadItems = newItems.reduce((sum, item) => sum + item.cantidad, 0)

      return {
        ...state,
        items: newItems,
        total: newTotal,
        cantidadItems: newCantidadItems,
      }
    }

    case 'CLEAR_CART':
      // Forzamos el retorno al estado inicial limpio
      return {
        items: [],
        total: 0,
        cantidadItems: 0,
        fechaEstimada: null,
      }

    case 'SET_ESTIMATED_DATE':
      return {
        ...state,
        fechaEstimada: action.payload.fecha,
      }

    case 'LOAD_CART':
      return action.payload

    default:
      return state
  }
}

// Context
const CartContext = createContext<{
  state: CartState
  addItem: (producto: Producto, cantidad?: number) => void
  removeItem: (productoId: string | number, notas?: string) => void
  // ✅ Agregamos notas?: string aquí abajo para que updateQuantity no falle
  updateQuantity: (productoId: string | number, cantidad: number, notas?: string) => void
  clearCart: () => void
  setEstimatedDate: (fecha: string | null) => void
} | null>(null)

// Provider
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, initialState)
  const { showToast } = useToast()

  // 1) Cargar carrito desde localStorage al iniciar
  useEffect(() => {
    const savedCart = localStorage.getItem('formulaciones-cart')
    if (savedCart) {
      try {
        const parsedCart = JSON.parse(savedCart)
        dispatch({ type: 'LOAD_CART', payload: parsedCart })
      } catch (error) {
        console.error('Error al cargar carrito:', error)
      }
    }
  }, [])

  // 2) Guardar carrito en localStorage cuando cambie
  useEffect(() => {
    localStorage.setItem('formulaciones-cart', JSON.stringify(state))
  }, [state])

  // 3) Fecha estimada (MISMA lógica que backend)
  // - Se recalcula cuando cambia la cantidad de items (agregar/quitar)
  // - Se evita fetch si está vacío
  useEffect(() => {
    const loadEstimatedDate = async () => {
      try {
        if (state.cantidadItems <= 0) {
          dispatch({ type: 'SET_ESTIMATED_DATE', payload: { fecha: null } })
          return
        }

        const res = await fetch('/api/capacity/estimated-date', {
          method: 'GET',
          cache: 'no-store',
        })

        const data = await res.json().catch(() => ({}))

        if (!res.ok || !data?.ok) {
          console.error('Error API fecha estimada:', data?.error || res.statusText)
          // Si falla, no rompemos la UI: simplemente no mostramos
          dispatch({ type: 'SET_ESTIMATED_DATE', payload: { fecha: null } })
          return
        }

        // ✅ data.formatted ya viene listo para UI (dd/MM/yyyy)
        dispatch({
          type: 'SET_ESTIMATED_DATE',
          payload: { fecha: data.formatted || null },
        })
      } catch (error) {
        console.error('Error al obtener fecha estimada:', error)
        dispatch({ type: 'SET_ESTIMATED_DATE', payload: { fecha: null } })
      }
    }

    loadEstimatedDate()
  }, [state.cantidadItems])

  const addItem = (producto: Producto, cantidad = 1) => {
    dispatch({ type: 'ADD_ITEM', payload: { producto, cantidad } })
    showToast("Producto agregado al carrito 🛒")
  }

  const removeItem = (productoId: string | number, notas?: string) => {
    dispatch({ type: 'REMOVE_ITEM', payload: { productoId, notas } })
  }

  const updateQuantity = (productoId: string | number, cantidad: number, notas?: string) => {
    dispatch({ type: 'UPDATE_QUANTITY', payload: { productoId, cantidad, notas } })
  }

  const clearCart = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('formulaciones-cart');
    }
    dispatch({ type: 'CLEAR_CART' })
  }

  const setEstimatedDate = (fecha: string | null) => {
    dispatch({ type: 'SET_ESTIMATED_DATE', payload: { fecha } })
  }

  return (
    <CartContext.Provider
      value={{
        state,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        setEstimatedDate,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

// Hook
export function useCart() {
  const context = useContext(CartContext)
  if (!context) {
    throw new Error('useCart debe usarse dentro de CartProvider')
  }
  return context
}
