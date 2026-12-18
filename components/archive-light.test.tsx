import { act, fireEvent, render, screen } from "@testing-library/react"
import { ArchiveLight } from "./archive-light"

jest.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }))

it("draws while visible, freezes on pause and drops all frame work on unmount", () => {
  jest.useFakeTimers()
  const original = {
    IntersectionObserver: window.IntersectionObserver,
    ResizeObserver: window.ResizeObserver,
    CanvasRenderingContext2D: window.CanvasRenderingContext2D,
  }
  const ctx = {
    createRadialGradient: () => ({ addColorStop: jest.fn() }),
    clearRect: jest.fn(),
    save: jest.fn(),
    restore: jest.fn(),
    translate: jest.fn(),
    scale: jest.fn(),
    setTransform: jest.fn(),
    fillRect: jest.fn(),
    beginPath: jest.fn(),
    closePath: jest.fn(),
    stroke: jest.fn(),
    fill: jest.fn(),
    moveTo: jest.fn(),
    lineTo: jest.fn(),
  }
  jest
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
  let view!: (entries: { isIntersecting: boolean }[]) => void
  let resize!: (entries: { contentRect: { width: number } }[]) => void
  const observer = { observe: jest.fn(), disconnect: jest.fn() }
  Object.assign(window, {
    CanvasRenderingContext2D: class {},
    IntersectionObserver: jest.fn((callback) => {
      view = callback
      return observer
    }),
    ResizeObserver: jest.fn((callback) => {
      resize = callback
      return observer
    }),
  })
  try {
    const { container, unmount } = render(<ArchiveLight />)
    const canvas = container.querySelector("canvas")!
    const reveal = () => {
      resize([{ contentRect: { width: 2000 } }])
      view([{ isIntersecting: true }])
    }
    reveal()
    expect(canvas.width).toBe(1672)
    expect(canvas.height).toBe(941)
    fireEvent.pointerMove(canvas, { pointerType: "touch" })
    fireEvent.pointerLeave(canvas)
    act(() => jest.advanceTimersByTime(2300))
    expect(ctx.stroke).toHaveBeenCalled()
    expect(ctx.clearRect).toHaveBeenCalled()
    view([{ isIntersecting: false }])
    expect(jest.getTimerCount()).toBe(0)
    reveal()
    fireEvent.click(screen.getByRole("button", { name: "pauseArt" }))
    expect(jest.getTimerCount()).toBe(0)
    fireEvent.click(screen.getByRole("button", { name: "playArt" }))
    reveal()
    const hidden = jest.spyOn(document, "hidden", "get").mockReturnValue(true)
    fireEvent(document, new Event("visibilitychange"))
    expect(jest.getTimerCount()).toBe(0)
    hidden.mockReturnValue(false)
    fireEvent(document, new Event("visibilitychange"))
    expect(jest.getTimerCount()).toBe(1)
    unmount()
    expect(jest.getTimerCount()).toBe(0)
    expect(observer.disconnect).toHaveBeenCalledTimes(4)
  } finally {
    Object.assign(window, original)
    jest.restoreAllMocks()
    jest.useRealTimers()
  }
})
