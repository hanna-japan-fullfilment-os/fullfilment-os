import Link from "next/link";
import { register } from "../auth-actions";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <span className="stamp text-indigo text-sm font-medium">HJ-OS</span>
          <h1 className="mt-4 font-[family-name:var(--font-display)] text-2xl font-semibold text-ink">
            Create your account
          </h1>
          <p className="mt-1 text-sm text-slate-muted">
            Get your Japan warehouse address in minutes
          </p>
        </div>

        <form action={register} className="space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
          {params.error && (
            <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">
              {params.error}
            </p>
          )}

          <div>
            <label htmlFor="full_name" className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Full name
            </label>
            <input
              id="full_name"
              name="full_name"
              type="text"
              required
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              placeholder="Maria Silva"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label htmlFor="country" className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Destination country
            </label>
            <input
              id="country"
              name="country"
              type="text"
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              placeholder="Brazil"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              placeholder="At least 8 characters"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
          >
            Create account
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-muted">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-indigo hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
