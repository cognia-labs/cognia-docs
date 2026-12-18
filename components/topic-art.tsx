const topics = new Set([
  "core",
  "chat",
  "data",
  "subsystems",
  "ui",
  "companion",
  "dev",
  "plugin-dev",
  "adr",
  "connectors",
  "plugins",
  "audits",
  "getting-started",
  "overview",
])

/** Section names come from the stable URL, regardless of the sidebar language. */
export function TopicArt({ area, cover = false }: { area?: string; cover?: boolean }) {
  const topic = area && topics.has(area) ? area : "overview"
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="topic-art"
      src={`/art/topics/${topic}.webp`}
      width={96}
      height={96}
      alt=""
      loading={cover ? "eager" : "lazy"}
      decoding="async"
    />
  )
}
