import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

export function PageTitle({ kicker, title, children }: { kicker?: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 pb-6">
      {kicker ? <p className="text-sm font-extrabold uppercase tracking-wider text-brand">{kicker}</p> : null}
      <h1 className="font-display text-4xl font-extrabold leading-tight text-ink md:text-5xl">{title}</h1>
      {children ? <div className="mt-2 max-w-2xl text-lg text-ink/70">{children}</div> : null}
    </div>
  );
}
