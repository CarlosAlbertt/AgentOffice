import { ATLAS_SIZE, DECOR, type Rect } from './atlas'
import { HAND, SERIF, canvas, inRect, seeded, speckle, texture } from './textures'

// The departments' own prints: a rug, a wallpaper and a few pictures each. Drawn once at start-up
// on one canvas (one texture, two materials: lit for paper and fabric, self-lit for screens).

type G = CanvasRenderingContext2D

function roundRect(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
}

/** A rug: field colour, a border and a fringe line, then `pattern` inside the border. */
function rug(g: G, r: Rect, field: string, border: string, inner: string, pattern: (w: number, h: number) => void) {
  inRect(g, r, (w, h) => {
    g.fillStyle = border
    g.fillRect(0, 0, w, h)
    g.fillStyle = inner
    g.fillRect(18, 18, w - 36, h - 36)
    g.fillStyle = field
    g.fillRect(30, 30, w - 60, h - 60)
    g.save()
    g.beginPath()
    g.rect(30, 30, w - 60, h - 60)
    g.clip()
    pattern(w, h)
    g.restore()
  })
}

function dots(g: G, w: number, h: number, step: number, radius: number, color: string, offset = 0) {
  g.fillStyle = color
  for (let y = step / 2; y < h; y += step) {
    for (let x = step / 2 + ((Math.round(y / step) % 2) * offset); x < w; x += step) {
      g.beginPath()
      g.arc(x, y, radius, 0, Math.PI * 2)
      g.fill()
    }
  }
}

function stripes(g: G, w: number, h: number, step: number, width: number, color: string) {
  g.fillStyle = color
  for (let x = 0; x < w; x += step) g.fillRect(x, 0, width, h)
}

function flower(g: G, x: number, y: number, r: number, petal: string, heart: string) {
  g.fillStyle = petal
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    g.beginPath()
    g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75, 0, Math.PI * 2)
    g.fill()
  }
  g.fillStyle = heart
  g.beginPath()
  g.arc(x, y, r * 0.6, 0, Math.PI * 2)
  g.fill()
}

function heart(g: G, x: number, y: number, s: number, color: string) {
  g.fillStyle = color
  g.beginPath()
  g.moveTo(x, y + s * 0.35)
  g.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.35, y - s, x, y - s * 0.4)
  g.bezierCurveTo(x + s * 0.35, y - s, x + s, y - s * 0.4, x, y + s * 0.35)
  g.fill()
}

function frame(g: G, w: number, h: number, color: string, width: number) {
  g.strokeStyle = color
  g.lineWidth = width
  g.strokeRect(width / 2, width / 2, w - width, h - width)
}

function rugs(g: G, rnd: () => number) {
  // Dirección: deep green, gold border, a medallion.
  rug(g, DECOR.rugDir, '#2f5a46', '#c9a24a', '#24473a', (w, h) => {
    g.strokeStyle = 'rgb(201 162 74 / 0.55)'
    g.lineWidth = 4
    g.strokeRect(60, 60, w - 120, h - 120)
    g.fillStyle = '#c9a24a'
    g.beginPath()
    g.ellipse(w / 2, h / 2, 95, 120, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#7b2f2f'
    g.beginPath()
    g.ellipse(w / 2, h / 2, 78, 102, 0, 0, Math.PI * 2)
    g.fill()
    flower(g, w / 2, h / 2, 26, '#e8c873', '#2f5a46')
    for (const [x, y] of [[90, 90], [w - 90, 90], [90, h - 90], [w - 90, h - 90]]) flower(g, x, y, 14, '#c9a24a', '#7b2f2f')
  })
  // Programación: dark slate with circuit traces.
  rug(g, DECOR.rugDev, '#4d6b7d', '#16924d', '#36505f', (w, h) => {
    g.strokeStyle = 'rgb(125 227 194 / 0.6)'
    g.lineWidth = 5
    for (let i = 0; i < 16; i++) {
      let x = 40 + rnd() * (w - 80)
      let y = 40 + rnd() * (h - 80)
      g.beginPath()
      g.moveTo(x, y)
      for (let s = 0; s < 3; s++) {
        if (s % 2) y += (rnd() - 0.5) * 160
        else x += (rnd() - 0.5) * 160
        g.lineTo(x, y)
      }
      g.stroke()
      g.fillStyle = '#7de3c2'
      g.beginPath()
      g.arc(x, y, 8, 0, Math.PI * 2)
      g.fill()
    }
    g.fillStyle = 'rgb(255 255 255 / 0.12)'
    g.font = `bold 72px ${SERIF}`
    g.textAlign = 'center'
    g.fillText('{ }', w / 2, h / 2 + 24)
  })
  // Sistemas: raised-floor tiles, a few perforated.
  rug(g, DECOR.rugSis, '#c9d0d6', '#5d6b78', '#8b97a3', (w, h) => {
    const n = 5
    const s = (w - 60) / n
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const x = 30 + i * s
        const y = 30 + j * s
        g.fillStyle = (i + j) % 2 ? '#d3d9de' : '#c4ccd3'
        g.fillRect(x + 2, y + 2, s - 4, s - 4)
        if ((i * 3 + j) % 4 === 1) {
          g.fillStyle = 'rgb(60 70 80 / 0.35)'
          for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) g.fillRect(x + 12 + a * (s - 24) / 6, y + 12 + b * (s - 24) / 6, 5, 5)
        }
      }
    }
    g.fillStyle = '#f2c230'
    g.fillRect(30, h - 52, w - 60, 10)
  })
  // Finanzas: mustard argyle.
  rug(g, DECOR.rugFin, '#f1e2b8', '#3f6e4e', '#d9a400', (w, h) => {
    const s = 92
    for (let y = 0, row = 0; y < h + s; y += s / 2, row++) {
      for (let x = row % 2 ? s / 2 : 0; x < w + s; x += s) {
        g.fillStyle = (row + Math.round(x / s)) % 3 ? '#e5c766' : '#c9a44a'
        g.beginPath()
        g.moveTo(x, y - s / 2)
        g.lineTo(x + s / 2, y)
        g.lineTo(x, y + s / 2)
        g.lineTo(x - s / 2, y)
        g.fill()
      }
    }
    g.strokeStyle = 'rgb(63 110 78 / 0.6)'
    g.lineWidth = 3
    for (let x = -h; x < w; x += s) {
      g.beginPath()
      g.moveTo(x, 0)
      g.lineTo(x + h, h)
      g.moveTo(x + h, 0)
      g.lineTo(x, h)
      g.stroke()
    }
  })
  // Marketing: pink terrazzo with confetti.
  rug(g, DECOR.rugMkt, '#f7d3df', '#c92a7c', '#fbe8ef', (w, h) => {
    const colors = ['#c92a7c', '#f6c344', '#3fb6a8', '#7c5cd6', '#ff8a5c', '#ffffff']
    for (let i = 0; i < 140; i++) {
      g.fillStyle = colors[i % colors.length]
      g.save()
      g.translate(rnd() * w, rnd() * h)
      g.rotate(rnd() * Math.PI)
      const s = 6 + rnd() * 12
      if (i % 3) g.fillRect(-s, -s / 3, s * 2, s * 0.66)
      else {
        g.beginPath()
        g.arc(0, 0, s * 0.6, 0, Math.PI * 2)
        g.fill()
      }
      g.restore()
    }
  })
  // Legal: burgundy field with a navy and cream border, rows of small medallions.
  rug(g, DECOR.rugLeg, '#7a2630', '#1f2f4a', '#e8dcc0', (w, h) => {
    g.strokeStyle = '#e8dcc0'
    g.lineWidth = 3
    g.strokeRect(54, 54, w - 108, h - 108)
    for (let y = 110; y < h - 60; y += 96) {
      for (let x = 110; x < w - 60; x += 96) {
        g.fillStyle = '#1f2f4a'
        g.beginPath()
        g.moveTo(x, y - 26)
        g.lineTo(x + 26, y)
        g.lineTo(x, y + 26)
        g.lineTo(x - 26, y)
        g.fill()
        g.fillStyle = '#d9b26a'
        g.beginPath()
        g.arc(x, y, 8, 0, Math.PI * 2)
        g.fill()
      }
    }
  })
  // Ventas: market-awning stripes.
  rug(g, DECOR.rugVen, '#fbeedd', '#c7612a', '#f6efe2', (w, h) => {
    stripes(g, w, h, 76, 38, '#f4a259')
    g.fillStyle = 'rgb(255 255 255 / 0.25)'
    for (let y = 40; y < h; y += 60) g.fillRect(0, y, w, 4)
  })
  // Recursos humanos: lavender with daisies.
  rug(g, DECOR.rugRrhh, '#d9cdf0', '#8b7bc4', '#f4ecf7', (w, h) => {
    for (let i = 0; i < 26; i++) flower(g, 40 + rnd() * (w - 80), 40 + rnd() * (h - 80), 9 + rnd() * 6, i % 3 ? '#ffffff' : '#f7c6d9', '#f6c344')
  })
}

function wallpapers(g: G) {
  inRect(g, DECOR.wallDir, (w, h) => {
    g.fillStyle = '#3d6b55'
    g.fillRect(0, 0, w, h)
    stripes(g, w, h, 32, 3, 'rgb(201 162 74 / 0.65)')
    stripes(g, w, h, 32, 12, 'rgb(255 255 255 / 0.05)')
  })
  inRect(g, DECOR.wallDev, (w, h) => {
    g.fillStyle = '#34404e'
    g.fillRect(0, 0, w, h)
    const colors = ['#3fbf9a', '#5cc8ff', '#f6c344', '#ff6b8a']
    for (let y = 12, k = 0; y < h; y += 40, k++) {
      for (let x = 12 + (k % 2) * 20; x < w; x += 40) {
        g.fillStyle = colors[(x + y) % colors.length]
        g.globalAlpha = 0.35
        g.fillRect(x, y, 8, 8)
      }
    }
    g.globalAlpha = 1
  })
  inRect(g, DECOR.wallSis, (w, h) => {
    g.fillStyle = '#d8e3ec'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = 'rgb(80 110 140 / 0.25)'
    g.lineWidth = 2
    for (let x = 0; x < w; x += 32) {
      g.beginPath()
      g.moveTo(x, 0)
      g.lineTo(x, h)
      g.stroke()
    }
    for (let y = 0; y < h; y += 32) {
      g.beginPath()
      g.moveTo(0, y)
      g.lineTo(w, y)
      g.stroke()
    }
  })
  inRect(g, DECOR.wallFin, (w, h) => {
    g.fillStyle = '#f4ead0'
    g.fillRect(0, 0, w, h)
    stripes(g, w, h, 28, 6, 'rgb(217 164 0 / 0.35)')
    stripes(g, w, h, 28, 2, 'rgb(63 110 78 / 0.3)')
  })
  inRect(g, DECOR.wallMkt, (w, h) => {
    g.fillStyle = '#fbd9e5'
    g.fillRect(0, 0, w, h)
    dots(g, w, h, 36, 7, '#ffffff', 18)
    dots(g, w, h, 72, 4, '#f6c344', 36)
  })
  inRect(g, DECOR.wallLeg, (w, h) => {
    g.fillStyle = '#2f4a3a'
    g.fillRect(0, 0, w, h)
    stripes(g, w, h, 40, 16, 'rgb(255 255 255 / 0.06)')
    stripes(g, w, h, 40, 2, 'rgb(176 141 87 / 0.5)')
  })
  inRect(g, DECOR.wallVen, (w, h) => {
    g.fillStyle = '#fde7c8'
    g.fillRect(0, 0, w, h)
    g.fillStyle = 'rgb(242 116 32 / 0.25)'
    for (let y = 0; y < h; y += 48) {
      for (let x = (y / 48) % 2 ? 24 : 0; x < w; x += 48) {
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x + 12, y + 12)
        g.lineTo(x, y + 24)
        g.lineTo(x - 12, y + 12)
        g.fill()
      }
    }
  })
  inRect(g, DECOR.wallRrhh, (w, h) => {
    g.fillStyle = '#dbe9f6'
    g.fillRect(0, 0, w, h)
    g.fillStyle = 'rgb(110 166 94 / 0.45)'
    for (let y = 16, k = 0; y < h; y += 44, k++) {
      for (let x = 16 + (k % 2) * 22; x < w; x += 44) {
        g.beginPath()
        g.ellipse(x, y, 9, 4, -0.6, 0, Math.PI * 2)
        g.fill()
      }
    }
  })
}

function pictures(g: G, rnd: () => number) {
  // Oil landscape for the director's office.
  inRect(g, DECOR.painting, (w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#9fc6e0')
    sky.addColorStop(0.6, '#f3dcb0')
    g.fillStyle = sky
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#7d9c6a'
    g.beginPath()
    g.moveTo(0, h * 0.62)
    g.bezierCurveTo(w * 0.3, h * 0.42, w * 0.6, h * 0.7, w, h * 0.5)
    g.lineTo(w, h)
    g.lineTo(0, h)
    g.fill()
    g.fillStyle = '#5a7d4f'
    g.beginPath()
    g.moveTo(0, h * 0.8)
    g.bezierCurveTo(w * 0.4, h * 0.65, w * 0.7, h * 0.9, w, h * 0.75)
    g.lineTo(w, h)
    g.lineTo(0, h)
    g.fill()
    g.fillStyle = '#4b6a3f'
    for (const x of [90, 140, 400]) {
      g.beginPath()
      g.ellipse(x, h * 0.6, 26, 40, 0, 0, Math.PI * 2)
      g.fill()
    }
    frame(g, w, h, '#c9a24a', 26)
  })
  // Whiteboard: boxes and arrows.
  inRect(g, DECOR.whiteboard, (w, h) => {
    g.fillStyle = '#fbfbf8'
    g.fillRect(0, 0, w, h)
    g.lineWidth = 6
    const boxes: [number, number, string][] = [[60, 60, '#2b6cb0'], [210, 60, '#16924d'], [360, 60, '#c53030'], [210, 190, '#6b46c1']]
    for (const [x, y, c] of boxes) {
      g.strokeStyle = c
      roundRect(g, x, y, 100, 62, 10)
      g.stroke()
    }
    g.strokeStyle = '#333'
    g.lineWidth = 4
    for (const [a, b, c, d] of [[160, 91, 210, 91], [310, 91, 360, 91], [260, 122, 260, 190]]) {
      g.beginPath()
      g.moveTo(a, b)
      g.lineTo(c, d)
      g.stroke()
    }
    g.fillStyle = '#333'
    g.font = `bold 30px ${HAND}`
    g.fillText('API → DB', 320, 260)
    frame(g, w, h, '#b8bec6', 14)
  })
  // Cork mood board with notes and swatches.
  inRect(g, DECOR.moodboard, (w, h) => {
    g.fillStyle = '#c99a64'
    g.fillRect(0, 0, w, h)
    speckle(g, w, h, rnd, 0.12)
    const notes = ['#ffe17a', '#ff9ec2', '#9de0d0', '#b9a7f2', '#ffb27a', '#ffffff']
    for (let i = 0; i < 9; i++) {
      g.save()
      g.translate(70 + (i % 3) * 150 + rnd() * 20, 70 + Math.floor(i / 3) * 110 + rnd() * 10)
      g.rotate((rnd() - 0.5) * 0.3)
      g.fillStyle = notes[i % notes.length]
      g.fillRect(-50, -40, 100, 80)
      g.fillStyle = 'rgb(0 0 0 / 0.25)'
      for (let l = 0; l < 3; l++) g.fillRect(-36, -18 + l * 16, 72 - l * 14, 5)
      g.fillStyle = '#d33'
      g.beginPath()
      g.arc(0, -34, 6, 0, Math.PI * 2)
      g.fill()
      g.restore()
    }
    frame(g, w, h, '#8a5a3c', 16)
  })
  // HR photo board: polaroids and hearts.
  inRect(g, DECOR.photoBoard, (w, h) => {
    g.fillStyle = '#f4ecf7'
    g.fillRect(0, 0, w, h)
    const skies = ['#9fd3ec', '#f7c6d9', '#c7e6b5', '#ffe3a3', '#cbbcf0', '#a7c4e0']
    for (let i = 0; i < 6; i++) {
      g.save()
      g.translate(90 + (i % 3) * 165, 105 + Math.floor(i / 3) * 170)
      g.rotate((rnd() - 0.5) * 0.25)
      g.fillStyle = '#ffffff'
      g.fillRect(-62, -70, 124, 140)
      g.fillStyle = skies[i]
      g.fillRect(-52, -60, 104, 96)
      g.fillStyle = '#5b4a8a'
      g.beginPath()
      g.arc(0, 0, 22, 0, Math.PI * 2)
      g.fill()
      g.fillRect(-30, 18, 60, 18)
      g.restore()
    }
    for (let i = 0; i < 7; i++) heart(g, 30 + rnd() * (w - 60), 20 + rnd() * (h - 40), 16, i % 2 ? '#e85d8a' : '#f29cb8')
    frame(g, w, h, '#b9a1d6', 16)
  })
  // Finance chart: rising bars and a line.
  inRect(g, DECOR.chart, (w, h) => {
    g.fillStyle = '#fffdf6'
    g.fillRect(0, 0, w, h)
    const bars = [0.3, 0.42, 0.38, 0.55, 0.62, 0.78]
    bars.forEach((v, i) => {
      g.fillStyle = i % 2 ? '#d9a400' : '#3f6e4e'
      g.fillRect(50 + i * 50, h - 50 - v * (h - 110), 34, v * (h - 110))
    })
    g.strokeStyle = '#c53030'
    g.lineWidth = 6
    g.beginPath()
    bars.forEach((v, i) => g.lineTo(67 + i * 50, h - 80 - v * (h - 110)))
    g.stroke()
    g.fillStyle = '#333'
    g.fillRect(40, h - 48, w - 70, 4)
    g.font = `bold 34px ${SERIF}`
    g.fillText('+24 %', 40, 52)
    frame(g, w, h, '#3f6e4e', 14)
  })
  // Diploma with a seal.
  inRect(g, DECOR.diploma, (w, h) => {
    g.fillStyle = '#f7efd9'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#5b3424'
    g.font = `bold 30px ${SERIF}`
    g.textAlign = 'center'
    g.fillText('Diploma', w / 2, 74)
    g.fillStyle = 'rgb(60 40 30 / 0.5)'
    for (let l = 0; l < 5; l++) g.fillRect(40, 110 + l * 26, w - 80 - (l % 2) * 30, 6)
    g.fillStyle = '#b8323a'
    g.beginPath()
    g.arc(w - 66, h - 66, 28, 0, Math.PI * 2)
    g.fill()
    frame(g, w, h, '#2b1d16', 18)
    g.textAlign = 'left'
  })
  // Kanban: three columns of sticky notes.
  inRect(g, DECOR.kanban, (w, h) => {
    g.fillStyle = '#f7f6f2'
    g.fillRect(0, 0, w, h)
    const titles = ['To do', 'Doing', 'Done']
    const colors = ['#ffe17a', '#9de0d0', '#c7e6b5']
    titles.forEach((t, c) => {
      const x = 14 + c * ((w - 28) / 3)
      g.fillStyle = '#333'
      g.font = `bold 22px ${HAND}`
      g.fillText(t, x + 10, 34)
      for (let i = 0; i < 3 - (c === 2 ? 0 : c); i++) {
        g.fillStyle = colors[c]
        g.fillRect(x + 12, 48 + i * 62, (w - 28) / 3 - 26, 50)
      }
      g.fillStyle = 'rgb(0 0 0 / 0.15)'
      if (c > 0) g.fillRect(x, 10, 3, h - 20)
    })
    frame(g, w, h, '#9aa3ad', 10)
  })
  // "Abierto" shop sign.
  inRect(g, DECOR.openSign, (w, h) => {
    g.fillStyle = '#2f6f5e'
    roundRect(g, 4, 4, w - 8, h - 8, 26)
    g.fill()
    g.strokeStyle = '#f6efe2'
    g.lineWidth = 6
    roundRect(g, 14, 14, w - 28, h - 28, 20)
    g.stroke()
    g.fillStyle = '#fff5e6'
    g.font = `bold 50px ${HAND}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('Abierto', w / 2, h / 2 + 4)
    g.textAlign = 'left'
    g.textBaseline = 'alphabetic'
  })
  // Server rack front: rows of LEDs (shown self-lit).
  inRect(g, DECOR.rackLeds, (w, h) => {
    g.fillStyle = '#1b2027'
    g.fillRect(0, 0, w, h)
    for (let y = 10; y < h - 10; y += 26) {
      g.fillStyle = '#2a313b'
      g.fillRect(8, y, w - 16, 20)
      for (let x = 16; x < w - 20; x += 14) {
        const on = rnd()
        g.fillStyle = on < 0.55 ? '#38e08a' : on < 0.8 ? '#5cc8ff' : on < 0.92 ? '#ffb84d' : '#2a313b'
        g.fillRect(x, y + 7, 6, 6)
      }
    }
  })
  // Painting on the marketing easel.
  inRect(g, DECOR.canvasArt, (w, h) => {
    g.fillStyle = '#fff8ee'
    g.fillRect(0, 0, w, h)
    const blobs: [number, number, number, string][] = [[80, 100, 60, '#ff8a5c'], [170, 150, 70, '#3fb6a8'], [110, 230, 55, '#f6c344'], [190, 260, 40, '#c92a7c']]
    for (const [x, y, r, c] of blobs) {
      g.fillStyle = c
      g.globalAlpha = 0.85
      g.beginPath()
      g.arc(x, y, r, 0, Math.PI * 2)
      g.fill()
    }
    g.globalAlpha = 1
    frame(g, w, h, '#e8dcc6', 10)
  })
  // Chalk A-frame for sales.
  inRect(g, DECOR.chalkSign, (w, h) => {
    g.fillStyle = '#2b2f2e'
    g.fillRect(0, 0, w, h)
    speckle(g, w, h, rnd, 0.05)
    g.fillStyle = '#f6efe2'
    g.font = `bold 40px ${HAND}`
    g.textAlign = 'center'
    g.fillText('¡Hola!', w / 2, 70)
    g.font = `26px ${HAND}`
    g.fillText('Atención', w / 2, 130)
    g.fillText('al cliente', w / 2, 164)
    g.fillStyle = '#f4a259'
    g.fillText('☺ 9 – 18 h', w / 2, 240)
    frame(g, w, h, '#8a5a3c', 16)
    g.textAlign = 'left'
  })
  // Code on a screen (self-lit).
  inRect(g, DECOR.codeScreen, (w, h) => {
    g.fillStyle = '#1d2430'
    g.fillRect(0, 0, w, h)
    const colors = ['#7de3c2', '#5cc8ff', '#f6c344', '#ff8fb1', '#cdd6e0']
    for (let l = 0; l < 9; l++) {
      let x = 12 + (l % 3) * 14
      while (x < w - 30) {
        const len = 12 + rnd() * 40
        g.fillStyle = colors[Math.floor(rnd() * colors.length)]
        g.fillRect(x, 12 + l * 16, len, 7)
        x += len + 8
        if (rnd() < 0.25) break
      }
    }
  })
  // Monitoring dashboard (self-lit).
  inRect(g, DECOR.dashboard, (w, h) => {
    g.fillStyle = '#16202b'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = '#38e08a'
    g.lineWidth = 3
    g.beginPath()
    for (let x = 10; x < w / 2; x += 8) g.lineTo(x, 60 - Math.sin(x * 0.12) * 18 - rnd() * 10)
    g.stroke()
    g.strokeStyle = '#5cc8ff'
    g.beginPath()
    for (let x = w / 2 + 10; x < w - 10; x += 8) g.lineTo(x, 64 - Math.cos(x * 0.09) * 16)
    g.stroke()
    for (let i = 0; i < 4; i++) {
      g.fillStyle = ['#38e08a', '#38e08a', '#ffb84d', '#38e08a'][i]
      g.fillRect(14 + i * 60, 100, 50, 44)
    }
  })

  // The company's sign: a little helmeted head and the name, lit at night on the roof.
  inRect(g, DECOR.logo, (w, h) => {
    g.fillStyle = '#1f3a4a'
    roundRect(g, 0, 0, w, h, 26)
    g.fill()
    g.fillStyle = '#5ec4b6'
    g.beginPath()
    g.arc(62, h / 2, 40, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#1f3a4a'
    roundRect(g, 34, h / 2 - 14, 56, 26, 12)
    g.fill()
    g.fillStyle = '#8fe3ff'
    for (const x of [50, 74]) g.fillRect(x - 4, h / 2 - 7, 8, 12)
    g.fillStyle = '#ffd166'
    g.beginPath()
    g.arc(62, h / 2 - 52, 7, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#fbf7ef'
    g.textAlign = 'left'
    g.textBaseline = 'middle'
    g.font = 'bold 44px system-ui, sans-serif'
    g.fillText('Agent', 116, h / 2 + 3)
    const agent = g.measureText('Agent').width
    g.fillStyle = '#5ec4b6'
    g.fillText('Office', 116 + agent, h / 2 + 3)
  })
}

/** The departments' decor atlas (see DECOR). */
export function decorTexture() {
  const { c, g } = canvas(ATLAS_SIZE, ATLAS_SIZE)
  const rnd = seeded(11)
  rugs(g, rnd)
  wallpapers(g)
  pictures(g, rnd)
  return texture(c)
}
