import { expect, test } from "@playwright/test"
import zh from "../messages/zh-CN.json" with { type: "json" }
import en from "../messages/en.json" with { type: "json" }

for (const [lang, strings] of [
  ["zh", zh],
  ["en", en],
] as const) {
  test(`${lang} home and guide share icons, localized search and deep links`, async ({ page }) => {
    await page.goto("/" + lang)
    await expect(page.locator("#nd-nav img")).toHaveAttribute("src", "/apple-icon.png")
    await expect(page.locator("link[rel=icon]")).toHaveAttribute("href", /^\/favicon\.ico/)
    await expect(page.locator(".archive-scene")).toHaveCSS("animation-name", "none")
    await expect(page.locator(".archive-dial")).toBeHidden()
    await expect(page.locator(".archive canvas")).toBeHidden()
    await expect(page.locator(".archive button")).toBeHidden()
    await expect(page.locator(".archive")).toHaveAttribute("data-state", "ready")
    await expect(page.locator(".topic-link").first()).toBeVisible()
    await page.getByRole("button", { name: new RegExp(strings.docsSite.home.searchHint) }).click()
    await expect(page.getByRole("combobox")).toHaveAttribute(
      "placeholder",
      strings.fumadocs["Search(search dialog)"]
    )
    await page.keyboard.press("Escape")
    await page.getByRole("link", { name: strings.docsSite.home.primaryCta }).click()
    await expect(page).toHaveURL("/" + lang + "/docs/getting-started")
    const title = page.locator("#nd-page h1")
    await expect(title).toHaveCount(1)
    await expect(title).toHaveText(lang === "zh" ? "快速开始" : "Getting Started")
    await expect(title).toHaveAttribute("id", lang === "zh" ? "快速开始" : "getting-started")
    await expect(
      page.getByRole("button", { name: strings.docsSite.pageActions.copyLink, exact: true }).first()
    ).toBeVisible()
    await expect(page.locator(".guide-cover .topic-art")).toHaveAttribute(
      "src",
      "/art/topics/getting-started.webp"
    )
    await expect(page.getByRole("link", { name: strings.docsSite.footer.edit })).toBeAttached()
    await page.evaluate(() =>
      window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" })
    )
    const back = page.getByRole("button", { name: strings.docsSite.backToTop })
    await expect(back).toBeVisible()
    await expect
      .poll(() =>
        page
          .locator(".reading-progress")
          .evaluate((el) => el.getBoundingClientRect().width / innerWidth)
      )
      .toBeGreaterThan(0.95)
    await back.click()
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
    await page.goto("/" + lang + "/docs/subsystems/mcp/builtin-tools")
    await expect(title).toHaveCount(1)
    await expect(title.locator("code")).toHaveText("cognia-tools")
  })
}

test("the projection pauses, resumes and respects a live change to reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.goto("/zh")
  const art = page.locator(".archive canvas")
  const frame = () => art.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())
  await expect(art).toHaveAttribute("data-running", "true")
  await page.getByRole("button", { name: "暂停插画动效" }).click()
  await expect(art).toHaveAttribute("data-running", "false")
  const still = await frame()
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
  )
  expect((await frame()) === still).toBe(true)
  await page.getByRole("button", { name: "播放插画动效" }).click()
  await expect.poll(async () => (await frame()) !== still).toBe(true)
  await page.evaluate(() =>
    window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" })
  )
  await expect(art).toHaveAttribute("data-running", "false")
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }))
  await expect(art).toHaveAttribute("data-running", "true")
  await page.emulateMedia({ reducedMotion: "reduce" })
  await expect(art).toBeHidden()
  await expect(art).toHaveAttribute("data-running", "false")
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await expect(art).toHaveAttribute("data-running", "true")
})

test("the search button stays live while the hero loads and a failed image keeps its portrait", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "dark" })
  const gate = Promise.withResolvers<void>()
  await page.route(/\/art\/archive(-small)?\.webp$/, async (route) => {
    await gate.promise
    await route.abort()
  })
  try {
    await page.goto("/zh", { waitUntil: "domcontentloaded" })
    await expect(page.locator(".archive")).toHaveAttribute("data-state", "pending")
    await page.locator(".archive-search").click()
    await expect(page.getByRole("combobox")).toBeVisible()
  } finally {
    gate.resolve()
  }
  await page.keyboard.press("Escape")
  await expect(page.locator(".archive")).toHaveAttribute("data-state", "failed")
  await expect(page.locator(".archive-dial")).toBeVisible()
  await expect(page.locator(".archive-dial")).toHaveCSS("animation-name", "none")
})
