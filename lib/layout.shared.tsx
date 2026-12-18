import { defineI18nUI } from "fumadocs-ui/i18n"
import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared"
import { i18n } from "@/lib/i18n"
// Relative rather than `@/`: this module has tests, and the repo's Jest runner
// maps that alias to the app root rather than to `docs/`.
import { BrandMark } from "../components/brand-mark"
import { REPO_URL, SITE_NAME } from "./site"
import en from "../messages/en.json"
import zh from "../messages/zh-CN.json"

export const i18nUI = defineI18nUI(i18n, {
  zh: zh.fumadocs,
  en: en.fumadocs,
})

// The shared base, not `DocsLayoutProps`: both the docs layout and the landing
// page's `HomeLayout` take these, and their slot types differ.
export function baseOptions(lang: string): BaseLayoutProps {
  return {
    nav: {
      title: (
        <span className="inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight">
          <BrandMark />
          {SITE_NAME}
        </span>
      ),
      // hideLocale is "never" (D8 static export) — every locale is prefixed.
      // The landing page is the home, as on the website.
      url: `/${lang}`,
    },
    githubUrl: REPO_URL,
  }
}
