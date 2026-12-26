/** The site's mark, a glue bottle with a basketball on its label. The same drawing as app/icon.svg. */
export function Mark({ size, className }: { size: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="12" fill="#14201b" />
      <path
        fill="#e8584f"
        d="M29.6 4.5h4.8a1.5 1.5 0 0 1 1.45 1.1L38.5 16H41a2 2 0 0 1 2 2v3.5H21V18a2 2 0 0 1 2-2h2.5l2.65-10.4a1.5 1.5 0 0 1 1.45-1.1Z"
      />
      <path
        fill="#eef1ea"
        d="M23 24h18c8 0 13.5 5.5 13.5 13.5V54a5.5 5.5 0 0 1-5.5 5.5H15A5.5 5.5 0 0 1 9.5 54V37.5C9.5 29.5 15 24 23 24Z"
      />
      <g transform="translate(32 42.5) rotate(-18)">
        <circle r="13.5" fill="#e8584f" />
        <path
          d="M-13.5 0H13.5M0 -13.5V13.5M-9.72 -9.31Q-1.62 0 -9.72 9.31M9.72 -9.31Q1.62 0 9.72 9.31"
          fill="none"
          stroke="#eef1ea"
          strokeWidth="2.7"
        />
      </g>
    </svg>
  );
}
