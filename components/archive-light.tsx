"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"

// Coordinates follow the source illustration, including its compact rendition.
// The three paths sit on the glass edges, ordered from the book to the hand.
const WIDTH = 1672
const HEIGHT = 941
const plates = [
  [491, 678, 636, 646, 730, 669, 640, 712],
  [524, 630, 640, 599, 737, 625, 640, 660],
  [541, 564, 640, 536, 728, 563, 640, 590],
]

function projection(ctx: CanvasRenderingContext2D) {
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  glow.addColorStop(0, "#ffffff")
  glow.addColorStop(0.12, "#baffff")
  glow.addColorStop(0.36, "#34dfff99")
  glow.addColorStop(1, "#168aff00")

  function light(x: number, y: number, radius: number, alpha: number, stretch = 1) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(radius * stretch, radius)
    ctx.globalAlpha = alpha
    ctx.fillStyle = glow
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }

  return (t: number, lean: number) => {
    ctx.clearRect(0, 0, WIDTH, HEIGHT)
    ctx.globalCompositeOperation = "lighter"
    const charge = (t % 4.8) / 4.8
    const wave = (phase: number) => Math.max(0, 1 - Math.abs(charge - phase) * 9) ** 2
    light(640, 788, 68, 0.42 + wave(0.12) * 0.55, 1.7)
    light(640, 785 - charge * 540, 24, wave(0.31), 0.34)
    plates.forEach(([x, y, topX, topY, right, rightY, bottomX, bottomY], i) => {
      const power = wave(0.21 + 0.105 * i)
      if (!power) return
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(topX, topY)
      ctx.lineTo(right, rightY)
      ctx.lineTo(bottomX, bottomY)
      ctx.closePath()
      ctx.lineWidth = 3
      ctx.fillStyle = `rgba(102,244,255,${0.32 * power})`
      ctx.strokeStyle = `rgba(224,255,255,${power})`
      ctx.fill()
      ctx.stroke()
      light(640, y, 24, power, 3.8)
    })

    // A tilted orbit. The back half fades behind the glass and the near
    // half leaves a longer, brighter wake. Pointer input tilts only the light.
    for (let i = 0; i < 2; i++) {
      const angle = t * (i ? -1.06 : 1.42) + i * Math.PI
      const tilt = (i ? 0.18 : -0.23) + lean * 0.14
      for (let j = 32; j >= 0; j--) {
        const a = angle + j * (i ? 0.026 : -0.026)
        const x = Math.cos(a) * (i ? 179 : 210)
        const z = Math.sin(a)
        const y = 630 + z * 57 + tilt * x
        const strength = (1 - j / 33) * (0.66 + z * 0.32)
        light(620 + x, y, j === 0 ? 19 : 9, strength)
      }
    }

    // Sparks fan out from the binding with an upward drift and a soft landing.
    for (let i = 0; i < 36; i++) {
      const age = (t / (3.8 + (i % 7) * 0.49) + i * 0.618) % 1
      const x = 618 + Math.sin(i * 17) * (106 + 265 * age) + Math.sin(t + i) * 18
      const y = 766 - age * (290 + (i % 5) * 70)
      const brightness = Math.sin(age * Math.PI)
      light(x + lean * age * 72, y, 4 + (i % 4) * 2.6, brightness)
    }

    // Match the visible arc of the halo. The glint disappears behind the hair.
    const a = (t * 1.24) % (Math.PI * 2)
    const x = Math.cos(a) * 159
    const y = 73 - x * 0.095 + Math.sin(a) * 35
    const intensity = Math.min(1, Math.max(0, (0.84 - Math.sin(a)) * 4))
    light(1085 + x, y, 32, intensity)
    light(1085 + x, y, 4, intensity, 14)
    light(1241, 253, 24, 0.46 + 0.34 * Math.sin(t * 2.4))
  }
}

export function ArchiveLight() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const elapsed = useRef(0)
  const [paused, setPaused] = useState(false)
  const t = useTranslations("docsSite.home")
  const label = t(paused ? "playArt" : "pauseArt")

  useEffect(() => {
    const layer = canvas.current
    if (!layer || paused || !window.CanvasRenderingContext2D) return
    const ctx = layer.getContext("2d")
    if (!ctx) return
    const paint = projection(ctx)
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
    let visible = false
    let previous = 0
    let frame = 0
    let width = 0
    let lean = 0
    let target = 0

    function draw(now: number) {
      const step = previous ? Math.min((now - previous) / 1000, 0.05) : 0
      previous = now
      elapsed.current += step
      lean += (target - lean) * (1 - Math.exp(-step * 5))
      paint(elapsed.current, lean)
      frame = requestAnimationFrame(draw)
    }

    const sync = () => {
      const active = visible && !document.hidden && !reduced.matches && width > 0
      layer.dataset.running = String(active)
      if (active && !frame) frame = requestAnimationFrame(draw)
      if (!active) {
        cancelAnimationFrame(frame)
        previous = frame = 0
      }
    }
    const size = new ResizeObserver(([entry]) => {
      width = entry.contentRect.width
      if (width) {
        // Cap the backing store at the source resolution on high-DPI displays.
        layer.width = Math.min(WIDTH, Math.round(width * window.devicePixelRatio))
        layer.height = Math.round((layer.width * HEIGHT) / WIDTH)
        ctx.setTransform(layer.width / WIDTH, 0, 0, layer.height / HEIGHT, 0, 0)
      }
      sync()
    })
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    function point(event: PointerEvent) {
      if (width && event.pointerType !== "touch") target = (event.offsetX / width) * 2 - 1
    }
    function center() {
      target = 0
    }
    size.observe(layer)
    view.observe(layer)
    document.addEventListener("visibilitychange", sync)
    reduced.addEventListener("change", sync)
    layer.addEventListener("pointermove", point)
    layer.addEventListener("pointerleave", center)
    return () => {
      view.disconnect()
      size.disconnect()
      document.removeEventListener("visibilitychange", sync)
      reduced.removeEventListener("change", sync)
      layer.removeEventListener("pointermove", point)
      layer.removeEventListener("pointerleave", center)
      cancelAnimationFrame(frame)
      layer.dataset.running = "false"
    }
  }, [paused])

  return (
    <>
      <canvas className="archive-light" aria-hidden ref={canvas} />
      <button
        className="archive-toggle"
        type="button"
        aria-label={label}
        title={label}
        onClick={() => setPaused(!paused)}
      >
        <svg width="16" height="16" fill="currentColor" viewBox="0 0 16 16" aria-hidden>
          <path d={paused ? "M4 2.5v11L13 8Z" : "M4 3h3v10H4zM9 3h3v10H9z"} />
        </svg>
      </button>
    </>
  )
}
