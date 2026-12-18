import { fireEvent, render, screen } from "@testing-library/react"
import { BackToTop } from "./back-to-top"
jest.mock("next-intl", () => ({ useTranslations: () => () => "返回顶部" }))

it.each([true, false])("returns to the top with reduced motion set to %s", (reduced) => {
  const scroll = jest.spyOn(window, "scrollTo").mockImplementation(() => {})
  const media = jest
    .spyOn(window, "matchMedia")
    .mockReturnValue({ matches: reduced } as MediaQueryList)
  const original = window.scrollY
  try {
    window.scrollY = 0
    render(<BackToTop />)
    expect(screen.queryByRole("button")).toBeNull()
    window.scrollY = 600
    fireEvent.scroll(window)
    fireEvent.click(screen.getByRole("button", { name: "返回顶部" }))
    expect(scroll).toHaveBeenCalledWith({ top: 0, behavior: reduced ? "instant" : "smooth" })
  } finally {
    window.scrollY = original
    scroll.mockRestore()
    media.mockRestore()
  }
})
