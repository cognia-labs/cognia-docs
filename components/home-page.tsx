"use client"

import Link, { useLinkStatus } from "next/link"
import { useCallback, useState } from "react"
import { ArchiveLight } from "./archive-light"
import { BrandMark } from "./brand-mark"
import { TopicArt } from "./topic-art"
import { useTranslations } from "next-intl"
import { useSearchContext } from "fumadocs-ui/contexts/search"

// Relative rather than `@/`: the repo's Jest runner maps that alias to the app
// root, not to `docs/`, and this component has tests.
import type { HomeGroup } from "../lib/home-sections"

type Props = {
  lang: string
  groups: HomeGroup[]
  /** The "Getting started" page; the primary call to action. */
  gettingStartedHref: string
  /** The docs overview (`/{lang}/docs`). */
  overviewHref: string
  repoUrl: string
  /** Null when the build has no marketing origin configured; the link is then omitted. */
  websiteUrl: string | null
}

/** No extra loading screen for prefetched links or for direct article visits. */
function LinkScan() {
  const { pending } = useLinkStatus()
  return pending ? <span aria-hidden className="link-scan" /> : null
}

function Archive({ label }: { label: string }) {
  const [state, setState] = useState<"pending" | "ready" | "failed">("pending")
  // A cached image can finish before React attaches the load handlers.
  const checkCached = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete) setState(image.naturalWidth ? "ready" : "failed")
  }, [])
  return (
    <div className="archive" data-state={state}>
      <div className="archive-dial" role={state === "pending" ? "status" : undefined}>
        <BrandMark size={100} className="rounded-full" />
        <span aria-hidden className="archive-scan" />
        {state === "pending" ? <span className="sr-only">{label}</span> : null}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={checkCached}
        src="/art/archive.webp"
        srcSet="/art/archive-small.webp 880w, /art/archive.webp 1672w"
        sizes="(max-width: 767px) 115vw, min(66vw, 1010px)"
        alt=""
        fetchPriority="high"
        width={1672}
        height={941}
        onLoad={() => setState("ready")}
        onError={() => setState("failed")}
        className={`archive-scene is-${state}`}
      />
      {state === "ready" && <ArchiveLight />}
    </div>
  )
}

function Arrow({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      focusable="false"
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      className={className}
    >
      <path
        d="M3 8h10M9 4l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/**
 * The docs landing page (`/{lang}`).
 *
 * The area index comes from the page tree (`lib/home-sections.ts`), so it is
 * always the sidebar's own structure, localized by the same `meta.json` titles.
 */
export function HomePage({
  lang,
  groups,
  gettingStartedHref,
  overviewHref,
  repoUrl,
  websiteUrl,
}: Props) {
  const t = useTranslations("docsSite.home")
  const search = useSearchContext()

  return (
    <div className="docs-home">
      <section className="docs-hero">
        <div className="docs-width hero-layout">
          <div className="hero-text">
            <h1>{t("title")}</h1>
            <p>{t("subtitle")}</p>
            {search.enabled ? (
              <button
                type="button"
                onClick={() => search.setOpenSearch(true)}
                className="archive-search"
              >
                <svg
                  aria-hidden
                  width="19"
                  height="19"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.3"
                >
                  <circle cx="7" cy="7" r="4.5" />
                  <path d="m10.5 10.5 3 3" />
                </svg>
                {t("searchHint")}
                <kbd className="ml-auto hidden sm:inline">⌘ K</kbd>
              </button>
            ) : null}
            <div className="docs-actions">
              <Link href={gettingStartedHref} className="docs-start">
                {t("primaryCta")} <Arrow />
                <LinkScan />
              </Link>
              <Link href={overviewHref} className="docs-overview">
                {t("secondaryCta")} <LinkScan />
              </Link>
              <a href={repoUrl}>
                {t("github")} <Arrow className="-rotate-45" />
              </a>
              {websiteUrl ? (
                <a href={lang === "zh" ? `${websiteUrl}/zh` : websiteUrl}>
                  {t("website")} <Arrow className="-rotate-45" />
                </a>
              ) : null}
            </div>
          </div>
          <Archive label={t("loading")} />
        </div>
      </section>

      <section className="docs-width directory">
        <h2>{t("browseTitle")}</h2>
        <ul className="topic-grid">
          {groups.flatMap((group) =>
            group.sections.map((section) => (
              <li key={section.href}>
                <Link href={section.href} className="topic-link">
                  <TopicArt area={section.href.split("/")[3]} />
                  <span className="topic-heading">{section.title}</span>
                  <span className="topic-meta">
                    {group.label && group.label.toLowerCase() !== section.title.toLowerCase() ? (
                      <span>{group.label}</span>
                    ) : null}
                    {t("pageCount", { count: section.pageCount })}
                  </span>
                  <span className="topic-preview">
                    {section.preview.map((name) => (
                      <span key={name} className="truncate">
                        {name}
                      </span>
                    ))}
                  </span>
                  <span className="topic-open">
                    {t("openArea")}
                    <Arrow />
                  </span>
                  <LinkScan />
                </Link>
              </li>
            ))
          )}
        </ul>

        <div className="agent-library">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/art/atlas.webp" alt="" width={640} height={360} loading="lazy" />
          <div>
            <h2>{t("llmsTitle")}</h2>
            <p>{t("llmsBody")}</p>
            <div className="flex flex-wrap gap-3">
              <a href="/llms.txt">
                {t("llmsIndex")} <Arrow />
              </a>
              <a href={`/${lang}/llms-full.txt`}>
                {t("llmsFull")} <Arrow />
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
