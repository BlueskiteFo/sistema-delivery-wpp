'use client'

import { createContext, useContext, useState, useEffect, type ReactNode } from 'react'
import { CART_STORAGE_KEY } from '@/lib/constants'

export type CartItem = {
  id: string
  nombre: string
  precio: number
  cantidad: number
  imagen_url: string | null
  maxCantidad?: number // techo confirmado por el local (solo items de un ajuste de stock parcial)
}

type CartContextType = {
  items: CartItem[]
  addItem: (item: Omit<CartItem, 'cantidad'>) => void
  removeItem: (id: string) => void
  updateCantidad: (id: string, cantidad: number) => void
  clear: () => void
  total: number
  count: number
}

const CartContext = createContext<CartContextType | null>(null)

const STORAGE_KEY = CART_STORAGE_KEY

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([])

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      // Carga inicial del carrito desde localStorage — patrón del original, portado fiel
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved) setItems(JSON.parse(saved) as CartItem[])
    } catch {
      // localStorage no disponible o datos corruptos
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    } catch {
      // localStorage no disponible
    }
  }, [items])

  function addItem(producto: Omit<CartItem, 'cantidad'>) {
    setItems((prev) => {
      const existe = prev.find((i) => i.id === producto.id)
      if (existe) {
        const tope = existe.maxCantidad
        if (tope !== undefined && existe.cantidad >= tope) return prev
        return prev.map((i) => (i.id === producto.id ? { ...i, cantidad: i.cantidad + 1 } : i))
      }
      return [...prev, { ...producto, cantidad: 1 }]
    })
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((i) => i.id !== id))
  }

  function updateCantidad(id: string, cantidad: number) {
    if (cantidad <= 0) {
      removeItem(id)
      return
    }
    setItems((prev) =>
      prev.map((i) => {
        if (i.id !== id) return i
        const tope = i.maxCantidad
        return { ...i, cantidad: tope !== undefined ? Math.min(cantidad, tope) : cantidad }
      })
    )
  }

  function clear() {
    setItems([])
  }

  const total = items.reduce((acc, i) => acc + i.precio * i.cantidad, 0)
  const count = items.reduce((acc, i) => acc + i.cantidad, 0)

  return (
    <CartContext.Provider
      value={{ items, addItem, removeItem, updateCantidad, clear, total, count }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCartContext() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCartContext debe usarse dentro de CartProvider')
  return ctx
}
