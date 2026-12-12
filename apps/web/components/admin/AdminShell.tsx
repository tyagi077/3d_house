"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import type { AdminMe } from "@dreamer/shared";
import { api, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { cx } from "@/lib/format";
import { Logo } from "@/components/site/Logo";

const AdminContext = createContext<AdminMe | null>(null);
export const useAdmin = () => useContext(AdminContext);

const NAV = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/submissions", label: "Submissions" },
  { href: "/admin/houses", label: "Houses" },
  { href: "/admin/city", label: "City & plots" },
  { href: "/admin/assets", label: "Models" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const me = useApi<{ admin: AdminMe }>("/api/admin/auth/me");
  const [menu, setMenu] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  useEffect(() => {
    if (me.status === 401) router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
  }, [me.status, pathname, router]);
  useEffect(() => setMenu(false), [pathname]);

  const logout = async () => {
    try {
      await api("/api/admin/auth/logout", { method: "POST" });
      router.replace("/admin/login");
    } catch (e) {
      setLogoutError(errorMessage(e));
    }
  };

  if (!me.data) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f6f3ee]">
        {me.error && me.status !== 401 ? (
          <div className="text-center">
            <p role="alert" className="font-bold text-[#d92d20]">{me.error}</p>
            <button type="button" className="btn-secondary mt-3" onClick={me.reload}>Retry</button>
          </div>
        ) : (
          <p className="font-extrabold text-ink/50">Checking your session…</p>
        )}
      </div>
    );
  }

  return (
    <AdminContext.Provider value={me.data.admin}>
      <div className="min-h-screen bg-[#f6f3ee] md:grid md:grid-cols-[230px_1fr]">
        <aside className={cx("border-r-2 border-[#ece3d3] bg-white md:sticky md:top-0 md:block md:h-screen", menu ? "block" : "hidden")}>
          <div className="flex h-16 items-center px-5">
            <Logo />
          </div>
          <nav className="space-y-1 px-3" aria-label="Admin">
            {NAV.map((n) => {
              const active = n.exact ? pathname === n.href : pathname.startsWith(n.href);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  className={cx(
                    "block rounded-xl px-3 py-2 text-[15px] font-extrabold",
                    active ? "bg-brand text-white" : "text-ink/75 hover:bg-cream",
                  )}
                >
                  {n.label}
                </Link>
              );
            })}
            <Link href="/" target="_blank" className="block rounded-xl px-3 py-2 text-[15px] font-extrabold text-ink/50 hover:bg-cream">
              View site ↗
            </Link>
          </nav>
          <div className="mt-8 border-t border-[#ece3d3] px-5 py-4 text-sm">
            <p className="font-extrabold text-ink">{me.data.admin.name}</p>
            <p className="truncate text-ink/50">{me.data.admin.email}</p>
            <button type="button" onClick={logout} className="mt-2 font-extrabold text-brand">Sign out</button>
            {logoutError && <p className="field-error">{logoutError}</p>}
          </div>
        </aside>
        <div className="min-w-0">
          <div className="flex h-14 items-center gap-3 border-b-2 border-[#ece3d3] bg-white px-4 md:hidden">
            <button type="button" className="btn-secondary !px-3 !py-1.5 text-sm" onClick={() => setMenu((m) => !m)} aria-expanded={menu}>
              Menu
            </button>
            <span className="font-display text-lg font-extrabold">Admin</span>
          </div>
          <main className="mx-auto max-w-6xl p-4 md:p-8">{children}</main>
        </div>
      </div>
    </AdminContext.Provider>
  );
}
