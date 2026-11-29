import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useAppStore } from '@/store/useAppStore'
import { palette } from '@/lib/themePalette'

/**
 * FlowingCanvas — the one calm ambient background behind every page.
 * Rendered once in App.jsx (not per page), so it never restarts on
 * navigation. Each route has its own "mood" — drift direction, colour
 * mix and where the soft glows sit — and the canvas eases toward it
 * when you switch pages, so the background shifts a little instead of
 * jumping.
 *
 * Kept deliberately subtle: a few faint glows and small drifting specks.
 * Transparent, so the page colour (and glass blur) shows through.
 */

// angle: drift direction (radians); tint: 0 = sage specks → 1 = mint specks;
// gx/gy: where the main glow sits (fractions of the viewport).
const MOODS = {
  '/':              { angle: -0.15, tint: 0.55, gx: 0.72, gy: 0.45 },
  '/dashboard':     { angle:  0.10, tint: 0.35, gx: 0.25, gy: 0.20 },
  '/profiles':      { angle: -0.45, tint: 0.60, gx: 0.80, gy: 0.30 },
  '/memory':        { angle:  0.35, tint: 0.75, gx: 0.20, gy: 0.70 },
  '/safe':          { angle:  1.45, tint: 0.20, gx: 0.50, gy: 0.15 },
  '/legacy':        { angle: -0.80, tint: 0.45, gx: 0.70, gy: 0.75 },
  '/claim':         { angle:  0.60, tint: 0.65, gx: 0.30, gy: 0.40 },
  '/about':         { angle: -0.25, tint: 0.50, gx: 0.50, gy: 0.60 },
  '/activity':      { angle:  0.20, tint: 0.30, gx: 0.85, gy: 0.55 },
  '/organizations': { angle: -0.60, tint: 0.40, gx: 0.15, gy: 0.35 },
}
const DEFAULT_MOOD = { angle: 0, tint: 0.5, gx: 0.5, gy: 0.4 }
const moodFor = (path) => MOODS[path] || MOODS['/' + path.split('/')[1]] || DEFAULT_MOOD

const SPECKS = 70

export default function FlowingCanvas() {
  const canvasRef = useRef(null)
  const targetRef = useRef(DEFAULT_MOOD)
  const redrawRef = useRef(null)
  const { pathname } = useLocation()
  const theme = useAppStore((s) => s.theme)
  const reduceMotion = useAppStore((s) => s.reduceMotion)

  // New page → new target mood; the draw loop eases toward it.
  useEffect(() => {
    targetRef.current = moodFor(pathname)
    redrawRef.current?.()
  }, [pathname])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const P = palette(theme)
    const strength = P.light ? 0.7 : 1
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    let W = 0, H = 0, raf = 0

    const setSize = () => {
      W = window.innerWidth
      H = window.innerHeight
      canvas.width = W * dpr
      canvas.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    setSize()

    const mood = { ...targetRef.current }
    const specks = Array.from({ length: SPECKS }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      size: 0.6 + Math.random() * 1.6,
      speed: 0.08 + Math.random() * 0.22,
      alpha: 0.12 + Math.random() * 0.3,
      phase: Math.random() * Math.PI * 2,
      mix: Math.random(),
    }))
    let t = 0

    const lerp = (a, b, k) => a + (b - a) * k
    const mixRgb = (a, b, k) => a.map((v, i) => Math.round(lerp(v, b[i], k))).join(',')

    function frame(instant) {
      const target = targetRef.current
      const k = instant ? 1 : 0.02
      // ease toward the page's mood (shortest way round for the angle)
      let da = target.angle - mood.angle
      da = Math.atan2(Math.sin(da), Math.cos(da))
      mood.angle += da * k
      mood.tint = lerp(mood.tint, target.tint, k)
      mood.gx = lerp(mood.gx, target.gx, k)
      mood.gy = lerp(mood.gy, target.gy, k)

      ctx.clearRect(0, 0, W, H)

      // Soft glows: one main (moves with the mood) and one counter-glow.
      const glows = [
        { x: mood.gx * W + Math.sin(t * 0.3) * 30, y: mood.gy * H + Math.cos(t * 0.25) * 24, r: Math.max(W, H) * 0.45, rgb: P.forest, a: 0.16 },
        { x: (1 - mood.gx) * W, y: (1 - mood.gy) * H, r: Math.max(W, H) * 0.35, rgb: P.sage, a: 0.06 },
      ]
      for (const g of glows) {
        const grad = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r)
        grad.addColorStop(0, `rgba(${g.rgb},${g.a * strength})`)
        grad.addColorStop(1, `rgba(${g.rgb},0)`)
        ctx.fillStyle = grad
        ctx.fillRect(0, 0, W, H)
      }

      // Drifting specks
      const dx = Math.cos(mood.angle), dy = Math.sin(mood.angle)
      for (const s of specks) {
        if (!instant) {
          const wobble = Math.sin(t * 0.8 + s.phase) * 0.15
          s.x += (dx - dy * wobble) * s.speed
          s.y += (dy + dx * wobble) * s.speed
          if (s.x < -10) s.x = W + 10; else if (s.x > W + 10) s.x = -10
          if (s.y < -10) s.y = H + 10; else if (s.y > H + 10) s.y = -10
        }
        const twinkle = 0.7 + 0.3 * Math.sin(t * 0.6 + s.phase)
        const rgb = mixRgb(P.sageArr, P.mintArr, Math.min(1, s.mix * 0.6 + mood.tint * 0.6))
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${rgb},${s.alpha * twinkle * strength})`
        ctx.fill()
      }

      t += 0.01
    }

    function loop() {
      if (!document.hidden) frame(false)
      raf = requestAnimationFrame(loop)
    }

    // Reduced motion: one still frame, redrawn (at the new mood) on page change.
    redrawRef.current = reduceMotion ? () => frame(true) : null
    if (reduceMotion) frame(true)
    else loop()

    const onResize = () => { setSize(); if (reduceMotion) frame(true) }
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      redrawRef.current = null
    }
  }, [theme, reduceMotion])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: -1 }}
    />
  )
}
