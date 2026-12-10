import { DECOR, type Rect } from './atlas'

// Each department furnishes its room in its own style: rug, wallpaper, wall panels, desk wood,
// chairs and what its agents wear. Known departments get their own theme; any other department
// borrows one by its position, so a new department never looks unfinished.

export type ThemeId = 'dir' | 'dev' | 'sis' | 'fin' | 'mkt' | 'leg' | 'ven' | 'rrhh'
export type Accessory = 'crown' | 'headphones' | 'hardhat' | 'cap' | 'beret' | 'bowtie' | 'headset' | 'flower'

export interface Theme {
  id: ThemeId
  rug: Rect
  wallpaper: Rect
  /** Wainscot panels on the room's walls, and the rail on top of them. */
  panel: string
  rail: string
  deskTop: string
  deskFrame: string
  /** Chair upholstery; null keeps the department colour. */
  chair: string | null
  accessory: Accessory
}

export const THEMES: Record<ThemeId, Theme> = {
  dir: { id: 'dir', rug: DECOR.rugDir, wallpaper: DECOR.wallDir, panel: '#6b4430', rail: '#c9a24a', deskTop: '#6e4a32', deskFrame: '#3d2a1e', chair: '#7b2f2f', accessory: 'crown' },
  dev: { id: 'dev', rug: DECOR.rugDev, wallpaper: DECOR.wallDev, panel: '#3a4756', rail: '#3fbf9a', deskTop: '#ece8e0', deskFrame: '#3a3f47', chair: null, accessory: 'headphones' },
  sis: { id: 'sis', rug: DECOR.rugSis, wallpaper: DECOR.wallSis, panel: '#6d7c8a', rail: '#f2c230', deskTop: '#cfd5db', deskFrame: '#4a525c', chair: '#2f3b47', accessory: 'hardhat' },
  fin: { id: 'fin', rug: DECOR.rugFin, wallpaper: DECOR.wallFin, panel: '#b58d3d', rail: '#3f6e4e', deskTop: '#c08a5a', deskFrame: '#3f6e4e', chair: '#3f6e4e', accessory: 'cap' },
  mkt: { id: 'mkt', rug: DECOR.rugMkt, wallpaper: DECOR.wallMkt, panel: '#f0b8cf', rail: '#f6d36b', deskTop: '#f6f2ec', deskFrame: '#e98fb4', chair: null, accessory: 'beret' },
  leg: { id: 'leg', rug: DECOR.rugLeg, wallpaper: DECOR.wallLeg, panel: '#4a2c22', rail: '#b08d57', deskTop: '#5b3424', deskFrame: '#3a2218', chair: '#2f4a3a', accessory: 'bowtie' },
  ven: { id: 'ven', rug: DECOR.rugVen, wallpaper: DECOR.wallVen, panel: '#d9773a', rail: '#f6efe2', deskTop: '#c08a5a', deskFrame: '#a8532a', chair: null, accessory: 'headset' },
  rrhh: { id: 'rrhh', rug: DECOR.rugRrhh, wallpaper: DECOR.wallRrhh, panel: '#a7c4e0', rail: '#f4ecf7', deskTop: '#e3cfa8', deskFrame: '#9c86c9', chair: '#b7a3db', accessory: 'flower' },
}

const ORDER: ThemeId[] = ['dir', 'dev', 'sis', 'fin', 'mkt', 'leg', 'ven', 'rrhh']

/** The theme of a department: its own when its id is known, otherwise one picked by position. */
export function themeFor(departmentId: string, index: number): Theme {
  return THEMES[departmentId as ThemeId] ?? THEMES[ORDER[((index % ORDER.length) + ORDER.length) % ORDER.length]]
}
