import { render } from "@testing-library/react"
import { TopicArt } from "./topic-art"

it.each([
  ["adr", "adr"],
  ["core", "core"],
  ["unlisted", "overview"],
  [undefined, "overview"],
])("picks an available illustration for %s", (area, expected) => {
  const { container, rerender } = render(<TopicArt area={area} />)
  const image = container.querySelector("img")
  expect(image).toHaveAttribute("src", `/art/topics/${expected}.webp`)
  expect(image).toHaveAttribute("loading", "lazy")
  expect(image).toHaveAttribute("alt", "")
  rerender(<TopicArt area={area} cover />)
  expect(image).toHaveAttribute("loading", "eager")
})
