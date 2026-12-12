import Link from "next/link";
import { INSTAGRAM_URL, YOUTUBE_URL } from "@/lib/config";
import { Logo } from "./Logo";

export function SiteFooter() {
  return (
    <footer className="mt-20">
      <div className="road-divider" aria-hidden />
      <div className="bg-ink text-white/85">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <div className="[&_span.text-ink]:text-white">
              <Logo />
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/70">
              A 3D city where every house is modeled by hand from photos sent in by the people who live there.
              Locations in the city are fictional — real addresses are never shown.
            </p>
          </div>
          <div>
            <h2 className="font-display text-lg font-extrabold text-white">City</h2>
            <ul className="mt-2 space-y-1.5 text-sm font-semibold">
              <li><Link className="hover:text-white" href="/explore">Explore in 3D</Link></li>
              <li><Link className="hover:text-white" href="/search">Find a house</Link></li>
              <li><Link className="hover:text-white" href="/add-your-house">Add your house</Link></li>
              <li><Link className="hover:text-white" href="/about">About &amp; privacy</Link></li>
              <li><Link className="hover:text-white" href="/about#removal">Remove a house</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="font-display text-lg font-extrabold text-white">Follow along</h2>
            <ul className="mt-2 space-y-1.5 text-sm font-semibold">
              {YOUTUBE_URL ? (
                <li><a className="hover:text-white" href={YOUTUBE_URL} target="_blank" rel="noopener noreferrer">YouTube</a></li>
              ) : null}
              {INSTAGRAM_URL ? (
                <li><a className="hover:text-white" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">Instagram</a></li>
              ) : null}
              {!YOUTUBE_URL && !INSTAGRAM_URL ? <li className="text-white/50">Links coming soon</li> : null}
            </ul>
          </div>
        </div>
        <p className="border-t border-white/10 py-4 text-center text-xs text-white/50">
          © {new Date().getFullYear()} Dreamer City · Houses are added free of charge and never depend on following,
          subscribing, liking or commenting.
        </p>
      </div>
    </footer>
  );
}
