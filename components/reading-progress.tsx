"use client"

import { useEffect, useRef } from "react"

export function ReadingProgress() {
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (window.CSS?.supports?.("animation-timeline: scroll(root)") || !bar.current) return

    // Browsers without native scroll timelines still follow content that grows
    // after navigation (diagrams, disclosures, fonts) without a render per tick.
    const element = bar.current
    let frame = 0
    function update() {
      frame = 0
      const max = document.documentElement.scrollHeight - window.innerHeight
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      element.style.transform = `scaleX(${progress})`
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update)
    }
    const observer = new ResizeObserver(schedule)
    observer.observe(document.body)
    update()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
    }
  }, [])

  return <div ref={bar} aria-hidden className="reading-progress" />
}
