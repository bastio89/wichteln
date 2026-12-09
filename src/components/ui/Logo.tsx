import Link from "next/link";

export function GiftIcon({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect x="6" y="24" width="52" height="34" rx="6" fill="#e63946" />
      <rect x="2" y="16" width="60" height="12" rx="5" fill="#ff5a67" />
      <rect x="28" y="16" width="8" height="42" fill="#f4b942" />
      <path d="M32 16c-6-10-18-12-18-4 0 6 12 5 18 4Z" fill="#f4b942" />
      <path d="M32 16c6-10 18-12 18-4 0 6-12 5-18 4Z" fill="#f4b942" />
      <circle cx="32" cy="16" r="4" fill="#c98a12" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="group flex items-center gap-2" aria-label="Wichtelwerk – Startseite">
      <span className="transition-transform group-hover:-rotate-6">
        <GiftIcon size={34} />
      </span>
      <span className="font-display text-2xl font-bold tracking-tight text-on-dark">
        Wichtel<span className="text-accent">werk</span>
      </span>
    </Link>
  );
}
