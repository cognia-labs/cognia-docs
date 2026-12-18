"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"

// Relative rather than `@/`: the repo's Jest runner maps that alias to the
// app root, not to `docs/`.
import { copyMarkdown, type CopyResult } from "../lib/copy-markdown"

type Props = {
  /** Href of this page's Markdown twin, from `lib/llms-format.markdownHref`. */
  markdownHref: string
}

const BUTTON_CLASS =
  "inline-flex items-center gap-1.5 rounded-md border border-fd-border bg-fd-card px-2.5 py-1 text-xs text-fd-muted-foreground transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground"

function useCopyFeedback() {
  const [state, setState] = useState<CopyResult | "idle">("idle")
  useEffect(() => {
    if (state === "idle") return
    const timer = setTimeout(() => setState("idle"), 2000)
    return () => clearTimeout(timer)
  }, [state])
  return [state, setState] as const
}

/** Keep the live feedback and button label outside the title's accessible name. */
export function CopyHeadingLink({ id }: { id: string }) {
  const [state, setState] = useCopyFeedback()
  const t = useTranslations("docsSite.pageActions")
  async function copy() {
    const url = new URL(window.location.href)
    url.hash = id
    try {
      await navigator.clipboard.writeText(url.href)
      setState("copied")
    } catch {
      setState("failed")
    }
  }
  return (
    <button
      type="button"
      aria-label={t("copyLink")}
      title={t("copyLink")}
      className="relative flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-fd-muted-foreground hover:bg-fd-accent hover:text-fd-primary"
      onClick={copy}
    >
      <svg
        aria-hidden
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      >
        <path d="m9 15 6-6M10 6l2-2a5.65 5.65 0 0 1 8 8l-2 2M6 10l-2 2a5.65 5.65 0 0 0 8 8l2-2" />
      </svg>
      <span
        role="status"
        className="absolute bottom-full right-0 whitespace-nowrap rounded bg-fd-foreground px-2 py-1 text-xs text-fd-background empty:hidden"
      >
        {state === "idle" ? null : t(state)}
      </span>
    </button>
  )
}

/**
 * "Copy Markdown" / "View Markdown" for the current page.
 *
 * Both point at the static `.md` twin emitted by `app/md/[lang]/[[...slug]]`,
 * which is the same text `/llms.txt` indexes — so what a reader pastes into a
 * model is exactly what the site publishes for machines.
 *
 */
export function PageActions({ markdownHref }: Props) {
  const [state, setState] = useCopyFeedback()
  const t = useTranslations("docsSite.pageActions")

  async function onCopy() {
    const result = await copyMarkdown(markdownHref, {
      fetch: (input) => fetch(input),
      writeText: (value) => navigator.clipboard.writeText(value),
    })
    setState(result)
  }

  return (
    <div className="not-prose guide-actions flex flex-wrap items-center gap-2">
      <button type="button" onClick={onCopy} className={BUTTON_CLASS}>
        <svg
          aria-hidden
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
        >
          <rect x="5" y="5" width="9" height="9" rx="1.5" />
          <path d="M3 11H2.5A1.5 1.5 0 0 1 1 9.5v-7A1.5 1.5 0 0 1 2.5 1h7A1.5 1.5 0 0 1 11 2.5V3" />
        </svg>
        {state === "idle" ? t("idle") : state === "copied" ? t("copied") : t("failed")}
      </button>

      <a href={markdownHref} target="_blank" rel="noreferrer" className={BUTTON_CLASS}>
        <svg
          aria-hidden
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
        >
          <path d="M6 3H2v11h11v-4M7 9l7-7M8 2h6v6" />
        </svg>
        {t("view")}
      </a>
    </div>
  )
}
