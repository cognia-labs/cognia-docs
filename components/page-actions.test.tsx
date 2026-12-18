/** @jest-environment jsdom */

import { render, screen, fireEvent } from "@testing-library/react"
import { CopyHeadingLink, PageActions } from "./page-actions"

jest.mock("next-intl", () => ({
  useTranslations: () => (key: string) =>
    (
      ({
        idle: "Copy Markdown",
        copied: "Copied",
        failed: "Copy failed",
        view: "View Markdown",
        copyLink: "Copy heading link",
      }) as Record<string, string>
    )[key] ?? key,
}))

describe("PageActions", () => {
  it("copies the localized heading URL and reports clipboard failures", async () => {
    const writeText = jest.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error())
    const previous = Object.getOwnPropertyDescriptor(navigator, "clipboard")
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })
    try {
      render(<CopyHeadingLink id="快速开始" />)
      const copy = screen.getByRole("button", { name: "Copy heading link" })
      fireEvent.click(copy)
      expect(await screen.findByText("Copied")).toBeVisible()
      expect(writeText).toHaveBeenCalledWith(new URL("#快速开始", location.href).href)
      fireEvent.click(copy)
      expect(await screen.findByText("Copy failed")).toBeVisible()
    } finally {
      if (previous) Object.defineProperty(navigator, "clipboard", previous)
      else Reflect.deleteProperty(navigator, "clipboard")
    }
  })

  it("renders next-intl copy and the Markdown twin link", () => {
    render(<PageActions markdownHref="/md/en/getting-started.md" />)

    expect(screen.getByRole("button", { name: "Copy Markdown" })).toBeInTheDocument()
    expect(screen.getByRole("button").querySelector("svg")).toHaveAttribute("aria-hidden", "true")
    expect(screen.getByRole("link", { name: "View Markdown" })).toHaveAttribute(
      "href",
      "/md/en/getting-started.md"
    )
  })
})
