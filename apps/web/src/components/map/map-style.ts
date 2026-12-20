import type { RoadClass } from '@ider/shared'
import type { RasterSourceSpecification } from 'maplibre-gl'

export const BASE_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty'

// Literal process.env.PUBLIC_* diganti saat bundling; guard supaya tidak ReferenceError bila tidak di-set.
export const ESRI_KEY: string | undefined = (() => {
  try {
    return process.env.PUBLIC_ESRI_KEY || undefined
  } catch {
    return undefined
  }
})()

export function satelliteSource(key: string): RasterSourceSpecification {
  return {
    type: 'raster',
    tiles: [`https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=${key}`],
    tileSize: 256,
    maxzoom: 19,
    attribution: 'Esri, Maxar, Earthstar Geographics',
  }
}

// Setara oklch(0.53 0.12 85) / (0.55 0.13 235) / (0.5 0.14 152); parser warna MapLibre belum mendukung oklch.
export const OPTION_COLORS = ['#8b6500', '#007bb2', '#007938', '#7c3aed', '#be185d', '#0f766e', '#4338ca', '#9a3412']

export const CLASS_COLORS: Record<RoadClass, string> = {
  main: '#c13c3b',
  small: '#8b6500',
  unpaved: '#007938',
  other: '#3a2f2a',
}
