import { useCallback, useEffect, useRef, useState } from 'react'
import { W, H, createGame, startGame, steer, update, draw } from './game.js'

const BEST_KEY = 'midnight-lanes-best'

function loadBest() {
  try {
    return parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0
  } catch {
    return 0
  }
}

function Stat({ label, value, unit }) {
  return (
    <div className="stat">
      <small>{label}</small>
      <b>
        {value}
        <i>{unit}</i>
      </b>
    </div>
  )
}

export default function App() {
  const canvasRef = useRef(null)
  const startBtnRef = useRef(null)
  const gameRef = useRef(createGame())
  const phaseRef = useRef('ready')
  const bestRef = useRef(loadBest())

  const [phase, setPhaseState] = useState('ready') // ready | play | crashed | over
  const [hud, setHud] = useState({ dist: 0, speed: 0 })
  const [best, setBest] = useState(bestRef.current)
  const [result, setResult] = useState(null) // { total, isBest }

  const setPhase = useCallback((p) => {
    phaseRef.current = p
    setPhaseState(p)
  }, [])

  const start = useCallback(() => {
    startGame(gameRef.current)
    setResult(null)
    setPhase('play')
  }, [setPhase])

  const handleCrash = useCallback(() => {
    const g = gameRef.current
    const total = Math.floor(g.dist + g.bonus)
    const isBest = total > bestRef.current
    if (isBest) {
      bestRef.current = total
      setBest(total)
      try {
        localStorage.setItem(BEST_KEY, String(total))
      } catch {
        /* storage unavailable, best score just won't persist */
      }
    }
    setResult({ total, isBest })
    setPhase('crashed')
    setTimeout(() => {
      if (phaseRef.current === 'crashed') setPhase('over')
    }, 450)
  }, [setPhase])

  // Canvas setup and game loop
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = W * dpr
    canvas.height = H * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let last = performance.now()
    let raf = 0

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const g = gameRef.current
      if (update(g, dt, reduceMotion) === 'crash') handleCrash()
      draw(ctx, g)

      const dist = Math.floor(g.dist + g.bonus)
      const speed = Math.round(g.speed * 0.3)
      setHud((h) => (h.dist === dist && h.speed === speed ? h : { dist, speed }))

      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [handleCrash])

  // Keyboard controls
  useEffect(() => {
    const onKey = (e) => {
      const k = e.key
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
        e.preventDefault()
        steer(gameRef.current, -1)
      } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
        e.preventDefault()
        steer(gameRef.current, 1)
      } else if ((k === 'Enter' || k === ' ') && phaseRef.current !== 'play') {
        if (document.activeElement !== startBtnRef.current) {
          e.preventDefault()
          start()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [start])

  // Focus the button when the result screen appears
  useEffect(() => {
    if (phase === 'over') startBtnRef.current?.focus({ preventScroll: true })
  }, [phase])

  const onCanvasPointer = (e) => {
    const r = canvasRef.current.getBoundingClientRect()
    steer(gameRef.current, e.clientX - r.left < r.width / 2 ? -1 : 1)
  }

  const showOverlay = phase === 'ready' || phase === 'over'

  return (
    <main className="wrap">
      <div className="hud">
        <Stat label="Distance" value={hud.dist} unit="m" />
        <Stat label="Best" value={best} unit="m" />
        <Stat label="Speed" value={hud.speed} unit="km/h" />
      </div>

      <div className="stage">
        <canvas
          ref={canvasRef}
          onPointerDown={onCanvasPointer}
          aria-label="Car game road"
        />
        {showOverlay && (
          <div className="overlay">
            <h1>{phase === 'over' ? (result?.isBest ? 'New best' : 'Crashed') : 'Midnight Lanes'}</h1>
            {phase === 'over' && result && (
              <div className="result">
                {result.total}
                <i>m</i>
              </div>
            )}
            <p>
              {phase === 'over'
                ? result?.isBest
                  ? 'That is your longest run on this device.'
                  : `Best so far: ${best} m. One more run?`
                : 'Four lanes, slower traffic, no brakes. Stay alive as the road gets faster.'}
            </p>
            <button ref={startBtnRef} className="btn" type="button" onClick={start}>
              {phase === 'over' ? 'Drive again' : 'Start driving'}
            </button>
          </div>
        )}
      </div>

      <div className="pad">
        <button
          type="button"
          aria-label="Steer left"
          onPointerDown={(e) => {
            e.preventDefault()
            steer(gameRef.current, -1)
          }}
        >
          &larr; Left
        </button>
        <button
          type="button"
          aria-label="Steer right"
          onPointerDown={(e) => {
            e.preventDefault()
            steer(gameRef.current, 1)
          }}
        >
          Right &rarr;
        </button>
      </div>
      <p className="hint">Arrow keys or A / D to change lanes. Enter or Space to restart.</p>
    </main>
  )
}
