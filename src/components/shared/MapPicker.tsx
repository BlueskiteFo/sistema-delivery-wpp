'use client'

import { useEffect, useRef } from 'react'
import { setOptions, importLibrary } from '@googlemaps/js-api-loader'
import { publicEnv } from '@/lib/env/public'
import { LOCAL_LAT, LOCAL_LNG, LOCAL_NOMBRE } from '@/lib/constants'

const apiKey = publicEnv.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
if (apiKey) setOptions({ key: apiKey, v: 'weekly' })

type Props = {
  onLocationChange: (lat: number, lng: number) => void
  initialPosition?: { lat: number; lng: number }
  className?: string
}

export function MapPicker({ onLocationChange, initialPosition, className }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const callbackRef = useRef(onLocationChange)
  // Captured once at mount — the map initializes only once, no need to re-run on prop change
  const initialPositionRef = useRef(initialPosition)
  useEffect(() => {
    callbackRef.current = onLocationChange
  }, [onLocationChange])

  useEffect(() => {
    if (!containerRef.current || !apiKey) return

    let cancelled = false

    Promise.all([
      importLibrary('maps') as Promise<google.maps.MapsLibrary>,
      importLibrary('marker') as Promise<google.maps.MarkerLibrary>,
    ])
      .then(([{ Map }, { AdvancedMarkerElement, PinElement }]) => {
        if (cancelled || !containerRef.current) return

        const localCenter = { lat: LOCAL_LAT, lng: LOCAL_LNG }
        const clientCenter = initialPositionRef.current ?? localCenter

        const map = new Map(containerRef.current, {
          center: clientCenter,
          zoom: 14,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: false,
          mapId: publicEnv.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID,
        })

        // Marcador del local — referencia visual para el cliente
        new AdvancedMarkerElement({
          position: localCenter,
          map,
          title: LOCAL_NOMBRE,
          content: new PinElement({
            background: '#fbcfe8',
            borderColor: '#ec4899',
            glyphColor: '#9d174d',
            glyphText: '🍰',
          }),
        })

        // Marcador arrastrable del cliente (posicionado en initialPosition si viene de ajuste)
        const marker = new AdvancedMarkerElement({
          position: clientCenter,
          map,
          gmpDraggable: true,
          title: 'Arrastra el pin o haz clic en el mapa para ubicar tu dirección',
        })

        // Si hay posición inicial (modo ajuste), disparar cálculo de delivery de inmediato
        if (initialPositionRef.current) {
          callbackRef.current(initialPositionRef.current.lat, initialPositionRef.current.lng)
        }

        marker.addListener('dragend', () => {
          const pos = marker.position
          if (!pos) return
          const lat =
            typeof (pos as google.maps.LatLng).lat === 'function'
              ? (pos as google.maps.LatLng).lat()
              : (pos as google.maps.LatLngLiteral).lat
          const lng =
            typeof (pos as google.maps.LatLng).lng === 'function'
              ? (pos as google.maps.LatLng).lng()
              : (pos as google.maps.LatLngLiteral).lng
          callbackRef.current(lat, lng)
        })

        map.addListener('click', (e: google.maps.MapMouseEvent) => {
          const pos = e.latLng
          if (pos) {
            marker.position = pos
            callbackRef.current(pos.lat(), pos.lng())
          }
        })
      })
      .catch((err: unknown) => {
        console.error('[MapPicker]', err)
      })

    return () => {
      cancelled = true
    }
  }, [])

  if (!apiKey) {
    return (
      <div
        className={`bg-muted text-muted-foreground flex items-center justify-center rounded-lg border text-sm ${className}`}
      >
        Mapa no disponible &mdash; configura NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
      </div>
    )
  }

  return <div ref={containerRef} className={className} />
}
