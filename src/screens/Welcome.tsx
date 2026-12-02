import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { AREAS, LIMITS } from "../../shared/constants.ts";
import { api, ApiError, errorMessage } from "../api.ts";
import { Icon } from "../components/Icon.tsx";
import { Button, ButtonLink, Field, Note, TopBar } from "../components/ui.tsx";
import { useScreen } from "../lib/hooks.ts";

/** Keeps the "where was I going" hint (for example a scanned tag) across the auth screens. */
function useNext(): { next: string | null; suffix: string } {
  const [params] = useSearchParams();
  const raw = params.get("next");
  // Only same-site paths are honoured, so a crafted link cannot send people elsewhere.
  const next = raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : null;
  return { next, suffix: next ? `?next=${encodeURIComponent(next)}` : "" };
}

export function Welcome() {
  useScreen("Welcome");
  const { suffix } = useNext();
  return (
    <div className="page welcome">
      <div className="welcome-grid">
        <div className="welcome-hero">
          <div className="row">
            <div className="brand-mark" aria-hidden="true">
              <Icon name="forward" size={32} />
            </div>
            <span className="campus-badge">Algoma University · Brampton</span>
          </div>
          <div className="stack">
            <h1>Borrow It Forward</h1>
            <p className="muted">
              Borrow rarely used items from people on campus instead of buying them for one-time use—and share
              something of your own to keep the pool going.
            </p>
          </div>
          <div className="stack">
            <ButtonLink to={`/sign-up${suffix}`} block>
              Create an account
            </ButtonLink>
            <ButtonLink to={`/sign-in${suffix}`} variant="secondary" block>
              I already have an account
            </ButtonLink>
            <p className="caption">Course prototype with sample data · No real items change hands.</p>
          </div>
        </div>

        <div className="card welcome-steps-card">
          <div className="stack">
            <h2>Return the item, forward the favour</h2>
            <p className="small muted">Three simple steps—no direct trades, no payments.</p>
          </div>
          <ol className="how-steps">
            <li>
              <span className="how-num">1</span>
              <div>
                <strong>List one item</strong>
                <p className="muted small">Share something useful that mostly sits in a drawer or closet.</p>
              </div>
            </li>
            <li>
              <span className="how-num">2</span>
              <div>
                <strong>Borrow what you need</strong>
                <p className="muted small">Request for a few days, meet on campus, use it, bring it back.</p>
              </div>
            </li>
            <li>
              <span className="how-num">3</span>
              <div>
                <strong>The favour moves forward</strong>
                <p className="muted small">You never owe the lender directly. You help whoever needs your item next.</p>
              </div>
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}

function useAuthSuccess() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const { next } = useNext();
  return (me: Awaited<ReturnType<typeof api.me>>, firstTime: boolean) => {
    client.clear();
    client.setQueryData(["me"], me);
    // A newcomer always sees the short explainer first, then carries on to
    // wherever they were heading (for example an item whose tag they scanned).
    const tour = `/how-it-works?welcome=1${next ? `&next=${encodeURIComponent(next)}` : ""}`;
    navigate(firstTime ? tour : (next ?? "/"), { replace: true });
  };
}

export function SignIn() {
  useScreen("Sign in");
  const { suffix } = useNext();
  const done = useAuthSuccess();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  const signIn = useMutation({
    mutationFn: api.signIn,
    onSuccess: (me) => done(me, false),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const found: typeof errors = {};
    if (!email.trim()) found.email = "Enter your campus email.";
    if (!password) found.password = "Enter your password.";
    setErrors(found);
    if (Object.keys(found).length === 0) signIn.mutate({ email, password });
  }

  return (
    <div className="page">
      <TopBar title="" fallback="/welcome" />
      <h1>Sign in</h1>
      <form className="stack-l" onSubmit={submit} noValidate>
        {signIn.isError ? (
          <Note tone="alert" icon="alert">
            <span role="alert">{errorMessage(signIn.error)}</span>
          </Note>
        ) : null}
        <Field label="Campus email" error={errors.email}>
          {(props) => (
            <input
              {...props}
              className="input"
              type="email"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </Field>
        <Field label="Password" error={errors.password}>
          {(props) => (
            <input
              {...props}
              className="input"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>
        {/* Testing: a participant looked for "show password" here and found none. */}
        <label className="switch-row" style={{ marginTop: -12 }}>
          <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
          Show password
        </label>
        <Button type="submit" block busy={signIn.isPending}>
          {signIn.isPending ? "Signing in" : "Sign in"}
        </Button>
        <p className="small muted" style={{ textAlign: "center" }}>
          New here? <Link to={`/sign-up${suffix}`}>Create an account</Link>
        </p>
      </form>
    </div>
  );
}

type SignUpErrors = Partial<Record<"firstName" | "email" | "password" | "area", string>>;

export function SignUp() {
  useScreen("Create an account");
  const { suffix } = useNext();
  const done = useAuthSuccess();
  const meta = useQuery({ queryKey: ["meta"], queryFn: api.meta, staleTime: Infinity });
  const domain = meta.data?.emailDomains[0] ?? "algomau.ca";

  const [form, setForm] = useState({ firstName: "", email: "", password: "", area: "" });
  const [errors, setErrors] = useState<SignUpErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const signUp = useMutation({
    mutationFn: api.signUp,
    onSuccess: (me) => done(me, true),
    onError: (error) => {
      // Put the server's message beside the field it is about.
      if (error instanceof ApiError && error.field) {
        setErrors({ [error.field]: error.message });
      }
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const found: SignUpErrors = {};
    if (!form.firstName.trim()) found.firstName = "Enter your first name.";
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) found.email = `Enter your campus email, like name@${domain}.`;
    if (form.password.length < LIMITS.passwordMin) {
      found.password = `Use at least ${LIMITS.passwordMin} characters.`;
    }
    if (!form.area) found.area = "Choose your general area.";
    setErrors(found);
    if (Object.keys(found).length === 0) signUp.mutate(form);
  }

  const generalError = signUp.isError && !(signUp.error instanceof ApiError && signUp.error.field);

  return (
    <div className="page">
      <TopBar title="" fallback="/welcome" />
      <div className="stack">
        <h1>Create an account</h1>
        <p className="muted">For students and staff with a campus email.</p>
      </div>
      <form className="stack-l" onSubmit={submit} noValidate>
        {generalError ? (
          <Note tone="alert" icon="alert">
            <span role="alert">{errorMessage(signUp.error)}</span>
          </Note>
        ) : null}
        <Field label="First name" hint="Other members see only your first name." error={errors.firstName}>
          {(props) => (
            <input
              {...props}
              className="input"
              autoComplete="given-name"
              maxLength={LIMITS.firstName}
              value={form.firstName}
              onChange={(e) => set({ firstName: e.target.value })}
            />
          )}
        </Field>
        <Field label="Campus email" hint={`Ends in @${domain}. Never shown to other members.`} error={errors.email}>
          {(props) => (
            <input
              {...props}
              className="input"
              type="email"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={form.email}
              onChange={(e) => set({ email: e.target.value })}
            />
          )}
        </Field>
        <Field label="Password" hint={`At least ${LIMITS.passwordMin} characters.`} error={errors.password}>
          {(props) => (
            <input
              {...props}
              className="input"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              maxLength={LIMITS.passwordMax}
              value={form.password}
              onChange={(e) => set({ password: e.target.value })}
            />
          )}
        </Field>
        <label className="switch-row" style={{ marginTop: -12 }}>
          <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
          Show password
        </label>
        <Field
          label="General area"
          hint="Helps people judge how easy it is to meet. No address needed."
          error={errors.area}
        >
          {(props) => (
            <select {...props} className="select" value={form.area} onChange={(e) => set({ area: e.target.value })}>
              <option value="" disabled>
                Choose an area
              </option>
              {AREAS.map((area) => (
                <option key={area}>{area}</option>
              ))}
            </select>
          )}
        </Field>
        <Button type="submit" block busy={signUp.isPending}>
          {signUp.isPending ? "Creating your account" : "Create account"}
        </Button>
        <p className="small muted" style={{ textAlign: "center" }}>
          Already a member? <Link to={`/sign-in${suffix}`}>Sign in</Link>
        </p>
      </form>
    </div>
  );
}
