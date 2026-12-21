import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Mail, Lock, AtSign, Clock, AlertCircle } from "lucide-react";
import Logo from "./Logo";
import { sendMagicLink, signInWithPassword, pseudoAvailable } from "./cloud";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MIN_AGE = 15; // decision D22: the pilot is for people aged 15 and over
const PSEUDO_RE = /^[a-z0-9._]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_DELAY_S = 60;
/* Rules accepted at sign-up (version CLOUD.rulesVersion). Short and concrete: the audience can include minors. */
const RULES = [
  "I post my own outfits, not photos of other people without their consent.",
  "I don't show what could locate me: school, address, street signs.",
  "I react with respect: no mockery, harassment, sexual or violent content.",
  "I report what makes me or someone else uncomfortable.",
];

/** Lowest certain age from month and year: during the birthday month, the year is not counted as complete. */
function ageBandFrom(month, year, now = new Date()) {
  const age = now.getFullYear() - Number(year) - (now.getMonth() + 1 <= Number(month) ? 1 : 0);
  if (age < MIN_AGE) return "under15";
  return age >= 18 ? "18+" : "15-17";
}

function authMessage(err, kind) {
  switch (err.code) {
    case "network": return "No connection: nothing was sent. Check your network and try again.";
    case "over_email_send_rate_limit": case "over_request_rate_limit": case "429":
      return "Too many link requests for now. Try again in a few minutes.";
    case "email_address_not_authorized":
      return "During the test, e-mails only go to FitCheck team addresses. This address is not accepted yet.";
    case "email_address_invalid": return "This e-mail address is not accepted. Check it.";
    case "invalid_credentials": return "Wrong e-mail or password.";
    case "email_not_confirmed": return "Confirm your address first with the link you received by e-mail.";
    default: return kind === "signup" ? "The server refused the sign-up. Check your pseudo and try again." : "Sign-in did not work. Try again in a moment.";
  }
}

function AuthFrame({ title, lead, onBack, children }) {
  const h = useRef(null);
  useEffect(() => { h.current?.focus(); }, [title]);
  return (
    <main className="auth">
      <div className="auth-glow" aria-hidden="true" />
      <header className="top">
        <button type="button" className="ghost-icon" aria-label="Back" onClick={onBack}><ArrowLeft size={24} aria-hidden="true" /></button>
        <span className="spacer" />
      </header>
      <div className="auth-brand">
        <Logo size={56} />
        <h1 ref={h} tabIndex={-1}>{title}</h1>
        {lead && <p>{lead}</p>}
      </div>
      {children}
    </main>
  );
}

function Field({ id, label, icon: Icon, error, hint, children }) {
  return (
    <div className="field">
      <label className="field-name" htmlFor={id}>{label}</label>
      <span className={error ? "field-box is-bad" : "field-box"}>{Icon && <Icon size={18} aria-hidden="true" />}{children}</span>
      {hint && <p className="field-hint" id={id + "-hint"}>{hint}</p>}
      {error && <p className="field-error" id={id + "-err"}><AlertCircle size={16} aria-hidden="true" />{error}</p>}
    </div>
  );
}
const describedBy = (id, error, hint) => [error ? id + "-err" : "", hint ? id + "-hint" : ""].filter(Boolean).join(" ") || undefined;

/* ---------- Sign In ---------- */
export function SignIn({ notice, onBack, onSignedIn, onSent, onSignUp }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [usePassword, setUsePassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const mail = email.trim(), errs = {};
    if (!EMAIL_RE.test(mail)) errs.email = mail ? "This address does not look complete." : "Enter your e-mail address.";
    if (usePassword && !password) errs.password = "Enter your password.";
    setErrors(errs); setFormError("");
    if (Object.keys(errs).length) { document.getElementById(errs.email ? "li-email" : "li-password")?.focus(); return; }
    setBusy(true);
    try {
      if (usePassword) { await signInWithPassword(mail, password); onSignedIn("Signed in"); return; }
      try { await sendMagicLink(mail, null); }
      catch (err) {
        // Address without an account: same answer as with one, so nobody can find out who is registered.
        if (!(err.status === 422 || err.code === "otp_disabled" || err.code === "user_not_found")) throw err;
      }
      onSent({ email: mail, kind: "login", at: Date.now() });
    } catch (err) {
      setBusy(false);
      setFormError(authMessage(err, "login"));
    }
  }

  return (
    <AuthFrame title="Welcome back" lead="Sign in to share your looks with your Squad." onBack={onBack}>
      <form className="auth-card" onSubmit={submit} noValidate>
        {notice && <p className="auth-warn" role="status"><Clock size={16} aria-hidden="true" />{notice}</p>}
        <Field id="li-email" label="Email" icon={Mail} error={errors.email}>
          <input id="li-email" type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email || undefined} aria-describedby={describedBy("li-email", errors.email)} />
        </Field>
        {usePassword ? (
          <Field id="li-password" label="Password" icon={Lock} error={errors.password}>
            <input id="li-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errors.password || undefined} aria-describedby={describedBy("li-password", errors.password)} />
          </Field>
        ) : <p className="field-hint">We send you a link: nothing to remember. It works once.</p>}
        <p className="form-error" role="alert">{formError}</p>
        <button type="submit" className="btn-primary" disabled={busy} aria-busy={busy || undefined}>
          {busy ? (usePassword ? "Signing in…" : "Sending the link…") : usePassword ? "Sign In" : "Send me a link"} {!busy && <ArrowRight size={19} aria-hidden="true" />}
        </button>
        <button type="button" className="btn-link" aria-pressed={usePassword} onClick={() => { setUsePassword(!usePassword); setErrors({}); setFormError(""); }}>
          {usePassword ? "Use an e-mail link instead" : "I have a password"}
        </button>
        <p className="auth-switch">No account yet? <button type="button" className="btn-link inline" onClick={onSignUp}>Create an account</button></p>
      </form>
    </AuthFrame>
  );
}

/* ---------- Sign Up ---------- */
export function SignUp({ onBack, onSent, onSignIn, onDemo }) {
  const [f, setF] = useState({ email: "", pseudo: "", month: "", year: "", rules: false });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [under15, setUnder15] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const email = f.email.trim(), pseudo = f.pseudo.trim().toLowerCase(), errs = {};
    if (!EMAIL_RE.test(email)) errs.email = email ? "This address does not look complete (e.g. name@example.com)." : "Enter your e-mail address.";
    if (!PSEUDO_RE.test(pseudo)) errs.pseudo = pseudo ? "Only 3 to 20 lowercase letters, digits, dot or underscore." : "Choose a pseudo.";
    const y = Number(f.year), thisYear = new Date().getFullYear();
    if (!f.month || !/^\d{4}$/.test(f.year)) errs.birth = "Enter the month and year.";
    else if (y > thisYear || y < thisYear - 110) errs.birth = "This year does not look right.";
    if (!f.rules) errs.rules = "Accept the rules to create your account.";
    if (!errs.birth && ageBandFrom(f.month, f.year) === "under15") {
      // Under 15: nothing is sent and nothing typed is kept.
      setF({ email: "", pseudo: "", month: "", year: "", rules: false }); setErrors({}); setUnder15(true);
      return;
    }
    setErrors(errs);
    const keys = Object.keys(errs);
    if (keys.length) {
      setFormError(keys.length === 1 ? "One thing to fix before you continue." : keys.length + " things to fix before you continue.");
      document.getElementById({ email: "su-email", pseudo: "su-pseudo", birth: "su-month", rules: "su-rules" }[keys[0]])?.focus();
      return;
    }
    setFormError(""); setBusy(true);
    try {
      if (!(await pseudoAvailable(pseudo))) {
        setBusy(false);
        setErrors({ pseudo: "This pseudo is taken. Try a variant, with a dot or a digit." });
        setFormError("One thing to fix before you continue.");
        document.getElementById("su-pseudo")?.focus();
        return;
      }
      const signup = { pseudo, ageBand: ageBandFrom(f.month, f.year) };
      await sendMagicLink(email, signup);
      onSent({ email, kind: "signup", signup, at: Date.now() });
    } catch (err) {
      setBusy(false);
      if (err.code === "email_address_invalid") setErrors({ email: authMessage(err) });
      setFormError(authMessage(err, "signup"));
    }
  }

  if (under15) {
    return (
      <AuthFrame title="FitCheck is for people aged 15 and over" onBack={onBack}>
        <section className="auth-card">
          <p>During the test we cannot welcome people under 15: it would need a parent's consent, and that path does not exist yet. Nothing was sent or saved.</p>
          <button type="button" className="btn-outline" onClick={onDemo}>Explore the demo (fictional data)</button>
        </section>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title="Create your account" lead="No real name, no phone, no school: just what your account needs." onBack={onBack}>
      <form className="auth-card" onSubmit={submit} noValidate>
        <Field id="su-email" label="Email" icon={Mail} error={errors.email} hint="We send you a link to get in. It is never shown to others.">
          <input id="su-email" type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" value={f.email} onChange={set("email")} aria-invalid={!!errors.email || undefined} aria-describedby={describedBy("su-email", errors.email, true)} />
        </Field>
        <Field id="su-pseudo" label="Pseudo" icon={AtSign} error={errors.pseudo} hint="3 to 20 characters: lowercase letters, digits, dot or underscore. Avoid your full name.">
          <input id="su-pseudo" autoComplete="username" autoCapitalize="none" spellCheck="false" maxLength={20} value={f.pseudo} onChange={set("pseudo")} aria-invalid={!!errors.pseudo || undefined} aria-describedby={describedBy("su-pseudo", errors.pseudo, true)} />
        </Field>
        <fieldset className="field" aria-describedby={describedBy("su-birth", errors.birth, true)}>
          <legend className="field-name">Date of birth</legend>
          <div className="birth-row">
            <span className={errors.birth ? "field-box is-bad" : "field-box"}>
              <select id="su-month" aria-label="Birth month" value={f.month} onChange={set("month")} aria-invalid={!!errors.birth || undefined}>
                <option value="">Month</option>
                {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
            </span>
            <span className={errors.birth ? "field-box is-bad" : "field-box"}>
              <input id="su-year" inputMode="numeric" maxLength={4} placeholder="Year" aria-label="Birth year" value={f.year} onChange={set("year")} aria-invalid={!!errors.birth || undefined} />
            </span>
          </div>
          <p className="field-hint" id="su-birth-hint">Only your age band is kept (15-17 or 18+), never the date. Only you can see it.</p>
          {errors.birth && <p className="field-error" id="su-birth-err"><AlertCircle size={16} aria-hidden="true" />{errors.birth}</p>}
        </fieldset>
        <fieldset className="field">
          <legend className="field-name">FitCheck rules</legend>
          <ul className="rules">{RULES.map((r) => <li key={r}>{r}</li>)}</ul>
          <label className="check">
            <input id="su-rules" type="checkbox" checked={f.rules} onChange={set("rules")} aria-invalid={!!errors.rules || undefined} aria-describedby={errors.rules ? "su-rules-err" : undefined} />
            <span>I have read these rules and I accept them</span>
          </label>
          {errors.rules && <p className="field-error" id="su-rules-err"><AlertCircle size={16} aria-hidden="true" />{errors.rules}</p>}
        </fieldset>
        <p className="form-error" role="alert">{formError}</p>
        <button type="submit" className="btn-primary" disabled={busy} aria-busy={busy || undefined}>
          {busy ? "Sending the link…" : <>Get my sign-up link <ArrowRight size={19} aria-hidden="true" /></>}
        </button>
        <p className="auth-switch">Already have an account? <button type="button" className="btn-link inline" onClick={onSignIn}>Sign In</button></p>
      </form>
    </AuthFrame>
  );
}

/* ---------- Check your e-mail ---------- */
export function CheckEmail({ sent, onBack, onResent }) {
  const [now, setNow] = useState(() => Date.now());
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const wait = Math.max(0, RESEND_DELAY_S - Math.floor((now - sent.at) / 1000));

  async function resend() {
    if (wait || busy) return;
    setBusy(true);
    try {
      try { await sendMagicLink(sent.email, sent.kind === "signup" ? sent.signup : null); }
      catch (err) { if (!(sent.kind === "login" && err.status === 422)) throw err; }
      onResent(); setMsg("New link sent to " + sent.email + ".");
    } catch (err) { setMsg(authMessage(err, sent.kind)); }
    setBusy(false);
  }

  return (
    <AuthFrame title="Open the link in your e-mail" onBack={onBack}>
      <section className="auth-card">
        <p>{sent.kind === "signup"
          ? <>We sent a link to <strong>{sent.email}</strong>. Open it on this device to confirm your address and enter FitCheck.</>
          : <>If <strong>{sent.email}</strong> matches an account, a sign-in link was just sent to it.</>}</p>
        <ul className="facts-list">
          <li><Clock size={16} aria-hidden="true" />The link expires after one hour and works once.</li>
          <li><AlertCircle size={16} aria-hidden="true" />Nothing received? Check your spam folder, or the address.</li>
        </ul>
        <button type="button" className="btn-outline" onClick={resend} disabled={!!wait || busy} aria-describedby="ce-wait">{busy ? "Sending…" : "Resend the link"}</button>
        <p className="field-hint" id="ce-wait" aria-live="polite">{wait ? "You can resend the link in " + wait + " s." : msg}</p>
        <button type="button" className="btn-link" onClick={onBack}>Change address</button>
      </section>
    </AuthFrame>
  );
}
