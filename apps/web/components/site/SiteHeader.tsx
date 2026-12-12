import Link from "next/link";
import { Logo } from "./Logo";

const NAV = [
  { href: "/explore", label: "Explore" },
  { href: "/search", label: "Find a house" },
  { href: "/add-your-house", label: "Add your house" },
  { href: "/about", label: "About" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b-2 border-[#f0e6d4] bg-cream/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
        <Link href="/" className="flex items-center gap-2" aria-label="Dreamer City home">
          <Logo />
        </Link>
        <nav className="ml-auto hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="rounded-full px-3.5 py-2 text-[15px] font-extrabold text-ink/80 transition hover:bg-white hover:text-ink"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <Link href="/explore" className="btn-primary ml-auto !px-4 !py-2 text-sm md:ml-2">
          Enter the city
        </Link>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-3 pb-2 md:hidden" aria-label="Main (mobile)">
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className="shrink-0 rounded-full bg-white px-3 py-1.5 text-sm font-extrabold text-ink/80 ring-1 ring-[#eadfca]"
          >
            {n.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
