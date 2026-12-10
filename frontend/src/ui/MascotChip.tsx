/** Flat SVG portrait of a mascot for lists: helmet in the department colour, visor eyes in the persona's. */
export function MascotChip({ color, eye, size = 36 }: { color: string; eye: string; size?: number }) {
  return (
    <svg viewBox="0 0 52 52" width={size} height={size} aria-hidden="true" className="chip-svg">
      <circle cx="26" cy="27" r="22" fill={color} />
      <rect x="11" y="17" width="30" height="20" rx="9" fill="#0c0e13" />
      <circle cx="20" cy="27" r="3.6" fill={eye} />
      <circle cx="32" cy="27" r="3.6" fill={eye} />
      <path d="M23 32q3 2.4 6 0" stroke={eye} strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </svg>
  )
}
