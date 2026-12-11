import { CanvasTexture, LinearFilter, RepeatWrapping, SRGBColorSpace } from 'three'
import { ATLAS, ATLAS_SIZE, DEPARTMENT_SIGNS, FLOOR_SIGNS, type Rect, departmentSignRect, floorSignRect } from './atlas'

// Every texture of the office is drawn here at start-up: no image downloads, works offline.
// A seeded random keeps the office identical on every visit.

export function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

export function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (!g) throw new Error('2D canvas is not available')
  return { c, g }
}

export function texture(c: HTMLCanvasElement, srgb = true) {
  const t = new CanvasTexture(c)
  if (srgb) t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}

export const SERIF = 'Georgia, "Times New Roman", serif'
export const HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive'

// ---------- floor ----------

export function floorTexture() {
  const { c, g } = canvas(1024, 1024)
  const rnd = seeded(7)
  const rows = 16
  const rowH = 1024 / rows
  for (let r = 0; r < rows; r++) {
    let x = -Math.floor(rnd() * 400)
    while (x < 1024) {
      const len = 260 + rnd() * 300
      const light = 44 + rnd() * 9
      g.fillStyle = `hsl(${26 + rnd() * 8} ${30 + rnd() * 8}% ${light}%)`
      g.fillRect(x, r * rowH, len, rowH)
      // grain
      g.strokeStyle = `hsl(25 35% ${light - 10}% / 0.35)`
      g.lineWidth = 1
      for (let k = 0; k < 6; k++) {
        const y = r * rowH + 6 + rnd() * (rowH - 12)
        g.beginPath()
        g.moveTo(x, y)
        g.bezierCurveTo(x + len * 0.3, y + rnd() * 6 - 3, x + len * 0.6, y + rnd() * 6 - 3, x + len, y)
        g.stroke()
      }
      g.fillStyle = 'hsl(25 30% 30% / 0.55)'
      g.fillRect(x, r * rowH, 2, rowH) // butt joint
      x += len
    }
    g.fillStyle = 'hsl(25 30% 28% / 0.6)'
    g.fillRect(0, r * rowH, 1024, 2) // gap between rows
  }
  const t = texture(c)
  t.wrapS = RepeatWrapping
  t.wrapT = RepeatWrapping
  return t
}

// ---------- atlas ----------

export function inRect(g: CanvasRenderingContext2D, r: Rect, draw: (w: number, h: number) => void) {
  g.save()
  g.beginPath()
  g.rect(r.x, r.y, r.w, r.h)
  g.clip()
  g.translate(r.x, r.y)
  draw(r.w, r.h)
  g.restore()
}

export function speckle(g: CanvasRenderingContext2D, w: number, h: number, rnd: () => number, alpha = 0.06) {
  for (let i = 0; i < (w * h) / 60; i++) {
    g.fillStyle = rnd() < 0.5 ? `rgb(0 0 0 / ${alpha})` : `rgb(255 255 255 / ${alpha})`
    g.fillRect(rnd() * w, rnd() * h, 2, 2)
  }
}

function sign(g: CanvasRenderingContext2D, r: Rect, text: string) {
  inRect(g, r, (w, h) => {
    g.fillStyle = '#b07a4f'
    g.fillRect(0, 0, w, h)
    for (let y = 8; y < h; y += 22) {
      g.fillStyle = 'rgb(80 45 20 / 0.18)'
      g.fillRect(0, y, w, 2)
    }
    g.fillStyle = '#fff5e6'
    g.font = `bold 64px ${HAND}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, w / 2, h / 2 + 4)
  })
}

/** Door sign of a department: wood, a stripe of its colour and its name. */
function departmentSign(g: CanvasRenderingContext2D, r: Rect, name: string, color: string) {
  inRect(g, r, (w, h) => {
    g.fillStyle = '#5a3b28'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#f6efe2'
    g.fillRect(6, 6, w - 12, h - 12)
    g.fillStyle = color
    g.fillRect(6, 6, 34, h - 12)
    g.beginPath()
    g.arc(w - 40, h / 2, 14, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#2f2a26'
    g.textAlign = 'left'
    g.textBaseline = 'middle'
    let size = 64
    do {
      g.font = `bold ${size}px ${HAND}`
      size -= 4
    } while (g.measureText(name).width > w - 130 && size > 28)
    g.fillText(name, 60, h / 2 + 4)
  })
}

/** One line of the lobby directory: a floor and who is there. */
export interface DirectoryLine {
  label: string
  names: string[]
}

export function atlasTexture(departments: { name: string; color: string }[] = [], directory: DirectoryLine[] = [], floorLabels: string[] = []) {
  const { c, g } = canvas(ATLAS_SIZE, ATLAS_SIZE)
  const rnd = seeded(42)

  // Clock face
  inRect(g, ATLAS.clock, (w) => {
    const r = w / 2
    g.fillStyle = '#f6efe2'
    g.fillRect(0, 0, w, w)
    g.fillStyle = '#2f3437'
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2
      const long = i % 5 === 0
      g.save()
      g.translate(r, r)
      g.rotate(a)
      g.fillRect(-(long ? 4 : 1.5), -r + 14, long ? 8 : 3, long ? 26 : 12)
      g.restore()
    }
    g.font = `bold 34px ${SERIF}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    for (const [n, x, y] of [['12', r, 62], ['3', w - 60, r], ['6', r, w - 60], ['9', 60, r]] as const) g.fillText(n, x, y)
    g.font = `16px ${SERIF}`
    g.fillStyle = '#8a6a4f'
    g.fillText('MADRID', r, r + 46)
  })

  // Dartboard
  inRect(g, ATLAS.dartboard, (w) => {
    const r = w / 2
    g.fillStyle = '#1c1c1c'
    g.fillRect(0, 0, w, w)
    for (let i = 0; i < 20; i++) {
      const a0 = (i / 20) * Math.PI * 2 - Math.PI / 20
      const a1 = a0 + (Math.PI * 2) / 20
      for (const [rad, color] of [
        [r * 0.95, i % 2 ? '#c8352e' : '#2e8b57'],
        [r * 0.88, i % 2 ? '#141414' : '#efe0c0'],
        [r * 0.6, i % 2 ? '#c8352e' : '#2e8b57'],
        [r * 0.54, i % 2 ? '#141414' : '#efe0c0'],
      ] as const) {
        g.beginPath()
        g.moveTo(r, r)
        g.arc(r, r, rad, a0, a1)
        g.fillStyle = color
        g.fill()
      }
    }
    g.beginPath()
    g.arc(r, r, r * 0.1, 0, Math.PI * 2)
    g.fillStyle = '#2e8b57'
    g.fill()
    g.beginPath()
    g.arc(r, r, r * 0.045, 0, Math.PI * 2)
    g.fillStyle = '#c8352e'
    g.fill()
  })

  // Poster: sunset over hills (boho)
  inRect(g, ATLAS.posterSunset, (w, h) => {
    g.fillStyle = '#f3e6d0'
    g.fillRect(0, 0, w, h)
    const cx = w / 2
    for (const [rad, color] of [[110, '#f2b880'], [82, '#eb8f5a'], [54, '#d9663f']] as const) {
      g.beginPath()
      g.arc(cx, h * 0.55, rad, Math.PI, 0)
      g.fillStyle = color
      g.fill()
    }
    g.fillStyle = '#8a5a44'
    g.beginPath()
    g.moveTo(0, h * 0.62)
    g.quadraticCurveTo(w * 0.35, h * 0.45, w * 0.7, h * 0.6)
    g.quadraticCurveTo(w * 0.9, h * 0.66, w, h * 0.58)
    g.lineTo(w, h)
    g.lineTo(0, h)
    g.fill()
    g.fillStyle = '#5e4033'
    g.beginPath()
    g.moveTo(0, h * 0.75)
    g.quadraticCurveTo(w * 0.5, h * 0.62, w, h * 0.78)
    g.lineTo(w, h)
    g.lineTo(0, h)
    g.fill()
    g.fillStyle = '#f3e6d0'
    g.font = `20px ${SERIF}`
    g.textAlign = 'center'
    g.fillText('Sierra de Guadarrama', cx, h - 22)
    speckle(g, w, h, rnd)
  })

  // Poster: leaves and shapes
  inRect(g, ATLAS.posterLeaf, (w, h) => {
    g.fillStyle = '#e9dfcc'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#c97b5b'
    g.beginPath()
    g.arc(w * 0.68, h * 0.3, 58, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#e0b45a'
    g.fillRect(w * 0.12, h * 0.62, w * 0.36, h * 0.22)
    g.strokeStyle = '#3f6b4b'
    g.fillStyle = '#4f7f5a'
    for (let i = 0; i < 7; i++) {
      g.save()
      g.translate(w * 0.42, h * 0.8)
      g.rotate(-1.2 + i * 0.32)
      g.beginPath()
      g.ellipse(0, -70, 16, 62, 0, 0, Math.PI * 2)
      g.fill()
      g.restore()
    }
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(w * 0.42, h * 0.8)
    g.lineTo(w * 0.42, h * 0.95)
    g.stroke()
    speckle(g, w, h, rnd)
  })

  // Board game
  inRect(g, ATLAS.boardGame, (w) => {
    const s = w / 8
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++) {
        g.fillStyle = (i + j) % 2 ? '#6b4a33' : '#ecd9b6'
        g.fillRect(i * s, j * s, s, s)
      }
  })

  // Vinyl record
  inRect(g, ATLAS.vinyl, (w) => {
    const r = w / 2
    g.fillStyle = '#111'
    g.fillRect(0, 0, w, w)
    g.strokeStyle = 'rgb(255 255 255 / 0.08)'
    for (let k = 30; k < r; k += 5) {
      g.beginPath()
      g.arc(r, r, k, 0, Math.PI * 2)
      g.stroke()
    }
    g.fillStyle = '#e2763f'
    g.beginPath()
    g.arc(r, r, 40, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#111'
    g.beginPath()
    g.arc(r, r, 5, 0, Math.PI * 2)
    g.fill()
  })

  // Arcade screen: an original little pixel scene
  inRect(g, ATLAS.arcadeScreen, (w, h) => {
    g.fillStyle = '#0b0f2a'
    g.fillRect(0, 0, w, h)
    const px = 16
    for (let i = 0; i < 40; i++) {
      g.fillStyle = ['#ff5c8a', '#ffd166', '#4ee6a8', '#5cc8ff', '#b388ff'][i % 5]
      g.fillRect(Math.floor(rnd() * 16) * px, Math.floor(rnd() * 9) * px, px, px)
    }
    g.fillStyle = '#4ee6a8'
    g.fillRect(0, h - 3 * px, w, px)
    g.fillStyle = '#ffd166'
    g.fillRect(7 * px, h - 5 * px, 2 * px, 2 * px)
    g.fillStyle = '#fff'
    g.font = 'bold 22px monospace'
    g.fillText('SCORE 04210', 12, 28)
  })

  inRect(g, ATLAS.arcadeMarquee, (w, h) => {
    const grad = g.createLinearGradient(0, 0, w, 0)
    grad.addColorStop(0, '#ff5c8a')
    grad.addColorStop(1, '#7c5cff')
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#fff'
    g.font = 'bold 46px monospace'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('ARCADE', w / 2, h / 2 + 2)
  })

  // Café chalkboard
  inRect(g, ATLAS.chalkboard, (w, h) => {
    g.fillStyle = '#26332d'
    g.fillRect(0, 0, w, h)
    speckle(g, w, h, rnd, 0.05)
    g.fillStyle = '#f4efe6'
    g.textAlign = 'center'
    g.font = `bold 58px ${HAND}`
    g.fillText('Cafetería', w / 2, 70)
    g.font = `30px ${HAND}`
    g.textAlign = 'left'
    const items: [string, string][] = [
      ['Café con leche', '1,40'],
      ['Cortado', '1,20'],
      ['Colacao', '1,50'],
      ['Tostada con tomate', '2,00'],
      ['Churros', '2,50'],
    ]
    items.forEach(([name, price], i) => {
      g.fillText(name, 36, 125 + i * 40)
      g.textAlign = 'right'
      g.fillText(`${price} €`, w - 36, 125 + i * 40)
      g.textAlign = 'left'
    })
  })

  sign(g, ATLAS.signDescanso, 'Descanso')
  sign(g, ATLAS.signOcio, 'Ocio')
  sign(g, ATLAS.signCafe, 'Cafetería')
  sign(g, ATLAS.signGym, 'Gimnasio')
  sign(g, ATLAS.signLobby, 'Recepción')
  sign(g, ATLAS.signBoardroom, 'Sala de juntas')
  sign(g, ATLAS.signMeeting, 'Reuniones')
  sign(g, ATLAS.signTerrace, 'Terraza')

  // Lift panels: the floor's name on slate.
  floorLabels.slice(0, FLOOR_SIGNS).forEach((label, i) => {
    if (!label) return
    inRect(g, floorSignRect(i), (w, h) => {
      g.fillStyle = '#2f3a40'
      g.fillRect(0, 0, w, h)
      g.strokeStyle = '#c9a24a'
      g.lineWidth = 4
      g.strokeRect(8, 8, w - 16, h - 16)
      g.fillStyle = '#f6efe2'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.font = `bold ${label.length > 3 ? 26 : 56}px system-ui, sans-serif`
      g.fillText(label, w / 2, h / 2 + 2)
    })
  })

  // Lobby directory: every floor, top first, and who works there.
  inRect(g, ATLAS.directory, (w, h) => {
    g.fillStyle = '#26313a'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#c9a24a'
    g.fillRect(0, 0, w, 6)
    g.fillStyle = '#f6efe2'
    g.textAlign = 'left'
    g.textBaseline = 'alphabetic'
    g.font = `bold 26px ${SERIF}`
    g.fillText('Directorio', 16, 40)
    const lines = [...directory].reverse()
    const step = Math.min(64, (h - 64) / Math.max(1, lines.length))
    lines.forEach((line, i) => {
      const y = 64 + i * step
      g.fillStyle = '#c9a24a'
      g.font = 'bold 17px system-ui, sans-serif'
      g.fillText(line.label, 16, y + 14)
      g.fillStyle = '#dfe6ea'
      g.font = '14px system-ui, sans-serif'
      const text = line.names.join(' · ')
      let cut = text
      while (g.measureText(cut).width > w - 88 && cut.length > 4) cut = cut.slice(0, -2)
      g.fillText(cut === text ? cut : `${cut.trimEnd()}…`, 78, y + 14)
      g.fillStyle = 'rgb(255 255 255 / 0.12)'
      g.fillRect(16, y + step - 12, w - 32, 1)
    })
  })
  departments.slice(0, DEPARTMENT_SIGNS).forEach((d, i) => departmentSign(g, departmentSignRect(i), d.name, d.color))

  // Polished stone tiles for the corridors and the lobby: 4 × 4 slabs with faint veins.
  inRect(g, ATLAS.stone, (w) => {
    const n = 4
    const s = w / n
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const l = 88 + rnd() * 4
        g.fillStyle = `hsl(36 18% ${l}%)`
        g.fillRect(i * s, j * s, s, s)
        g.strokeStyle = `hsl(30 10% ${l - 14}% / 0.35)`
        g.lineWidth = 1.5
        for (let v = 0; v < 2; v++) {
          g.beginPath()
          let x = i * s + rnd() * s
          let y = j * s
          g.moveTo(x, y)
          while (y < (j + 1) * s) {
            x += (rnd() - 0.5) * 40
            y += 20 + rnd() * 30
            g.lineTo(x, Math.min(y, (j + 1) * s))
          }
          g.stroke()
        }
      }
    }
    g.fillStyle = 'hsl(30 12% 70%)'
    for (let i = 0; i <= n; i++) {
      g.fillRect(i * s - 2, 0, 4, w)
      g.fillRect(0, i * s - 2, w, 4)
    }
    speckle(g, w, w, rnd, 0.03)
  })

  // Lounge rug: berber diamonds
  inRect(g, ATLAS.rugLounge, (w, h) => {
    g.fillStyle = '#efe6d6'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = '#4a3a30'
    g.lineWidth = 6
    const step = 96
    for (let x = -step; x < w + step; x += step) {
      g.beginPath()
      for (let y = 0, k = 0; y <= h; y += step / 2, k++) g.lineTo(x + (k % 2 ? step / 2 : 0), y)
      g.stroke()
    }
    g.fillStyle = '#c47a58'
    g.fillRect(0, 0, w, 22)
    g.fillRect(0, h - 22, w, 22)
    speckle(g, w, h, rnd, 0.06)
  })

  // Games rug: pastel slices
  inRect(g, ATLAS.rugPlay, (w) => {
    const r = w / 2
    const colors = ['#f2a3a3', '#f6d38b', '#a9d6b0', '#9cc7e8', '#c7b2e6', '#f7c4a0']
    for (let i = 0; i < 12; i++) {
      g.beginPath()
      g.moveTo(r, r)
      g.arc(r, r, r, (i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2)
      g.fillStyle = colors[i % colors.length]
      g.fill()
    }
    g.beginPath()
    g.arc(r, r, r * 0.25, 0, Math.PI * 2)
    g.fillStyle = '#fff7ea'
    g.fill()
    speckle(g, w, w, rnd, 0.05)
  })

  return texture(c)
}

// ---------- outside ----------

/**
 * City silhouette as a mask: red = building, green = lit window, blue = near layer.
 * The shader colours it by time of day (hazy by day, windows lit at night).
 */
export function skylineTexture() {
  const W = 2048
  const H = 512
  const { c, g } = canvas(W, H)
  const rnd = seeded(11)
  g.clearRect(0, 0, W, H)

  const building = (x: number, w: number, top: number, near: boolean) => {
    const b = near ? 255 : 0
    g.fillStyle = `rgb(255 0 ${b})`
    g.fillRect(x, top, w, H - top)
    for (let y = top + 10; y < H - 12; y += 18) {
      for (let wx = x + 6; wx < x + w - 8; wx += 14) {
        if (rnd() < 0.42) {
          g.fillStyle = `rgb(255 255 ${b})`
          g.fillRect(wx, y, 6, 8)
        }
      }
    }
  }

  // Far layer, then a near one in front
  for (let x = 0; x < W; ) {
    const w = 60 + rnd() * 110
    building(x, w, 140 + rnd() * 220, false)
    x += w + rnd() * 10
  }
  // Two leaning towers, a nod to Madrid's skyline
  for (const [x, lean] of [[1180, 40], [1330, -40]] as const) {
    g.fillStyle = 'rgb(255 0 0)'
    g.beginPath()
    g.moveTo(x, H)
    g.lineTo(x + lean, 70)
    g.lineTo(x + lean + 70, 70)
    g.lineTo(x + 70, H)
    g.fill()
  }
  for (let x = -40; x < W; ) {
    const w = 80 + rnd() * 140
    building(x, w, 300 + rnd() * 140, true)
    x += w + 20 + rnd() * 60
  }
  // Trees along the street
  for (let x = 0; x < W; x += 34 + rnd() * 30) {
    g.fillStyle = 'rgb(255 0 255)'
    g.beginPath()
    g.arc(x, H - 30 - rnd() * 20, 26 + rnd() * 16, 0, Math.PI * 2)
    g.fill()
  }
  g.fillRect(0, H - 30, W, 30)
  const t = texture(c, false)
  t.minFilter = LinearFilter
  t.generateMipmaps = false
  return t
}

/** Soft round sprite for lamp glows. */
export function glowTexture() {
  const { c, g } = canvas(64, 64)
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgb(255 255 255 / 1)')
  grad.addColorStop(0.25, 'rgb(255 255 255 / 0.45)')
  grad.addColorStop(1, 'rgb(255 255 255 / 0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  return texture(c, false)
}

/**
 * Sunbeams: left half is a beam fading towards the floor, right half a four-pane window patch.
 */
export function raysTexture() {
  const { c, g } = canvas(256, 128)
  const beam = g.createLinearGradient(0, 0, 0, 128)
  beam.addColorStop(0, 'rgb(255 255 255 / 0.9)')
  beam.addColorStop(1, 'rgb(255 255 255 / 0)')
  g.fillStyle = beam
  g.fillRect(0, 0, 128, 128)
  const sides = g.createLinearGradient(0, 0, 128, 0)
  sides.addColorStop(0, 'rgb(0 0 0 / 1)')
  sides.addColorStop(0.15, 'rgb(0 0 0 / 0)')
  sides.addColorStop(0.85, 'rgb(0 0 0 / 0)')
  sides.addColorStop(1, 'rgb(0 0 0 / 1)')
  g.globalCompositeOperation = 'destination-out'
  g.fillStyle = sides
  g.fillRect(0, 0, 128, 128)
  g.globalCompositeOperation = 'source-over'
  g.fillStyle = 'rgb(255 255 255 / 0.85)'
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) g.fillRect(128 + 6 + x * 61, 6 + y * 61, 55, 55)
  return texture(c, false)
}
