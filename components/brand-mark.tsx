/** Share the primary portrait with the home screen icon and adjacent wordmark. */
export function BrandMark({ className, size = 30 }: { className?: string; size?: number }) {
  return (
    // The artwork is part of the static export in both languages.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/apple-icon.png"
      alt=""
      aria-hidden
      width={size}
      height={size}
      className={className ?? "shrink-0 rounded-[23%]"}
    />
  )
}
