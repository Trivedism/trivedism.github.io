// An animated print of the shore. Only the stepped outlines in the sky,
// breaking surf and cursor wake change between frames.
const tau = Math.PI * 2
const {max, min, cos, sin, floor, round, sqrt} = Math
const clamp = (v, lo = 0, hi = 1) => min(hi, max(lo, v))
const ink = ' .:;+ox0X%#@'
const cw = 9, ch = 14
export const period = 16

// Sample the actual photograph once. Box filtering keeps the tiny buildings
// legible without letting bright walls swallow the darker window frames.
function samplePhoto(input, cols, rows, makeCanvas) {
  const surface = makeCanvas(1536, 2048)
  const source = surface.getContext('2d', {willReadFrequently:true})
  source.drawImage(input, 0, 0, 1536, 2048)
  const pixels = source.getImageData(0, 0, 1536, 2048).data
  const grid = []
  for (let y = 0; y < rows; ++y) {
    const ya = round(y / rows * 2048), yb = round((y + 1) / rows * 2048)
    for (let x = 0; x < cols; ++x) {
      const xa = round(x / cols * 1536), xb = round((x + 1) / cols * 1536)
      let r = 0, g = 0, b = 0, n = 0
      for (let j = ya; j < yb; ++j) {
        for (let i = xa; i < xb; ++i) {
          const p = (1536 * j + i) * 4
          const w = (i - xa > 0 && xb - i > 1 && j - ya > 1 && yb - j > 2) ? 2 : 1
          r += pixels[p] * w
          g += pixels[p+1] * w
          b += pixels[p+2] * w
          n += w
        }
      }
      r /= n
      g /= n
      b /= n
      const l = .26*r + .62*g + .12*b
      const row = (ya + yb) / 2
      const u = (x + .5) / cols, v = (y + .5) / rows
      // The skyline includes a narrow radio mast on the far left.
      const sky = (row < 703 && !(Math.abs(u-.0855)<.0033 && row > 626)) || (row < 917 && b-r > 13 && l > 129)
      const water = row > 1517 + (u - .5) * 20
      const sand = row > 1365 && !water && l > 103 && r > b + 18
      const index = grid.length
      const noise = sin(index*12.345+925.721) * 48253.53
      grid.push({x, y, u, v, r, g, b, l, row, sky, sand, water, grain:noise-floor(noise)-.5})
    }
  }
  surface.width = surface.height = 1
  for (let i = 0; i < grid.length; ++i) {
    const c = grid[i]
    const avg = [i-1, i+1, i-cols, i+cols].reduce((acc, j) => acc + (grid[j]?.l ?? c.l),0)/4
    c.detail = clamp(c.l - avg, -38, 38)
    c.raw = c.l + .67*c.detail
    if (c.sky || c.water) continue
    // Warm walls, clay roofs, and muted olive foliage use separate inks.
    const {r, g, b, raw, row} = c
    let group = 1
    if (c.sand) group = 5
    else if (r-g > 17 && r-b > 20) group = 3
    else if (g-b > 8 && g-r > -7 && c.l < 114 && row < 1350) group = 2
    else if (r-b > 19 && raw > 120) group = 4
    c.group = group
    c.shade = clamp((225 - raw) / 183)
    if (c.sand) c.shade = clamp((228 - raw) / 158)
  }
  return grid
}

// A small font atlas keeps rendering independent of viewport pixel density.
// Each ramp goes from highlight to shadow. Night mode prints light on dark.
const day = [
  ['#d5e5f1','#71b5e8','#3984cf','#2871c7'],
  ['#d5d1c4','#837d72','#2e3743','#071822'],
  ['#d7d3aa','#93925f','#42562d','#122516'],
  ['#ebc8ac','#cd8654','#a24923','#612e21'],
  ['#e0d6c6','#cba475','#946632','#473726'],
  ['#e5ceae','#c39859','#93622e','#55391d'],
  ['#c2e3df','#63a8be','#237690','#0e4263'],
  ['#d2eceb','#77b3ba','#337f88','#125259'],
  ['#b9d9f1','#3c8bcd','#286099','#112e50']
]
const night = [
  ['#152939','#345570','#648fba','#88b0e7'],
  ['#203249','#758997','#bfced0','#ffffeb'],
  ['#142935','#527460','#9db58b','#d9f8b1'],
  ['#442d2f','#955336','#dc884a','#ffe1a1'],
  ['#2e292a','#8b6751','#cca36e','#ffe5b1'],
  ['#4c3833','#826047','#cd9a5d','#efcfa9'],
  ['#17313d','#2f586c','#47869d','#73b2c8'],
  ['#102739','#3e7691','#61b0c8','#95d9d4'],
  ['#102739','#719bb5','#bdd4e0','#ffffff']
]
const levels = 32
function atlas(makeCanvas, dark) {
  const palette = dark ? night : day
  const sheet = makeCanvas(ink.length*cw,palette.length*levels*ch)
  const g = sheet.getContext('2d')
  g.font = '600 15px Plex, monospace'
  g.lineWidth = .63
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  for (let i=0; i<palette.length; i++) {
    const rgb = palette[i].map(s => [1,3,5].map(k => parseInt(s.slice(k,k+2),16)))
    for (let k=0; k<levels; k++) {
      const f = (k/(levels-1))*3
      const j = min(2,floor(f))
      const color = rgb[j].map((v,a)=>round(v+(rgb[j+1][a]-v)*(f-j)))
      g.strokeStyle = g.fillStyle = 'rgb(' + color.join(',') + ')'
      for (let h=1; h<ink.length; h++) {
        g.strokeText(ink[h],(h+.5)*cw,(i*levels+k)*ch+11.2)
        g.fillText(ink[h],(h+.5)*cw,(i*levels+k)*ch+11.2)
      }
    }
  }
  return sheet
}

export function createShore(input, target, makeCanvas, small=false) {
  const cols = small ? 126 : 168, rows = small ? 108 : 144
  const grid = samplePhoto(input,cols,rows,makeCanvas)
  const last = new Int32Array(cols*rows)
  target.width = cw*cols
  target.height = ch*rows
  const ctx = target.getContext('2d')
  let sheet, nightMode
  const sea = [], sky = []
  const clouds = new Float32Array(grid.length)
  const earth = []
  for (let i=0; i<grid.length; i++) {
    const c = grid[i]
    if (c.sky) {
      sky.push(i)
      clouds[i] = (c.b-c.r)*.0065 + (174-c.l)*.0085 + .235
    } else if (c.water) sea.push(i)
    else earth.push(i)
  }
  // For any cloud samples beyond the skyline, extend the last clean sky row.
  for (let i=cols; i<grid.length; i++) if (!grid[i].sky) clouds[i]=clouds[i-cols]
  const paint = (i, family, weight, char) => {
    const brightness = round(clamp(weight)*(levels-1))
    const offset = family*levels+brightness
    const glyph = clamp(round(char),0,ink.length-1)
    const tag = (offset<<4)+glyph
    if (last[i]===tag) return
    last[i]=tag
    const x=grid[i].x*cw, y=grid[i].y*ch
    ctx.clearRect(x,y,cw,ch)
    if (glyph) ctx.drawImage(sheet, glyph*cw, offset*ch, cw, ch, x, y, cw, ch)
  }
  const strength = new Float32Array(cols*rows)
  let previousWake = []
  function draw(seconds, dark=false, trail=null) {
    if (nightMode !== dark) {
      sheet = atlas(makeCanvas,dark)
      nightMode = dark
      last.fill(-1)
      for (const i of earth) {
        const c = grid[i]
        paint(i,c.group,c.shade, c.shade*11.9-.2)
      }
    }
    for (const i of previousWake) {
      const c = grid[i]
      if (!c.sky && !c.water) paint(i,c.group,c.shade,c.shade*11.9-.2)
    }
    previousWake = []
    const phase = tau * seconds / period
    for (const i of sky) {
      const {u,v,x,y,grain} = grid[i]
      const ax = clamp(x - cols*(.053*sin(phase)+.013*cos(phase+v*12)),0,cols-1)
      const j = y*cols+floor(ax)
      const wind = clouds[j]+(clouds[min(j+1,cols*y+cols-1)]-clouds[j])*(ax%1)
      const mist = .045*sin(18*u+v*14-phase) + .021*sin(u*44-v*35-phase*2) + .009*grain
      const shade = clamp(wind+mist,.17,.88)
      paint(i,0,shade,shade*6.3+1.66)
    }
    for (const i of sea) {
      const {u,row,raw,grain} = grid[i]
      const z = (row-1510)/538
      const cross = sin(12*u + phase*2)+.35*cos(38*u - phase*3)+.16*sin(94*u + phase*5)
      // The two wave fronts move towards the sand. Irregular crests form and
      // break at different points across the frame, with traces of foam behind.
      const swell = 2.18*sqrt(z+.08) + seconds*4/period + .037*cross - .108*u
      const p = swell-floor(swell)
      const crest = Math.exp(-(((p-.21)*10)**2))
      const lace = .45 + .29*sin(41*u - phase*5 + 16*z) + .26*sin(u*145 + 7*phase+z*31)
      const glint = .054*sin(z*92+u*18+phase*9+sin(61*u+phase*3)) + .041*cos(z*177-u*74+phase*7)
      const shade = clamp((220 - raw) / 191 + .053 + .065*grain + glint + .053*cos(tau*p)
        - (crest*(.32+.34*lace) + .108*lace*max(0,1-(p-.28)**2*13)))
      paint(i, z < .28 || z > .72 ? 6 : 7, shade, shade*12.2)
    }
    // Touch or mouse motion leaves a tapering trail across the characters.
    if (trail && trail.length) {
      const life = .95, aspect = ch/cw
      const touched = []
      for (let t=0; t<trail.length; t++) {
        const pt = trail[t]
        const age = (seconds - pt.at) / life
        if (age < 0 || age >= 1) continue
        const fade = (1 - age) * (1 - age)
        const rad = .008 + (1 - age) * .026
        const prev = !pt.start && t > 0 && pt.at - trail[t-1].at < .16 ? trail[t-1] : null
        const x1 = cols * pt.u, y1 = rows * pt.v
        const x0 = prev ? cols * prev.u : x1, y0 = prev ? rows * prev.v : y1
        const padX = cols * rad * 1.9, padY = padX / aspect
        const minX = max(0, floor(min(x0, x1) - padX)), maxX = min(cols - 1, Math.ceil(max(x0, x1) + padX))
        const minY = max(0, floor(min(y0, y1) - padY)), maxY = min(rows - 1, Math.ceil(max(y0, y1) + padY))
        const dx = x1 - x0, dy = (y1 - y0) * aspect
        const len2 = dx*dx + dy*dy
        for (let y=minY; y<=maxY; y++) {
          for (let x=minX; x<=maxX; x++) {
            const px = x - x0, py = (y - y0) * aspect
            const proj = len2 > 0 ? clamp((px*dx + py*dy) / len2) : 0
            const d = sqrt((px - proj*dx)**2 + (py - proj*dy)**2) / cols
            const val = Math.exp(-((d / rad) ** 2) * 2.0) * fade
            if (val < .04) continue
            const i = y*cols + x
            if (strength[i] === 0) touched.push(i)
            if (val > strength[i]) strength[i] = val
          }
        }
      }
      for (const i of touched) {
        const e = strength[i]
        strength[i] = 0
        const code = last[i]
        const s = (code>>4)%levels/(levels-1)
        const k = code%16
        paint(i, floor((code>>4)/levels), s + e*(s>.45?-.46:.44), k + e*(k>5?-5:4))
        previousWake.push(i)
      }
    }
  }
  return {draw, cols, rows}
}
