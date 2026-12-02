// Génère l'icône NAS en pur Node.js (pas de dépendances)
import { createWriteStream } from 'fs'
import { deflateSync }       from 'zlib'
import { mkdirSync }         from 'fs'
import { execSync }          from 'child_process'
import path                  from 'path'
import { fileURLToPath }     from 'url'

const __dir  = path.dirname(fileURLToPath(import.meta.url))
const ASSETS = path.join(__dir, '../assets')
mkdirSync(ASSETS, { recursive: true })

// ─── Canvas RGBA ──────────────────────────────────────────────────────────────
function makeCanvas(W, H) {
  const buf = new Uint8Array(W * H * 4)
  const px  = (x, y, r, g, b, a) => {
    if (x < 0 || x >= W || y < 0 || y >= H) return
    const i = (y * W + x) * 4
    const sa = a / 255, da = buf[i+3] / 255
    const oa = sa + da * (1 - sa)
    if (oa === 0) return
    buf[i]   = (r * sa + buf[i]   * da * (1-sa)) / oa
    buf[i+1] = (g * sa + buf[i+1] * da * (1-sa)) / oa
    buf[i+2] = (b * sa + buf[i+2] * da * (1-sa)) / oa
    buf[i+3] = oa * 255
  }
  return { buf, W, H, px }
}

// ─── SDF helpers (anti-aliasing) ─────────────────────────────────────────────
function sdfRoundRect(cx, x0,y0,x1,y1, radius) {
  const qx = Math.max(x0+radius, Math.min(x1-radius, cx.x)) - cx.x
  const qy = Math.max(y0+radius, Math.min(y1-radius, cx.y)) - cx.y
  return Math.sqrt(qx*qx + qy*qy) - radius
}

function fillRoundRect(cv, x0,y0,x1,y1, radius, r,g,b,a, aa=1) {
  for (let y = Math.max(0, y0-aa); y <= Math.min(cv.H-1, y1+aa); y++) {
    for (let x = Math.max(0, x0-aa); x <= Math.min(cv.W-1, x1+aa); x++) {
      const d    = sdfRoundRect({ x, y }, x0,y0,x1,y1, radius)
      const mask = Math.max(0, Math.min(1, 0.5 - d))
      if (mask > 0) cv.px(x, y, r, g, b, Math.round(a * mask))
    }
  }
}

function fillCircle(cv, cx,cy,radius, r,g,b,a) {
  const aa = 1.5
  for (let y = Math.max(0, cy-radius-2); y <= Math.min(cv.H-1, cy+radius+2); y++) {
    for (let x = Math.max(0, cx-radius-2); x <= Math.min(cv.W-1, cx+radius+2); x++) {
      const d    = Math.sqrt((x-cx)**2 + (y-cy)**2) - radius
      const mask = Math.max(0, Math.min(1, 0.5 - d / aa))
      if (mask > 0) cv.px(x, y, r, g, b, Math.round(a * mask))
    }
  }
}

// Blur box simple
function blur(cv, radius) {
  const src = new Uint8Array(cv.buf)
  const r   = Math.max(1, Math.round(radius))
  const W = cv.W, H = cv.H
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let rr=0,gg=0,bb=0,aa=0,n=0
      for (let dy=-r; dy<=r; dy++) for (let dx=-r; dx<=r; dx++) {
        const nx=x+dx, ny=y+dy
        if (nx>=0&&nx<W&&ny>=0&&ny<H) {
          const i=(ny*W+nx)*4
          rr+=src[i]; gg+=src[i+1]; bb+=src[i+2]; aa+=src[i+3]; n++
        }
      }
      const i=(y*W+x)*4
      cv.buf[i]=rr/n; cv.buf[i+1]=gg/n; cv.buf[i+2]=bb/n; cv.buf[i+3]=aa/n
    }
  }
}

// ─── Génère l'icône ───────────────────────────────────────────────────────────
function renderIcon(S) {
  const cv = makeCanvas(S, S)
  const p  = v => Math.round(v * S / 1024)

  // ── Fond arrondi : dégradé bleu sombre ──────────────────────────────────────
  const pad = p(32)
  const rad = p(200)
  for (let y = pad; y <= S-pad; y++) {
    for (let x = pad; x <= S-pad; x++) {
      const d = sdfRoundRect({x,y}, pad,pad,S-pad,S-pad, rad)
      if (d <= 1) {
        const t  = (y - pad) / (S - 2*pad)
        const rr = Math.round(12  + t * 18)
        const gg = Math.round(20  + t * 34)
        const bb = Math.round(40  + t * 62)
        const mask = Math.max(0, Math.min(1, 0.5 - d))
        cv.px(x, y, rr, gg, bb, Math.round(255 * mask))
      }
    }
  }

  // ── Lueur en haut à gauche ───────────────────────────────────────────────────
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = x - S*0.25, dy = y - S*0.15
      const dist = Math.sqrt(dx*dx + dy*dy) / (S * 0.55)
      const glow = Math.max(0, 1 - dist) ** 2
      if (glow > 0.01) cv.px(x,y, 80,140,255, Math.round(28 * glow))
    }
  }

  // ── Bordure fine ────────────────────────────────────────────────────────────
  for (let y = pad; y <= S-pad; y++) {
    for (let x = pad; x <= S-pad; x++) {
      const d = Math.abs(sdfRoundRect({x,y}, pad,pad,S-pad,S-pad, rad))
      if (d < 1.5) cv.px(x, y, 80, 140, 255, Math.round(40 * (1 - d/1.5)))
    }
  }

  // ── Corps du NAS ─────────────────────────────────────────────────────────────
  const bx0=p(140), by0=p(180), bx1=p(884), by1=p(844)
  const brad = p(72)

  // Ombre
  const shadow = makeCanvas(S, S)
  fillRoundRect(shadow, bx0+p(16),by0+p(22),bx1+p(16),by1+p(22), brad, 0,0,0,120)
  blur(shadow, p(28))
  for (let i=0; i<S*S*4; i+=4) {
    const a = shadow.buf[i+3]/255
    if (a>0) cv.px(i/4%S, Math.floor(i/4/S), 0,0,0, shadow.buf[i+3])
  }

  // Corps principal
  fillRoundRect(cv, bx0,by0,bx1,by1, brad, 24,38,72, 255)

  // Face avant
  fillRoundRect(cv, bx0+p(20),by0+p(20),bx1-p(20),by1-p(20), p(52), 30,46,82, 255)

  // Reflet haut
  fillRoundRect(cv, bx0+p(20),by0+p(20),bx1-p(20),by0+p(140), p(52), 255,255,255, 12)

  // ── Slots disques ─────────────────────────────────────────────────────────────
  const nSlots  = 4
  const slotH   = p(90)
  const slotGap = p(30)
  const totalH  = nSlots*slotH + (nSlots-1)*slotGap
  const startY  = Math.round((by0+by1-totalH)/2) + p(8)
  const slotPad = p(56)
  const ledSize = p(24)

  const ledColors = [
    [52, 211, 153],   // vert
    [52, 211, 153],   // vert
    [52, 211, 153],   // vert
    [251, 146, 60],   // orange (disk busy)
  ]

  for (let i=0; i<nSlots; i++) {
    const sy  = startY + i*(slotH+slotGap)
    const sx0 = bx0 + slotPad
    const sx1 = bx1 - p(110)

    // Slot
    fillRoundRect(cv, sx0,sy,sx1,sy+slotH, p(18), 14,22,44, 255)
    fillRoundRect(cv, sx0,sy,sx1,sy+p(16), p(10), 255,255,255, 10)  // reflet

    // Bande déco dans le slot
    for (let x=sx0+p(16); x<sx0+p(80); x++) {
      for (let y=sy+p(28); y<sy+slotH-p(28); y++) {
        cv.px(x, y, 40, 65, 110, 180)
      }
    }

    // LED
    const [lr,lg,lb] = ledColors[i]
    const lx = bx1 - p(66)
    const ly = Math.round(sy + slotH/2)

    // Halo
    fillCircle(cv, lx,ly,p(28), lr,lg,lb, 45)
    // Corps LED
    fillCircle(cv, lx,ly,ledSize/2, lr,lg,lb, 255)
    // Reflet LED
    fillCircle(cv, lx-p(6),ly-p(8), p(7), 255,255,255, 150)
  }

  // ── Petite lumière en bas à droite ────────────────────────────────────────────
  fillCircle(cv, bx1-p(46),by1-p(46), p(18), 99,160,255, 200)
  fillCircle(cv, bx1-p(46),by1-p(46), p(8),  200,220,255, 255)

  return cv
}

// ─── Encode PNG ───────────────────────────────────────────────────────────────
function encodePNG(cv) {
  const { buf, W, H } = cv
  const raw = Buffer.alloc(H * (W * 4 + 1))
  for (let y = 0; y < H; y++) {
    raw[y * (W*4+1)] = 0  // filter type None
    Buffer.from(buf.buffer, y*W*4, W*4).copy(raw, y*(W*4+1)+1)
  }
  const compressed = deflateSync(raw, { level: 6 })
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4)
  ihdr[8]=8; ihdr[9]=6; ihdr[10]=0; ihdr[11]=0; ihdr[12]=0

  function chunk(type, data) {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
    const t   = Buffer.from(type)
    const crc = crc32(Buffer.concat([t, data]))
    const c   = Buffer.alloc(4); c.writeUInt32BE(crc >>> 0)
    return Buffer.concat([len, t, data, c])
  }

  return Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function crc32(buf) {
  let crc = 0xFFFFFFFF
  const table = new Uint32Array(256)
  for (let i=0; i<256; i++) {
    let c=i
    for (let k=0; k<8; k++) c = (c&1) ? (0xEDB88320 ^ (c>>>1)) : (c>>>1)
    table[i]=c
  }
  for (const b of buf) crc = table[(crc^b)&0xFF] ^ (crc>>>8)
  return (crc^0xFFFFFFFF)>>>0
}

// ─── Main ─────────────────────────────────────────────────────────────────────
console.log('Generating icons...')

const sizes = [16, 32, 64, 128, 256, 512, 1024]
for (const sz of sizes) {
  const cv  = renderIcon(sz)
  const png = encodePNG(cv)
  const out = path.join(ASSETS, `icon_${sz}.png`)
  const ws  = createWriteStream(out)
  ws.write(png); ws.end()
  console.log(`  ✓ ${sz}x${sz}`)
}

// Icône tray monochrome (22x22 et 44x44)
function renderTray(S) {
  const cv = makeCanvas(S, S)
  const p  = v => Math.round(v * S / 44)
  const W  = (0,0,0,220)

  // Boîtier
  fillRoundRect(cv, p(4),p(8),p(40),p(36), p(4), 0,0,0,220)
  // Séparateur
  for (let x=p(4); x<=p(40); x++) cv.px(x, p(22), 255,255,255,200)
  // Slots
  fillRoundRect(cv, p(7), p(10), p(20), p(19), p(1), 255,255,255, 160)
  fillRoundRect(cv, p(7), p(24), p(20), p(33), p(1), 255,255,255, 160)
  // LEDs
  fillCircle(cv, p(33),p(14), p(2.5), 0,0,0, 200)
  fillCircle(cv, p(33),p(29), p(2.5), 0,0,0, 200)
  return cv
}

for (const sz of [44, 22]) {
  const suffix = sz === 44 ? '@2x' : ''
  const cv     = renderTray(sz)
  const png    = encodePNG(cv)
  const out    = path.join(ASSETS, `iconTemplate${suffix}.png`)
  const ws     = createWriteStream(out)
  ws.write(png); ws.end()
  console.log(`  ✓ Tray ${sz}x${sz}`)
}

// .icns
console.log('\nBuilding .icns...')
const iconset = '/tmp/nas-tray.iconset'
execSync(`mkdir -p ${iconset}`)
const mapping = [
  ['icon_16.png',   'icon_16x16.png'],
  ['icon_32.png',   'icon_16x16@2x.png'],
  ['icon_32.png',   'icon_32x32.png'],
  ['icon_64.png',   'icon_32x32@2x.png'],
  ['icon_128.png',  'icon_128x128.png'],
  ['icon_256.png',  'icon_128x128@2x.png'],
  ['icon_256.png',  'icon_256x256.png'],
  ['icon_512.png',  'icon_256x256@2x.png'],
  ['icon_512.png',  'icon_512x512.png'],
  ['icon_1024.png', 'icon_512x512@2x.png'],
]
for (const [src, dst] of mapping)
  execSync(`cp "${ASSETS}/${src}" "${iconset}/${dst}"`)
execSync(`iconutil -c icns ${iconset} -o ${ASSETS}/icon.icns`)
console.log('  ✓ icon.icns')
console.log('\nDone!')
