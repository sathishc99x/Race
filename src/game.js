// Game engine: plain JS, no React. App.jsx drives it with requestAnimationFrame.

export const W = 360
export const H = 600
export const LANES = 4
const ROAD_X = 30
const LANE_W = 75
const CAR_W = 38
const CAR_H = 68
const PLAYER_Y = H - 110

const COLORS = {
  verge: '#10151f',
  road: '#1a2030',
  line: '#d9d4bf',
  accent: '#ffc23d',
  car: '#e5484d',
  rumbleA: '#e5484d',
  rumbleB: '#eef0f6',
}
const TRAFFIC = ['#4aa3ff', '#9b8cff', '#3ecf8e', '#e8eaf0', '#ff9f43', '#5ad1d1']

const laneX = (i) => ROAD_X + LANE_W * (i + 0.5)
const rand = (a, b) => a + Math.random() * (b - a)

export function createGame() {
  return {
    state: 'ready', // ready | play | over
    speed: 240,
    dist: 0,
    bonus: 0,
    lineOff: 0,
    spawnT: 0.5,
    shake: 0,
    flash: 0,
    player: { lane: 1, x: laneX(1) },
    cars: [],
    pops: [],
  }
}

export function startGame(g) {
  g.state = 'play'
  g.speed = 240
  g.dist = 0
  g.bonus = 0
  g.spawnT = 0.5
  g.shake = 0
  g.flash = 0
  g.cars = []
  g.pops = []
  g.player = { lane: 1, x: laneX(1) }
}

export function steer(g, dir) {
  if (g.state !== 'play') return
  g.player.lane = Math.max(0, Math.min(LANES - 1, g.player.lane + dir))
}

function spawn(g) {
  const occupied = new Set()
  for (const c of g.cars) if (c.y < 120) occupied.add(c.lane)
  if (occupied.size >= LANES - 2) return
  let lane
  let tries = 0
  do {
    lane = Math.floor(Math.random() * LANES)
    tries++
  } while (occupied.has(lane) && tries < 12)
  if (occupied.has(lane)) return
  g.cars.push({
    lane,
    x: laneX(lane),
    y: -CAR_H,
    v: rand(90, 160),
    color: TRAFFIC[Math.floor(Math.random() * TRAFFIC.length)],
    passed: false,
  })
}

// Advances the game by dt seconds. Returns 'crash' on the frame the player hits a car.
export function update(g, dt, reduceMotion = false) {
  if (g.state === 'ready') {
    g.lineOff += 160 * dt
    return null
  }
  if (g.state === 'over') {
    g.shake = Math.max(0, g.shake - dt)
    g.flash = Math.max(0, g.flash - dt)
    return null
  }

  g.speed = Math.min(640, g.speed + 7 * dt)
  g.lineOff += g.speed * dt
  g.dist += (g.speed * dt) / 22

  const p = g.player
  p.x += (laneX(p.lane) - p.x) * Math.min(1, dt * 14)

  g.spawnT -= dt
  if (g.spawnT <= 0) {
    spawn(g)
    g.spawnT = rand(0.5, 1.0) * (330 / g.speed) * 1.3
  }

  for (let i = g.cars.length - 1; i >= 0; i--) {
    const c = g.cars[i]
    c.y += (g.speed - c.v) * dt

    if (!c.passed && c.y > PLAYER_Y + CAR_H) {
      c.passed = true
      if (Math.abs(c.lane - p.lane) === 1) {
        g.bonus += 5
        g.pops.push({ x: c.x, y: PLAYER_Y - 10, t: 0.8, text: '+5 close' })
      }
    }
    if (c.y > H + CAR_H) {
      g.cars.splice(i, 1)
      continue
    }
    if (Math.abs(c.x - p.x) < CAR_W - 6 && Math.abs(c.y - PLAYER_Y) < CAR_H - 8) {
      g.state = 'over'
      g.shake = reduceMotion ? 0 : 0.45
      g.flash = 0.25
      return 'crash'
    }
  }

  for (let i = g.pops.length - 1; i >= 0; i--) {
    g.pops[i].t -= dt
    g.pops[i].y -= 30 * dt
    if (g.pops[i].t <= 0) g.pops.splice(i, 1)
  }
  return null
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function drawRoad(ctx, g) {
  ctx.fillStyle = COLORS.verge
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = COLORS.road
  ctx.fillRect(ROAD_X, 0, LANE_W * LANES, H)

  const seg = 24
  const off = g.lineOff % (seg * 2)
  for (let y = -seg * 2 + off; y < H; y += seg) {
    const odd = Math.round((y - off) / seg) % 2 === 0
    ctx.fillStyle = odd ? COLORS.rumbleA : COLORS.rumbleB
    ctx.fillRect(ROAD_X - 9, y, 7, seg)
    ctx.fillRect(ROAD_X + LANE_W * LANES + 2, y, 7, seg)
  }

  ctx.fillStyle = COLORS.line
  const dash = 34
  const per = dash + 34
  const o = g.lineOff % per
  for (let l = 1; l < LANES; l++) {
    const x = ROAD_X + LANE_W * l - 1.5
    for (let dy = -per + o; dy < H; dy += per) ctx.fillRect(x, dy, 3, dash)
  }
}

function drawCar(ctx, x, y, color, hero) {
  const w = CAR_W
  const h = CAR_H
  const left = x - w / 2
  const top = y - h / 2

  ctx.fillStyle = 'rgba(0,0,0,.35)'
  roundRect(ctx, left + 3, top + 5, w, h, 9)
  ctx.fill()

  if (hero) {
    const grad = ctx.createLinearGradient(0, top, 0, top - 150)
    grad.addColorStop(0, 'rgba(255,194,61,.30)')
    grad.addColorStop(1, 'rgba(255,194,61,0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.moveTo(left + 4, top + 6)
    ctx.lineTo(left - 14, top - 150)
    ctx.lineTo(left + w + 14, top - 150)
    ctx.lineTo(left + w - 4, top + 6)
    ctx.closePath()
    ctx.fill()
  }

  ctx.fillStyle = color
  roundRect(ctx, left, top, w, h, 9)
  ctx.fill()

  ctx.fillStyle = 'rgba(10,14,22,.82)'
  roundRect(ctx, left + 6, top + 16, w - 12, 15, 4)
  ctx.fill()
  roundRect(ctx, left + 7, top + 41, w - 14, 11, 3)
  ctx.fill()

  ctx.fillStyle = 'rgba(255,255,255,.14)'
  ctx.fillRect(left + w / 2 - 1, top + 3, 2, 10)

  ctx.fillStyle = '#fff4c9'
  ctx.fillRect(left + 4, top + 1, 8, 4)
  ctx.fillRect(left + w - 12, top + 1, 8, 4)
  ctx.fillStyle = '#ff3b3b'
  ctx.fillRect(left + 4, top + h - 5, 8, 4)
  ctx.fillRect(left + w - 12, top + h - 5, 8, 4)
}

export function draw(ctx, g) {
  ctx.save()
  if (g.shake > 0) {
    const k = g.shake / 0.45
    ctx.translate(rand(-5, 5) * k, rand(-5, 5) * k)
  }
  drawRoad(ctx, g)
  for (const c of g.cars) drawCar(ctx, c.x, c.y, c.color, false)
  drawCar(ctx, g.player.x, PLAYER_Y, COLORS.car, true)

  ctx.textAlign = 'center'
  ctx.font = "700 14px 'Chakra Petch', system-ui, sans-serif"
  for (const p of g.pops) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.t / 0.4))
    ctx.fillStyle = COLORS.accent
    ctx.fillText(p.text, p.x, p.y)
  }
  ctx.globalAlpha = 1
  ctx.restore()

  if (g.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${g.flash * 1.6})`
    ctx.fillRect(0, 0, W, H)
  }
}
