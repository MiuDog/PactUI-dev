import { PactApiError } from "@pactui/sdk";
import { Button, ErrorState, Skeleton, TextField } from "@pactui/ui";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useLocation, useNavigate } from "react-router";
import { errorDetails, errorMessage } from "../../app/FullPageError";
import { client } from "../../data/client";
import { qk, useStatus } from "../../data/queries";
import { setToken } from "../../data/session";
import { useLink } from "../../app/links";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function AuthLayout({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  return (
    <main className="web-auth" id="main">
      <div className="web-auth__panel">
        <div className="web-auth__brand">
          <span className="web-logo" aria-hidden="true">P</span>
          <span className="web-auth__product">PactUI</span>
        </div>
        <h1 className="web-auth__title">{title}</h1>
        <p className="web-muted">{lead}</p>
        <div className="web-auth__body">{children}</div>
      </div>
    </main>
  );
}

function AuthSwitch({ lead, label, to }: { lead: string; label: string; to: string }) {
  const link = useLink();
  return (
    <p className="web-auth__switch">
      {lead}{" "}
      <a className="web-link" {...link(to)}>
        {label}
      </a>
    </p>
  );
}

/** Message for a failed sign-in or sign-up: server wording for 401, product wording for the known 403/409s. */
function authErrorMessage(err: unknown, t: ReturnType<typeof useTranslation>["t"]): string {
  if (err instanceof PactApiError) {
    if (err.status === 401) return err.message;
    if (err.status === 403 && err.details?.reason === "account_disabled") return t("auth.accountDisabled");
    if (err.status === 403) return t("auth.registrationClosed");
    if (err.status === 409) return t("auth.emailTaken");
  }
  return errorMessage(err, t("auth.serverDown"));
}

function StatusGate({ children }: { children: (setupRequired: boolean, registrationOpen: boolean) => ReactNode }) {
  const { t } = useTranslation();
  const status = useStatus();
  if (status.isPending)
    return (
      <div className="web-splash">
        <Skeleton width="160px" label={t("app.loading")} />
      </div>
    );
  if (status.error)
    return (
      <div className="web-splash">
        <ErrorState title={t("auth.serverDown")} description={errorMessage(status.error, t("errors.network"))} details={errorDetails(status.error)} onRetry={() => void status.refetch()} retrying={status.isFetching} />
      </div>
    );
  return <>{children(status.data.setupRequired, status.data.registrationOpen !== false)}</>;
}

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const from = (location.state as { from?: string } | null)?.from ?? "/";

  const emailError = touched && !EMAIL_RE.test(email) ? (email ? t("auth.invalidEmail") : t("auth.required")) : undefined;
  const passwordError = touched && !password ? t("auth.required") : undefined;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!EMAIL_RE.test(email) || !password) return;
    setBusy(true);
    setError(null);
    try {
      const s = await client.login({ email: email.trim(), password });
      setToken(s.token);
      qc.removeQueries({ queryKey: qk.me });
      navigate(from, { replace: true });
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <StatusGate>
      {(setupRequired, registrationOpen) =>
        setupRequired ? (
          <Navigate to="/setup" replace />
        ) : (
          <AuthLayout title={t("auth.loginTitle")} lead={t("auth.loginLead")}>
            <form className="web-form" onSubmit={submit} noValidate>
              <TextField label={t("auth.email")} type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} error={emailError} required autoFocus />
              <TextField label={t("auth.password")} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={passwordError} required />
              {error && (
                <p className="web-form__error" role="alert">
                  {error}
                </p>
              )}
              <Button variant="primary" type="submit" loading={busy} fullWidth>
                {t("auth.loginSubmit")}
              </Button>
            </form>
            {registrationOpen && <AuthSwitch lead={t("auth.noAccount")} label={t("auth.toRegister")} to="/register" />}
          </AuthLayout>
        )
      }
    </StatusGate>
  );
}

export function RegisterPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [form, setForm] = useState({ displayName: "", email: "", password: "", confirm: "" });
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const errors = {
    displayName: touched && !form.displayName.trim() ? t("auth.required") : undefined,
    email: touched && !EMAIL_RE.test(form.email) ? (form.email ? t("auth.invalidEmail") : t("auth.required")) : undefined,
    password: touched && form.password.length < 8 ? t("auth.passwordTooShort") : undefined,
    confirm: touched && form.confirm !== form.password ? t("auth.passwordMismatch") : undefined,
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!form.displayName.trim() || !EMAIL_RE.test(form.email) || form.password.length < 8 || form.confirm !== form.password) return;
    setBusy(true);
    setError(null);
    try {
      const s = await client.register({ displayName: form.displayName.trim(), email: form.email.trim(), password: form.password });
      setToken(s.token);
      qc.removeQueries();
      navigate("/", { replace: true });
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <StatusGate>
      {(setupRequired, registrationOpen) =>
        setupRequired ? (
          <Navigate to="/setup" replace />
        ) : !registrationOpen ? (
          <AuthLayout title={t("auth.registerTitle")} lead={t("auth.registrationClosed")}>
            <AuthSwitch lead={t("auth.haveAccount")} label={t("auth.toLogin")} to="/login" />
          </AuthLayout>
        ) : (
          <AuthLayout title={t("auth.registerTitle")} lead={t("auth.registerLead")}>
            <form className="web-form" onSubmit={submit} noValidate>
              <TextField label={t("auth.registerName")} value={form.displayName} onChange={set("displayName")} error={errors.displayName} autoComplete="name" required autoFocus />
              <TextField label={t("auth.email")} type="email" value={form.email} onChange={set("email")} error={errors.email} autoComplete="email" required />
              <TextField label={t("auth.password")} type="password" value={form.password} onChange={set("password")} error={errors.password} hint={t("auth.passwordHint")} autoComplete="new-password" required />
              <TextField label={t("auth.passwordConfirm")} type="password" value={form.confirm} onChange={set("confirm")} error={errors.confirm} autoComplete="new-password" required />
              {error && (
                <p className="web-form__error" role="alert">
                  {error}
                </p>
              )}
              <Button variant="primary" type="submit" loading={busy} fullWidth>
                {t("auth.registerSubmit")}
              </Button>
            </form>
            <AuthSwitch lead={t("auth.haveAccount")} label={t("auth.toLogin")} to="/login" />
          </AuthLayout>
        )
      }
    </StatusGate>
  );
}

export function SetupPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [form, setForm] = useState({ orgName: "", displayName: "", email: "", password: "", teamName: "" });
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const req = (v: string) => (touched && !v.trim() ? t("auth.required") : undefined);
  const errors = {
    displayName: req(form.displayName),
    email: touched && !EMAIL_RE.test(form.email) ? (form.email ? t("auth.invalidEmail") : t("auth.required")) : undefined,
    password: touched && form.password.length < 8 ? t("auth.passwordTooShort") : undefined,
    teamName: req(form.teamName),
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!form.displayName.trim() || !EMAIL_RE.test(form.email) || form.password.length < 8 || !form.teamName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const s = await client.setup({
        orgName: form.orgName.trim() || form.teamName.trim(),
        edition: "personal",
        displayName: form.displayName.trim(),
        email: form.email.trim(),
        password: form.password,
        workspaceName: form.teamName.trim(),
      });
      setToken(s.token);
      qc.removeQueries();
      navigate("/", { replace: true });
    } catch (err) {
      setError(errorMessage(err, t("auth.serverDown")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <StatusGate>
      {(setupRequired) =>
        !setupRequired ? (
          <Navigate to="/login" replace />
        ) : (
          <AuthLayout title={t("auth.setupTitle")} lead={t("auth.setupLead")}>
            <form className="web-form" onSubmit={submit} noValidate>
              <TextField label={t("auth.orgName")} placeholder={t("auth.orgNamePlaceholder")} value={form.orgName} onChange={set("orgName")} autoComplete="organization" />
              <TextField label={t("auth.displayName")} value={form.displayName} onChange={set("displayName")} error={errors.displayName} autoComplete="name" required autoFocus />
              <TextField label={t("auth.email")} type="email" value={form.email} onChange={set("email")} error={errors.email} autoComplete="email" required />
              <TextField label={t("auth.password")} type="password" value={form.password} onChange={set("password")} error={errors.password} hint={t("auth.passwordHint")} autoComplete="new-password" required />
              <TextField label={t("auth.teamName")} placeholder={t("auth.teamNamePlaceholder")} value={form.teamName} onChange={set("teamName")} error={errors.teamName} required />
              {error && (
                <p className="web-form__error" role="alert">
                  {error}
                </p>
              )}
              <Button variant="primary" type="submit" loading={busy} fullWidth>
                {t("auth.setupSubmit")}
              </Button>
            </form>
          </AuthLayout>
        )
      }
    </StatusGate>
  );
}
