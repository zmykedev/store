export function Mark({ size = 24 }: { size?: number }) {
  return (
    <svg
      className="mark"
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinejoin="round"
    >
      <path d="M12 12v9.5M3.5 7.5 12 12l8.5-4.5M12 12 9 15.5l-7.5-4 2-4L12 3l8.5 4.5 2 4-7.5 4zM4.5 13.5V17l7.5 4.5 7.5-4.5v-3.5" />
    </svg>
  )
}
export function Logo({ href = "/" }: { href?: string }) {
  return (
    <a className="brand" href={href} aria-label="Premium Store Max, inicio">
      <span className="ico">
        <Mark />
      </span>
      premiummax
    </a>
  )
}
