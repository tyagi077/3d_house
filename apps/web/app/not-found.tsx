import Link from "next/link";
import { SiteShell } from "@/components/site/SiteShell";

export default function NotFound() {
  return (
    <SiteShell>
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="font-display text-7xl font-extrabold text-brand">404</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-ink">This street doesn&apos;t exist</h1>
        <p className="mt-2 text-ink/65">
          The page or house you&apos;re looking for isn&apos;t here. It may not be published yet, or the link may be
          mistyped.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/search" className="btn-primary">Find a house</Link>
          <Link href="/" className="btn-secondary">Home</Link>
        </div>
      </div>
    </SiteShell>
  );
}
