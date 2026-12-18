/** @jest-environment jsdom */

import { render } from "@testing-library/react"
import { BrandMark } from "./brand-mark"

describe("BrandMark", () => {
  it("is decorative, so the word beside it is announced once", () => {
    const { container } = render(<BrandMark />)
    expect(container.querySelector("img")).toHaveAttribute("aria-hidden", "true")
    expect(container.querySelector("img")).toHaveAttribute("alt", "")
  })

  it("uses the app's shortcut portrait in a reserved square", () => {
    const { container } = render(<BrandMark size={18} />)
    const portrait = container.querySelector("img")
    expect(portrait).toHaveAttribute("width", "18")
    expect(portrait).toHaveAttribute("height", "18")
    expect(portrait).toHaveAttribute("src", "/apple-icon.png")
  })
})
