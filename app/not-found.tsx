import Link from "next/link";
import { Logo } from "@/components/ui/logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-16 text-center">
      <Logo />
      <p className="eyebrow mt-8 mb-2">404</p>
      <h1 className="text-2xl font-extrabold tracking-[-0.03em] text-ink">This page does not exist.</h1>
      <p className="mt-2 max-w-sm text-sm leading-6 text-ink-2">
        The link may be old or mistyped. Head back to the home page or open your dashboard.
      </p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <Link href="/" className="btn btn-primary">
          Back to home
        </Link>
        <Link href="/dashboard" className="btn btn-secondary">
          Go to dashboard
        </Link>
      </div>
    </div>
  );
}
