import { fireEvent, render } from "@testing-library/react"
import { ReadingProgress } from "./reading-progress"

it("tracks the visible fraction, bounds overscroll, and clears pending work", () => {
  jest.useFakeTimers()
  const root = document.documentElement
  const height = jest.spyOn(root, "scrollHeight", "get").mockReturnValue(window.innerHeight + 100)
  const original = window.scrollY
  try {
    window.scrollY = 50
    const { container, unmount } = render(<ReadingProgress />)
    const bar = container.firstElementChild
    expect(bar).toHaveStyle({ transform: "scaleX(0.5)" })
    window.scrollY = 115
    fireEvent.scroll(window)
    fireEvent.scroll(window)
    jest.advanceTimersByTime(20)
    expect(bar).toHaveStyle({ transform: "scaleX(1)" })
    height.mockReturnValue(300)
    fireEvent.resize(window)
    jest.advanceTimersByTime(20)
    expect(bar).toHaveStyle({ transform: "scaleX(0)" })
    fireEvent.scroll(window)
    unmount()
    expect(jest.getTimerCount()).toBe(0)
  } finally {
    height.mockRestore()
    window.scrollY = original
    jest.useRealTimers()
  }
})
