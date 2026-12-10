/** Mascots stand on a shallow arc facing the default camera, like desks in a control room. */
export const ARC_RADIUS = 5.2
const SPREAD = 0.98

export interface Slot {
  x: number
  z: number
  /** Yaw that turns the mascot towards the room's centre of attention. */
  yaw: number
}

export function arcSlots(count: number): Slot[] {
  if (count <= 0) return []
  const spread = count === 1 ? 0 : SPREAD * Math.min(1, count / 8)
  return Array.from({ length: count }, (_, i) => {
    const angle = count === 1 ? 0 : -spread + (i * 2 * spread) / (count - 1)
    const x = ARC_RADIUS * Math.sin(angle)
    const z = ARC_RADIUS * (1 - Math.cos(angle))
    return { x, z, yaw: Math.atan2(-x, 8 - z) }
  })
}
