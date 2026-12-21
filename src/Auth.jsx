import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Mail, Lock, AtSign, Clock, AlertCircle } from "lucide-react";
import Logo from "./Logo";
import { sendMagicLink, signInWithPassword, pseudoAvailable } from "./cloud";

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const MIN_AGE = 15; // decision D22: the pilot is for people aged 15 and over
const PSEUDO_RE = /^[a-z0-9._]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_DELAY_S = 60;
/* Rules accepted at sign-up (version CLOUD.rulesVersion). Short and concrete: the audience can include minors. */
const RULES = [
  "Je publie mes propres tenues, pas de photos d’autres personnes sans leur accord.",
  "Je ne montre rien qui permette de me localiser : école, adresse, panneaux de rue.",
  "Je réagis avec respect : pas de moquerie, de harcèlement, ni de contenu sexuel ou violent.",
  "Je signale ce qui me met mal à l’aise, moi ou quelqu’un d’autre.",
];

/** Lowest certain age from month and year: during the birthday month, the year is not counted as complete. */
function ageBandFrom(month, year, now = new Date()) {
  const age = now.getFullYear() - Number(year) - (now.getMonth() + 1 <= Number(month) ? 1 : 0);
  if (age < MIN_AGE) return "under15";
  return age >= 18 ? "18+" : "15-17";
}

function authMessage(err, kind) {
  switch (err.code) {
    case "network": return "Pas de connexion : rien n’a été envoyé. Vérifie ton réseau et réessaie.";
    case "over_email_send_rate_limit": case "over_request_rate_limit": case "429":
      return "Trop de demandes de lien pour l’instant. Réessaie dans quelques minutes.";
    case "email_address_not_authorized":
      return "Pendant le test, les e-mails ne partent que vers les adresses de l’équipe FitCheck. Cette adresse n’est pas encore acceptée.";
    case "email_address_invalid": return "Cette adresse e-mail n’est pas acceptée. Vérifie-la.";
    case "invalid_credentials": return "E-mail ou mot de passe incorrect.";
    case "email_not_confirmed": return "Confirme d’abord ton adresse avec le lien reçu par e-mail.";
    default: return kind === "signup" ? "Le serveur a refusé l’inscription. Vérifie ton pseudo et réessaie." : "La connexion n’a pas marché. Réessaie dans un instant.";
  }
}

function AuthFrame({ title, lead, onBack, children }) {
  const h = useRef(null);
  useEffect(() => { h.current?.focus(); }, [title]);
  return (
    <main className="auth">
      <div className="auth-glow" aria-hidden="true" />
      <header className="top">
        <button type="button" className="ghost-icon" aria-label="Retour" onClick={onBack}><ArrowLeft size={24} aria-hidden="true" /></button>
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
    if (!EMAIL_RE.test(mail)) errs.email = mail ? "Cette adresse semble incomplète." : "Saisis ton adresse e-mail.";
    if (usePassword && !password) errs.password = "Saisis ton mot de passe.";
    setErrors(errs); setFormError("");
    if (Object.keys(errs).length) { document.getElementById(errs.email ? "li-email" : "li-password")?.focus(); return; }
    setBusy(true);
    try {
      if (usePassword) { await signInWithPassword(mail, password); onSignedIn("Connecté"); return; }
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
    <AuthFrame title="Content de te revoir" lead="Connecte-toi pour partager tes looks avec ta Squad." onBack={onBack}>
      <form className="auth-card" onSubmit={submit} noValidate>
        {notice && <p className="auth-warn" role="status"><Clock size={16} aria-hidden="true" />{notice}</p>}
        <Field id="li-email" label="E-mail" icon={Mail} error={errors.email}>
          <input id="li-email" type="email" autoComplete="email" inputMode="email" placeholder="toi@exemple.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email || undefined} aria-describedby={describedBy("li-email", errors.email)} />
        </Field>
        {usePassword ? (
          <Field id="li-password" label="Mot de passe" icon={Lock} error={errors.password}>
            <input id="li-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errors.password || undefined} aria-describedby={describedBy("li-password", errors.password)} />
          </Field>
        ) : <p className="field-hint">{"On t’envoie un lien : rien à retenir. Il ne marche qu’une fois."}</p>}
        <p className="form-error" role="alert">{formError}</p>
        <button type="submit" className="btn-primary" disabled={busy} aria-busy={busy || undefined}>
          {busy ? (usePassword ? "Connexion…" : "Envoi du lien…") : usePassword ? "Se connecter" : "Envoie-moi un lien"} {!busy && <ArrowRight size={19} aria-hidden="true" />}
        </button>
        <button type="button" className="btn-link" aria-pressed={usePassword} onClick={() => { setUsePassword(!usePassword); setErrors({}); setFormError(""); }}>
          {usePassword ? "Utiliser plutôt un lien par e-mail" : "J’ai un mot de passe"}
        </button>
        <p className="auth-switch">Pas encore de compte ? <button type="button" className="btn-link inline" onClick={onSignUp}>Créer un compte</button></p>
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
    if (!EMAIL_RE.test(email)) errs.email = email ? "Cette adresse semble incomplète (ex. nom@exemple.com)." : "Saisis ton adresse e-mail.";
    if (!PSEUDO_RE.test(pseudo)) errs.pseudo = pseudo ? "Seulement 3 à 20 minuscules, chiffres, point ou tiret bas." : "Choisis un pseudo.";
    const y = Number(f.year), thisYear = new Date().getFullYear();
    if (!f.month || !/^\d{4}$/.test(f.year)) errs.birth = "Saisis le mois et l’année.";
    else if (y > thisYear || y < thisYear - 110) errs.birth = "Cette année ne semble pas correcte.";
    if (!f.rules) errs.rules = "Accepte les règles pour créer ton compte.";
    if (!errs.birth && ageBandFrom(f.month, f.year) === "under15") {
      // Under 15: nothing is sent and nothing typed is kept.
      setF({ email: "", pseudo: "", month: "", year: "", rules: false }); setErrors({}); setUnder15(true);
      return;
    }
    setErrors(errs);
    const keys = Object.keys(errs);
    if (keys.length) {
      setFormError(keys.length === 1 ? "Un point à corriger avant de continuer." : keys.length + " points à corriger avant de continuer.");
      document.getElementById({ email: "su-email", pseudo: "su-pseudo", birth: "su-month", rules: "su-rules" }[keys[0]])?.focus();
      return;
    }
    setFormError(""); setBusy(true);
    try {
      if (!(await pseudoAvailable(pseudo))) {
        setBusy(false);
        setErrors({ pseudo: "Ce pseudo est déjà pris. Essaie une variante, avec un point ou un chiffre." });
        setFormError("Un point à corriger avant de continuer.");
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
      <AuthFrame title="FitCheck est réservé aux 15 ans et plus" onBack={onBack}>
        <section className="auth-card">
          <p>Pendant le test, on ne peut pas accueillir les moins de 15 ans : il faudrait l’accord d’un parent, et ce parcours n’existe pas encore. Rien n’a été envoyé ni enregistré.</p>
          <button type="button" className="btn-outline" onClick={onDemo}>Découvrir la démo (données fictives)</button>
        </section>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title="Crée ton compte" lead="Pas de vrai nom, pas de téléphone, pas d’école : juste ce qu’il faut pour ton compte." onBack={onBack}>
      <form className="auth-card" onSubmit={submit} noValidate>
        <Field id="su-email" label="E-mail" icon={Mail} error={errors.email} hint="On t’envoie un lien pour entrer. Il n’est jamais montré aux autres.">
          <input id="su-email" type="email" autoComplete="email" inputMode="email" placeholder="toi@exemple.com" value={f.email} onChange={set("email")} aria-invalid={!!errors.email || undefined} aria-describedby={describedBy("su-email", errors.email, true)} />
        </Field>
        <Field id="su-pseudo" label="Pseudo" icon={AtSign} error={errors.pseudo} hint="3 à 20 caractères : minuscules, chiffres, point ou tiret bas. Évite ton nom complet.">
          <input id="su-pseudo" autoComplete="username" autoCapitalize="none" spellCheck="false" maxLength={20} value={f.pseudo} onChange={set("pseudo")} aria-invalid={!!errors.pseudo || undefined} aria-describedby={describedBy("su-pseudo", errors.pseudo, true)} />
        </Field>
        <fieldset className="field" aria-describedby={describedBy("su-birth", errors.birth, true)}>
          <legend className="field-name">Date de naissance</legend>
          <div className="birth-row">
            <span className={errors.birth ? "field-box is-bad" : "field-box"}>
              <select id="su-month" aria-label="Mois de naissance" value={f.month} onChange={set("month")} aria-invalid={!!errors.birth || undefined}>
                <option value="">Mois</option>
                {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
            </span>
            <span className={errors.birth ? "field-box is-bad" : "field-box"}>
              <input id="su-year" inputMode="numeric" maxLength={4} placeholder="Année" aria-label="Année de naissance" value={f.year} onChange={set("year")} aria-invalid={!!errors.birth || undefined} />
            </span>
          </div>
          <p className="field-hint" id="su-birth-hint">Seule ta tranche d’âge est gardée (15-17 ou 18+), jamais la date. Elle n’est visible que par toi.</p>
          {errors.birth && <p className="field-error" id="su-birth-err"><AlertCircle size={16} aria-hidden="true" />{errors.birth}</p>}
        </fieldset>
        <fieldset className="field">
          <legend className="field-name">Règles de FitCheck</legend>
          <ul className="rules">{RULES.map((r) => <li key={r}>{r}</li>)}</ul>
          <label className="check">
            <input id="su-rules" type="checkbox" checked={f.rules} onChange={set("rules")} aria-invalid={!!errors.rules || undefined} aria-describedby={errors.rules ? "su-rules-err" : undefined} />
            <span>J’ai lu ces règles et je les accepte</span>
          </label>
          {errors.rules && <p className="field-error" id="su-rules-err"><AlertCircle size={16} aria-hidden="true" />{errors.rules}</p>}
        </fieldset>
        <p className="form-error" role="alert">{formError}</p>
        <button type="submit" className="btn-primary" disabled={busy} aria-busy={busy || undefined}>
          {busy ? "Envoi du lien…" : <>Recevoir mon lien d’inscription <ArrowRight size={19} aria-hidden="true" /></>}
        </button>
        <p className="auth-switch">Déjà un compte ? <button type="button" className="btn-link inline" onClick={onSignIn}>Se connecter</button></p>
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
      onResent(); setMsg("Nouveau lien envoyé à " + sent.email + ".");
    } catch (err) { setMsg(authMessage(err, sent.kind)); }
    setBusy(false);
  }

  return (
    <AuthFrame title="Ouvre le lien reçu par e-mail" onBack={onBack}>
      <section className="auth-card">
        <p>{sent.kind === "signup"
          ? <>On a envoyé un lien à <strong>{sent.email}</strong>. Ouvre-le sur cet appareil pour confirmer ton adresse et entrer dans FitCheck.</>
          : <>Si <strong>{sent.email}</strong> correspond à un compte, un lien de connexion vient d’y être envoyé.</>}</p>
        <ul className="facts-list">
          <li><Clock size={16} aria-hidden="true" />Le lien expire au bout d’une heure et ne marche qu’une fois.</li>
          <li><AlertCircle size={16} aria-hidden="true" />Rien reçu ? Regarde dans les spams, ou vérifie l’adresse.</li>
        </ul>
        <button type="button" className="btn-outline" onClick={resend} disabled={!!wait || busy} aria-describedby="ce-wait">{busy ? "Envoi…" : "Renvoyer le lien"}</button>
        <p className="field-hint" id="ce-wait" aria-live="polite">{wait ? "Tu pourras renvoyer le lien dans " + wait + " s." : msg}</p>
        <button type="button" className="btn-link" onClick={onBack}>Changer d’adresse</button>
      </section>
    </AuthFrame>
  );
}
