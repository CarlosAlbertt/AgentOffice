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
  signGym: { x: 0, y: 1408, w: 512, h: 128 },
  signLobby: { x: 0, y: 1920, w: 512, h: 128 },
  signBoardroom: { x: 512, y: 1920, w: 512, h: 128 },
  signMeeting: { x: 1024, y: 1920, w: 512, h: 128 },
  signTerrace: { x: 1536, y: 1920, w: 512, h: 128 },
  directory: { x: 512, y: 640, w: 256, h: 384 },
  rugPlay: { x: 512, y: 1024, w: 512, h: 512 },
  stone: { x: 1024, y: 0, w: 1024, h: 1024 },
  rugLounge: { x: 1024, y: 1024, w: 1024, h: 512 },
} satisfies Record<string, Rect>

/** Rows near the bottom of the atlas hold the department name signs, 12 at most. */
export const DEPARTMENT_SIGNS = 12

/** Square floor labels for the lift panels (PB, P1...), eight at most; the roof's is the last. */
export const FLOOR_SIGNS = 8

export function floorSignRect(index: number): Rect {
  const i = Math.min(index, FLOOR_SIGNS - 1)
  return { x: 768 + (i % 2) * 128, y: 480 + Math.floor(i / 2) * 128, w: 128, h: 128 }
}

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

/**
 * Second canvas for each department's own look: rugs, wallpapers and the pictures on its walls.
 * Same size as the main atlas, so `mapToAtlas` works for both.
 */
export const DECOR = {
  rugDir: { x: 0, y: 0, w: 512, h: 512 },
  rugDev: { x: 512, y: 0, w: 512, h: 512 },
  rugSis: { x: 1024, y: 0, w: 512, h: 512 },
  rugFin: { x: 1536, y: 0, w: 512, h: 512 },
  rugMkt: { x: 0, y: 512, w: 512, h: 512 },
  rugLeg: { x: 512, y: 512, w: 512, h: 512 },
  rugVen: { x: 1024, y: 512, w: 512, h: 512 },
  rugRrhh: { x: 1536, y: 512, w: 512, h: 512 },
  wallDir: { x: 0, y: 1024, w: 256, h: 256 },
  wallDev: { x: 256, y: 1024, w: 256, h: 256 },
  wallSis: { x: 512, y: 1024, w: 256, h: 256 },
  wallFin: { x: 768, y: 1024, w: 256, h: 256 },
  wallMkt: { x: 1024, y: 1024, w: 256, h: 256 },
  wallLeg: { x: 1280, y: 1024, w: 256, h: 256 },
  wallVen: { x: 1536, y: 1024, w: 256, h: 256 },
  wallRrhh: { x: 1792, y: 1024, w: 256, h: 256 },
  painting: { x: 0, y: 1280, w: 512, h: 384 },
  whiteboard: { x: 512, y: 1280, w: 512, h: 320 },
  moodboard: { x: 1024, y: 1280, w: 512, h: 384 },
  photoBoard: { x: 1536, y: 1280, w: 512, h: 384 },
  chart: { x: 0, y: 1664, w: 384, h: 384 },
  diploma: { x: 384, y: 1664, w: 256, h: 320 },
  kanban: { x: 640, y: 1664, w: 384, h: 256 },
  openSign: { x: 1024, y: 1664, w: 256, h: 128 },
  rackLeds: { x: 1024, y: 1792, w: 128, h: 256 },
  canvasArt: { x: 1280, y: 1664, w: 256, h: 320 },
  chalkSign: { x: 1536, y: 1664, w: 256, h: 320 },
  codeScreen: { x: 1792, y: 1664, w: 256, h: 160 },
  dashboard: { x: 1792, y: 1824, w: 256, h: 160 },
  logo: { x: 640, y: 1920, w: 384, h: 128 },
} satisfies Record<string, Rect>
