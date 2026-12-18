import { notFound } from "next/navigation"
import { isValidElement, type ReactNode } from "react"
import type { Metadata } from "next"
import { DocsPage, DocsBody, DocsTitle, DocsDescription } from "fumadocs-ui/page"
import defaultMdxComponents from "fumadocs-ui/mdx"
import { source } from "@/lib/source"
import { pageOrigin } from "@/lib/page-origin"
import { getMDXComponents } from "@/components/mdx-components"
import { PageFooter } from "@/components/page-footer"
import { CopyHeadingLink, PageActions } from "@/components/page-actions"
import { TopicArt } from "@/components/topic-art"
import { markdownHref } from "@/lib/llms-format"
import { docsSourcePath, getDocsLastModified } from "@/lib/last-modified"
import { metadataAlternates } from "@/lib/alternates"
import { SITE_NAME, absoluteUrl } from "@/lib/site"

type Props = {
  params: Promise<{ lang: string; slug?: string[] }>
}

// MDX represents TOC labels as fragments, including inline markup such as code.
function headingText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(headingText).join("")
  if (isValidElement<{ children?: ReactNode }>(node)) return headingText(node.props.children)
  return ""
}

export default async function Page({ params }: Props) {
  const { lang, slug } = await params
  const page = source.getPage(slug, lang)
  if (!page) notFound()

  const MDX = page.data.body
  const footerSlug = [lang, ...(slug ?? [])]
  const sourcePath = docsSourcePath(page.path)
  const lastModified = getDocsLastModified(page.path)
  // Keep the original heading ID and permalink when the source starts with
  // the same title as its front matter. The published Markdown stays intact.
  const first = page.data.toc[0]
  const titleId =
    first?.depth === 1 && headingText(first.title) === page.data.title
      ? first.url.slice(1)
      : undefined
  const components = getMDXComponents()
  const Heading = defaultMdxComponents.h1

  return (
    <DocsPage toc={titleId ? page.data.toc.slice(1) : page.data.toc} full={page.data.full}>
      <header className="guide-cover">
        <div>
          {titleId ? (
            <div className="flex items-center gap-1">
              <DocsTitle id={titleId} className="min-w-0 scroll-m-28">
                <a href={first.url}>{first.title}</a>
              </DocsTitle>
              <CopyHeadingLink id={titleId} />
            </div>
          ) : (
            <DocsTitle>{page.data.title}</DocsTitle>
          )}
          <DocsDescription>{page.data.description}</DocsDescription>
          <PageActions markdownHref={markdownHref(lang, page.slugs)} />
        </div>
        <TopicArt area={slug?.[0]} cover />
      </header>
      <DocsBody>
        <MDX
          components={
            titleId
              ? {
                  ...components,
                  h1: (props) => (props.id === titleId ? null : <Heading {...props} />),
                }
              : components
          }
        />
        <PageFooter
          origin={pageOrigin(page.path)}
          slug={footerSlug}
          sourcePath={sourcePath}
          lastModified={lastModified}
        />
      </DocsBody>
    </DocsPage>
  )
}

export async function generateStaticParams() {
  return source.generateParams()
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params
  const page = source.getPage(slug, lang)
  if (!page) notFound()

  const { title, description } = page.data
  const canonical = absoluteUrl(page.url)

  return {
    title,
    description,
    alternates: metadataAlternates(canonical, slug),
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      locale: lang,
      title,
      description,
      url: canonical,
    },
    twitter: { card: "summary_large_image", title, description },
  }
}
