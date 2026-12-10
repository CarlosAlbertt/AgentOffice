import type { BufferGeometry } from 'three'

// One canvas holds every printed surface of the office (rugs, posters, signs, clock face...), so
// they all share a single material and draw call. Rectangles are in canvas pixels, origin top-left.

export const ATLAS_SIZE = 2048

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export const ATLAS = {
  clock: { x: 0, y: 0, w: 256, h: 256 },
  dartboard: { x: 256, y: 0, w: 256, h: 256 },
  posterSunset: { x: 512, y: 0, w: 256, h: 384 },
  posterLeaf: { x: 768, y: 0, w: 256, h: 384 },
  boardGame: { x: 0, y: 256, w: 256, h: 256 },
  vinyl: { x: 256, y: 256, w: 256, h: 256 },
  arcadeScreen: { x: 512, y: 384, w: 256, h: 256 },
  arcadeMarquee: { x: 768, y: 384, w: 256, h: 96 },
  chalkboard: { x: 0, y: 640, w: 512, h: 320 },
  signDescanso: { x: 0, y: 1024, w: 512, h: 128 },
  signOcio: { x: 0, y: 1152, w: 512, h: 128 },
  signCafe: { x: 0, y: 1280, w: 512, h: 128 },
  signPingPong: { x: 0, y: 1408, w: 512, h: 128 },
  rugPlay: { x: 512, y: 1024, w: 512, h: 512 },
  rugCenter: { x: 1024, y: 0, w: 1024, h: 1024 },
  rugLounge: { x: 1024, y: 1024, w: 1024, h: 512 },
} satisfies Record<string, Rect>

/** Free rows at the bottom of the atlas hold the department name signs, 16 at most. */
export const DEPARTMENT_SIGNS = 16

export function departmentSignRect(index: number): Rect {
  return { x: (index % 4) * 512, y: 1536 + Math.floor(index / 4) * 128, w: 512, h: 128 }
}

/** Remaps a geometry's 0..1 UVs onto one rectangle of the atlas (textures use flipY). */
export function mapToAtlas(geometry: BufferGeometry, rect: Rect, size = ATLAS_SIZE): BufferGeometry {
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i)
    const v = uv.getY(i)
    uv.setXY(i, (rect.x + u * rect.w) / size, 1 - (rect.y + (1 - v) * rect.h) / size)
  }
  uv.needsUpdate = true
  return geometry
}
