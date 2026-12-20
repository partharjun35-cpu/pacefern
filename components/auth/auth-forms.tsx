"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  MailCheck,
  User,
} from "lucide-react";
import { useToast } from "@/components/toast-provider";
import { createClient } from "@/lib/supabase/client";
import { getErrorMessage, sanitizeNextPath } from "@/lib/utils";

function friendlyAuthError(error: unknown): string {
  const message = getErrorMessage(error, "Something went wrong. Please try again.");
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) return "Email or password is incorrect.";
  if (lower.includes("email not confirmed")) return "Please confirm your email first. Check your inbox for the link.";
  if (lower.includes("user already registered")) return "An account with this email already exists. Try signing in instead.";
  if (lower.includes("password should be at least")) return "Password must be at least 8 characters.";
  if (lower.includes("rate limit") || lower.includes("too many")) return "Too many attempts. Please wait a moment and try again.";
  if (lower.includes("failed to fetch") || lower.includes("network")) return "Cannot reach Supabase. Check your internet connection and project URL.";
  return message;
}

function PasswordInput({
  id,
  value,
  onChange,
  placeholder = "At least 8 characters",
  autoComplete = "current-password",
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="input pl-10 pr-11"
        placeholder={placeholder}
        autoComplete={autoComplete}
        required
        minLength={8}
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        className="absolute right-3 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition hover:bg-panel-3 hover:text-ink"
        aria-label={visible ? "Hide password" : "Show password"}
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-3 text-[13px] font-medium leading-5 text-rose-500"
    >
      <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-current text-[10px] font-bold">
        !
      </span>
      <span>{message}</span>
    </div>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const destination = sanitizeNextPath(next);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) throw signInError;
      toast("Welcome back. Your workspace is ready.");
      router.push(destination);
      router.refresh();
    } catch (err) {
      setError(friendlyAuthError(err));
      setLoading(false);
    }
  }

  return (
    <div className="animate-enter">
      <p className="eyebrow mb-2">Welcome back</p>
      <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-ink sm:text-[28px]">Sign in to Studyflow</h2>
      <p className="mt-2 text-sm leading-6 text-ink-2">Pick up where you left off. Your plan is waiting.</p>

      <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
        <FormError message={error} />
        <div>
          <label htmlFor="login-email" className="label">
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="input pl-10"
              placeholder="you@gmail.com"
              autoComplete="email"
              required
            />
          </div>
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="login-password" className="label mb-0">
              Password
            </label>
            <Link href="/forgot-password" className="text-xs font-semibold text-accent transition hover:opacity-80">
              Forgot password?
            </Link>
          </div>
          <PasswordInput id="login-password" value={password} onChange={setPassword} placeholder="Your password" />
        </div>

        <button type="submit" disabled={loading} className="btn btn-primary btn-lg mt-2 w-full">
          {loading ? <Loader2 className="spinner h-4 w-4" /> : null}
          {loading ? "Signing in…" : "Sign in"}
          {!loading && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>

      <p className="mt-6 text-center text-[13px] text-ink-2">
        New to Studyflow?{" "}
        <Link
          href={next ? `/signup?next=${encodeURIComponent(destination)}` : "/signup"}
          className="font-bold text-accent transition hover:opacity-80"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}

export function SignupForm({ next }: { next?: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const destination = sanitizeNextPath(next);

  const strength = useMemo(() => {
    let score = 0;
    if (password.length >= 8) score += 1;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
    if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;
    return score;
  }, [password]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!fullName.trim()) {
      setError("Please enter your name.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The two passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim() },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(destination)}`,
        },
      });
      if (signUpError) throw signUpError;

      if (data.session) {
        toast("Account created. Welcome to Studyflow.");
        router.push(destination);
        router.refresh();
        return;
      }

      setSentEmail(email.trim());
      setLoading(false);
    } catch (err) {
      setError(friendlyAuthError(err));
      setLoading(false);
    }
  }

  async function handleResend() {
    if (!sentEmail) return;
    setResending(true);
    try {
      const supabase = createClient();
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: sentEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(destination)}`,
        },
      });
      if (resendError) throw resendError;
      toast("Confirmation email sent again.");
    } catch (err) {
      toast(friendlyAuthError(err), "error");
    } finally {
      setResending(false);
    }
  }

  if (sentEmail) {
    return (
      <div className="animate-enter text-center">
        <div className="mx-auto mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-500">
          <MailCheck className="h-6 w-6" />
        </div>
        <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-ink">Check your inbox</h2>
        <p className="mt-2 text-sm leading-6 text-ink-2">
          We sent a confirmation link to <strong className="font-bold text-ink">{sentEmail}</strong>. Open it to
          activate your account, then sign in.
        </p>
        <div className="mt-6 space-y-2.5">
          <Link href="/login" className="btn btn-primary w-full">
            Go to sign in
          </Link>
          <button type="button" onClick={handleResend} disabled={resending} className="btn btn-secondary w-full">
            {resending && <Loader2 className="spinner h-4 w-4" />}
            {resending ? "Sending…" : "Resend confirmation email"}
          </button>
        </div>
        <p className="mt-5 text-xs leading-5 text-muted">
          No email after a minute? Check the spam folder, or confirm that your Supabase project has email sign-ups
          enabled.
        </p>
      </div>
    );
  }

  return (
    <div className="animate-enter">
      <p className="eyebrow mb-2">Get started</p>
      <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-ink sm:text-[28px]">Create your study space</h2>
      <p className="mt-2 text-sm leading-6 text-ink-2">Free to set up. Your notes and schedule stay private to you.</p>

      <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
        <FormError message={error} />
        <div>
          <label htmlFor="signup-name" className="label">
            Full name
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="signup-name"
              type="text"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              className="input pl-10"
              placeholder="Alex Morgan"
              autoComplete="name"
              required
            />
          </div>
        </div>
        <div>
          <label htmlFor="signup-email" className="label">
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="signup-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="input pl-10"
              placeholder="you@gmail.com"
              autoComplete="email"
              required
            />
          </div>
        </div>
        <div>
          <label htmlFor="signup-password" className="label">
            Password
          </label>
          <PasswordInput
            id="signup-password"
            value={password}
            onChange={setPassword}
            placeholder="At least 8 characters"
            autoComplete="new-password"
          />
          {password.length > 0 && (
            <div className="mt-2 flex items-center gap-2">
              <div className="flex flex-1 gap-1">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      strength > i
                        ? strength === 1
                          ? "bg-rose-400"
                          : strength === 2
                            ? "bg-amber-400"
                            : "bg-emerald-400"
                        : "bg-chart-track"
                    }`}
                  />
                ))}
              </div>
              <span className="text-[10px] font-semibold text-muted">
                {strength === 1 ? "Weak" : strength === 2 ? "Good" : "Strong"}
              </span>
            </div>
          )}
        </div>
        <div>
          <label htmlFor="signup-confirm" className="label">
            Confirm password
          </label>
          <PasswordInput
            id="signup-confirm"
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="Repeat your password"
            autoComplete="new-password"
          />
        </div>

        <button type="submit" disabled={loading} className="btn btn-primary btn-lg mt-2 w-full">
          {loading ? <Loader2 className="spinner h-4 w-4" /> : null}
          {loading ? "Creating account…" : "Create account"}
          {!loading && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>

      <p className="mt-6 text-center text-[13px] text-ink-2">
        Already have an account?{" "}
        <Link
          href={next ? `/login?next=${encodeURIComponent(destination)}` : "/login"}
          className="font-bold text-accent transition hover:opacity-80"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/reset-password")}`,
      });
      if (resetError) throw resetError;
      setSent(true);
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="animate-enter text-center">
        <div className="mx-auto mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-500">
          <MailCheck className="h-6 w-6" />
        </div>
        <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-ink">Check your email</h2>
        <p className="mt-2 text-sm leading-6 text-ink-2">
          If an account exists for <strong className="font-bold text-ink">{email}</strong>, a password reset link is on
          its way.
        </p>
        <Link href="/login" className="btn btn-primary mt-6 w-full">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="animate-enter">
      <p className="eyebrow mb-2">Password help</p>
      <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-ink sm:text-[28px]">Reset your password</h2>
      <p className="mt-2 text-sm leading-6 text-ink-2">
        Enter your account email and we will send you a secure link to choose a new password.
      </p>

      <form onSubmit={handleSubmit} className="mt-7 space-y-4">
        <FormError message={error} />
        <div>
          <label htmlFor="forgot-email" className="label">
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="forgot-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="input pl-10"
              placeholder="you@gmail.com"
              autoComplete="email"
              required
            />
          </div>
        </div>
        <button type="submit" disabled={loading} className="btn btn-primary btn-lg w-full">
          {loading && <Loader2 className="spinner h-4 w-4" />}
          {loading ? "Sending…" : "Send reset link"}
        </button>
      </form>

      <p className="mt-6 text-center text-[13px] text-ink-2">
        Remembered it?{" "}
        <Link href="/login" className="font-bold text-accent transition hover:opacity-80">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The two passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) {
        throw new Error("This reset link is invalid or has expired. Request a new one from the forgot password page.");
      }
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setDone(true);
      toast("Password updated. You are signed in.");
      window.setTimeout(() => {
        router.push("/dashboard");
        router.refresh();
      }, 900);
    } catch (err) {
      setError(friendlyAuthError(err));
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="animate-enter text-center">
        <div className="mx-auto mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-500">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-ink">Password updated</h2>
        <p className="mt-2 text-sm leading-6 text-ink-2">Opening your dashboard…</p>
      </div>
    );
  }

  return (
    <div className="animate-enter">
      <p className="eyebrow mb-2">Almost done</p>
      <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-ink sm:text-[28px]">Choose a new password</h2>
      <p className="mt-2 text-sm leading-6 text-ink-2">Use at least 8 characters. You will stay signed in after saving.</p>

      <form onSubmit={handleSubmit} className="mt-7 space-y-4">
        <FormError message={error} />
        <div>
          <label htmlFor="reset-password" className="label">
            New password
          </label>
          <PasswordInput
            id="reset-password"
            value={password}
            onChange={setPassword}
            placeholder="At least 8 characters"
            autoComplete="new-password"
          />
        </div>
        <div>
          <label htmlFor="reset-confirm" className="label">
            Confirm new password
          </label>
          <PasswordInput
            id="reset-confirm"
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="Repeat your new password"
            autoComplete="new-password"
          />
        </div>
        <button type="submit" disabled={loading} className="btn btn-primary btn-lg w-full">
          {loading && <Loader2 className="spinner h-4 w-4" />}
          {loading ? "Updating…" : "Update password"}
        </button>
      </form>

      <p className="mt-6 text-center text-[13px] text-ink-2">
        Link expired?{" "}
        <Link href="/forgot-password" className="font-bold text-accent transition hover:opacity-80">
          Request a new one
        </Link>
      </p>
    </div>
  );
}
