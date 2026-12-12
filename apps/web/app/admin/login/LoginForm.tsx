"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { adminLoginSchema } from "@dreamer/shared";
import type { z } from "zod";
import { api, errorMessage } from "@/lib/api";

type In = z.input<typeof adminLoginSchema>;

/** Only same-site admin paths are allowed as a post-login destination. */
function safeNext(raw: string | null) {
  return raw && /^\/admin(\/|$|\?)/.test(raw) && !raw.startsWith("//") ? raw : "/admin";
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<In>({ resolver: zodResolver(adminLoginSchema) });

  const onSubmit = async (values: In) => {
    setError(null);
    try {
      await api("/api/admin/auth/login", { method: "POST", body: values });
      router.replace(safeNext(params.get("next")));
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 !p-6" noValidate>
      <h1 className="font-display text-2xl font-extrabold text-ink">Admin sign in</h1>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="username" className="input" {...register("email")} />
        {errors.email && <p className="field-error">{errors.email.message}</p>}
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete="current-password" className="input" {...register("password")} />
        {errors.password && <p className="field-error">{errors.password.message}</p>}
      </div>
      {error && <p role="alert" className="field-error">{error}</p>}
      <button className="btn-primary w-full" disabled={isSubmitting}>
        {isSubmitting ? "Signing in…" : "Sign in"}
      </button>
      <p className="text-center text-xs text-ink/50">
        Accounts are created on the server with <code>pnpm admin:create</code>.
      </p>
    </form>
  );
}
