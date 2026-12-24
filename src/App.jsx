import { useEffect, useId, useRef, useState } from "react";
import {
  Home, Sparkle, SquarePlus, User, X, Heart, Zap, Plus, Bell, Settings,
  ArrowLeft, ArrowRight, Clock, GraduationCap, Sun, PartyPopper, Shapes, Users, Globe,
  Bookmark, Repeat, ChevronRight, ChevronDown, ImageIcon, MoveHorizontal, Check, Flag,
} from "lucide-react";
import Logo, { Wordmark } from "./Logo";
import { LOOKS, STORIES, REACTIONS, SAMPLE_LOOKS, MY_LOOKS, ME, ME_PHOTO } from "./data";
import { SignIn, SignUp, CheckEmail } from "./Auth";
import {
  initialMode, startNotice, setOnSessionExpired, enterDemo, leaveDemo, signOut, fetchMe, fetchStories, publishStory,
  saveBio, saveShowName, setPassword, toLook, TO_SERVER_OCCASION, PENDING_PHOTO,
  addToSquad, removeFromSquad, sendReport, blockUser, unblockUser, fetchActivity, saveSwipe, saveReaction, fetchReceivedReactions, setSavedLook, addCollection, renameCollectionOnServer, setInCollection,
} from "./cloud";
import "./index.css";

const NAV = [
  { name: "Home", label: "Fil", icon: Home },
  { name: "Discover", label: "Découvrir", icon: Sparkle },
  { name: "Shoot", label: "Publier", icon: SquarePlus },
  { name: "Collections", label: "Looks", icon: Bookmark },
  { name: "Profile", label: "Profil", icon: User },
];
const FILTERS = ["All", "School", "Beach", "Party"];
const OCC_ICON = { School: GraduationCap, Beach: Sun, Party: PartyPopper, Other: Shapes, Redo: Repeat };
/* Occasion names shown on Fil and Publier (the Figma board is in French). */
const OCC_FR = { School: "Lycée", Beach: "Plage", Party: "Soirée", Other: "Autre" };
const ALBUMS = [
  { key: "School", name: "School" },
  { key: "Beach", name: "Beach" },
  { key: "Redo", name: "Tenues à refaire", wide: true },
  { key: "Party", name: "Party" },
];
const SWIPE_DISTANCE = 90;

/* Local hour; "?heure=14" in the address simulates another time (demo and tests). */
function currentHour() {
  const forced = new URLSearchParams(window.location.search).get("heure");
  return forced !== null && /^\d{1,2}$/.test(forced) ? Number(forced) : new Date().getHours();
}

/* "08 min restantes" under an hour, "3 h restantes" after. */
function leftLabel(look) {
  const min = look.minutesLeft ?? look.hoursLeft * 60;
  return min < 60 ? String(min).padStart(2, "0") + " min restantes" : Math.ceil(min / 60) + " h restantes";
}

export default function App() {
  const [mode, setMode] = useState(initialMode);          // "guest" | "demo" | "cloud"
  const [screen, setScreen] = useState(() => (initialMode() === "guest" ? (startNotice.login ? "SignIn" : "Welcome") : "Home"));
  const [loginNotice, setLoginNotice] = useState(startNotice.login || "");
  const [sent, setSent] = useState(null);                  // e-mail link waiting to be opened
  const [me, setMe] = useState(null);                      // signed-in account
  const [cloudLooks, setCloudLooks] = useState([]);
  const [feed, setFeed] = useState("ready");               // "loading" | "ready" | "error" (signed in)
  const [liked, setLiked] = useState([]);
  const [saved, setSaved] = useState([]);
  const [collections, setCollections] = useState([]); // [{ id, name, looks: [lookId] }], private (demo: this tab only; signed in: on the server)
  const [seen, setSeen] = useState([]);               // signed in: looks already liked or passed before this visit, left out of Fil (phase 37)
  const [received, setReceived] = useState(null);     // my story whose reactions are open
  const [squad, setSquad] = useState([]);             // signed in: [{ id, pseudo }] who see my Squad stories
  const [reporting, setReporting] = useState(null);   // { look?, user, profileId } being reported (phase 41)
  const [reported, setReported] = useState([]);       // stories I reported: no longer shown to me
  const [blocked, setBlocked] = useState([]);         // [{ id, pseudo }] people I blocked (phase 42); demo: id is the pseudo
  const [blocking, setBlocking] = useState(null);     // { user, profileId } waiting for confirmation
  const [sheet, setSheet] = useState(null);           // look being added to collections
  const [person, setPerson] = useState(null);         // pseudo whose profile is open (phase 26)
  const [reacted, setReacted] = useState({}); // { lookId: { key, named } }
  const [demoLooks, setDemoLooks] = useState(MY_LOOKS);
  const [demoBio, setDemoBio] = useState(ME.bio);
  const [viewer, setViewer] = useState(null);  // look shown full screen for reactions
  const [named, setNamed] = useState(false);   // react with your identity: off by default (phase 23), last choice is kept
  const [notice, setNotice] = useState(startNotice.toast || "");
  const timer = useRef(0);

  function notify(message) {
    setNotice(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(""), 2600);
  }
  function go(name) { setScreen(name); setPerson(null); window.scrollTo(0, 0); }

  /* Signed in: my account, then the stories the server lets me see. */
  async function loadFeed() {
    setFeed((f) => (f === "ready" && cloudLooks.length ? f : "loading"));
    try {
      const [account, rows, act] = await Promise.all([me ? Promise.resolve(me) : fetchMe(), fetchStories(), fetchActivity()]);
      setMe(account);
      if (!me) setNamed(account.showName);
      setCloudLooks(rows.map((r) => toLook(r, account.id)));
      applyActivity(act);
      setFeed("ready");
      return account;
    } catch (err) {
      if (err.code !== "session_expired") setFeed("error");
      return null;
    }
  }
  /* My earlier choices (phases 37 to 39), read back from the server. */
  function applyActivity(act) {
    setLiked(Object.keys(act.decided).filter((id) => act.decided[id] === "like"));
    setSeen(Object.keys(act.decided));
    setReacted(act.reacted);
    setSaved(act.saved);
    setCollections(act.collections);
    setSquad(act.squad);
    setReported(act.reported);
    setBlocked(act.blocked);
  }
  /* Signed in: the screen changes at once; if the server refuses, it is put back and said. */
  function persist(send, undo, failed = "Pas enregistré : vérifie ta connexion et réessaie.") {
    if (mode !== "cloud") return;
    send().catch((err) => {
      if (err.code === "session_expired") return;
      if (undo) undo();
      notify(err.code === "too_many" ? "Trop de changements en peu de temps. Réessaie dans un moment." : failed);
    });
  }
  function cloudStart(message) {
    setMode("cloud"); setMe(null); setCloudLooks([]); setFeed("loading"); go("Home");
    (async () => {
      const [account, rows, act] = await Promise.all([fetchMe(), fetchStories(), fetchActivity()]).catch((err) => { if (err.code !== "session_expired") setFeed("error"); return [null, null, null]; });
      if (!account) return;
      setMe(account); setNamed(account.showName);
      setCloudLooks(rows.map((r) => toLook(r, account.id))); applyActivity(act); setFeed("ready");
      if (message) notify(message + " · " + account.pseudo);
    })();
  }
  const started = useRef(false);
  useEffect(() => {
    setOnSessionExpired(() => {
      setMode("guest"); setMe(null); setViewer(null);
      setLoginNotice("Ta session a expiré. Reconnecte-toi.");
      go("SignIn");
    });
    if (!started.current && initialMode() === "cloud") { started.current = true; cloudStart(startNotice.toast || ""); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function startDemo() { enterDemo(); setMode("demo"); go("Home"); notify("Démo : données fictives, rien n’est envoyé"); }
  function forget() { setSaved([]); setLiked([]); setReacted({}); setCollections([]); setSeen([]); setReceived(null); setSquad([]); setReported([]); setReporting(null); setBlocked([]); setBlocking(null); }
  function endDemo() { leaveDemo(); setMode("guest"); setDemoLooks(MY_LOOKS); forget(); go("Welcome"); }
  async function logOut() { await signOut(); setMode("guest"); setMe(null); setCloudLooks([]); forget(); go("Welcome"); notify("Tu es déconnecté·e sur cet appareil"); }

  function like(look) {
    const was = liked.includes(look.id);
    setLiked((old) => (old.includes(look.id) ? old : [...old, look.id]));
    notify(`Tu aimes le look de @${look.user}`);
    persist(() => saveSwipe(look.id, "like"), () => { if (!was) setLiked((old) => old.filter((x) => x !== look.id)); }, "Ton J’aime n’a pas été enregistré. Réessaie.");
  }
  function pass(look) {
    const was = liked.includes(look.id);
    setLiked((old) => old.filter((x) => x !== look.id));
    notify("Look passé");
    persist(() => saveSwipe(look.id, "pass"), () => { if (was) setLiked((old) => [...old, look.id]); }, "Ton choix n’a pas été enregistré. Réessaie.");
  }
  /* Collection names: 1 to 30 characters, no duplicate (case ignored, fixed album names included). Phase 25. */
  function nameError(name, exceptId) {
    const n = name.trim();
    if (!n) return "Donne un nom à la collection.";
    if (n.length > 30) return "30 caractères maximum.";
    const taken = [...ALBUMS.map((a) => a.name), "Enregistrés", ...collections.filter((c) => c.id !== exceptId).map((c) => c.name)];
    if (taken.some((t) => t.toLowerCase() === n.toLowerCase())) return "Tu as déjà une collection avec ce nom.";
    return "";
  }
  /* Squad (phase 40): added from someone's profile, removed from there or from Mon compte. */
  function toggleSquad(member) {
    const has = squad.some((m) => m.id === member.id);
    const flip = (remove) => setSquad((old) => (remove ? old.filter((m) => m.id !== member.id) : [...old, member]));
    flip(has);
    notify(has ? `@${member.pseudo} ne voit plus tes stories Squad` : `@${member.pseudo} est dans ta Squad`);
    persist(() => (has ? removeFromSquad(member.id) : addToSquad(member.id)), () => flip(!has), "Ta Squad n’a pas pu être modifiée. Réessaie.");
  }
  /* Phase 41. Returns an error message, or "" once recorded. A reported look is no longer shown to the reporter. */
  async function report({ look, user, profileId }, reason, details) {
    if (mode === "cloud") {
      try {
        await sendReport({ storyId: look ? look.id : null, profileId, reason, details });
      } catch (err) {
        if (err.code === "session_expired") return "";
        if (err.code !== "23505") {
          return err.code === "too_many" ? "Tu as envoyé beaucoup de signalements aujourd’hui. Réessaie demain, ou appelle le 112 en cas de danger."
            : err.code === "network" ? "Pas de connexion : le signalement n’est pas envoyé. Réessaie."
            : "Le signalement n’a pas pu être envoyé. Réessaie.";
        }
      }
    }
    if (look) setReported((old) => [...old, look.id]);
    setReporting(null);
    if (look && viewer && viewer.id === look.id) setViewer(null);
    notify(mode === "cloud"
      ? (look ? "Signalement envoyé. Tu ne verras plus ce look." : `Signalement envoyé. @${user} ne saura pas que c’est toi.`)
      : "Démo : rien n’est envoyé, mais c’est ainsi qu’on signale.");
    return "";
  }
  /* Phase 42. Blocking hides both people's stories from each other; it is undone from the account panel. */
  async function block({ user, profileId }) {
    const id = mode === "cloud" ? profileId : user;
    if (mode === "cloud") {
      try { await blockUser(id); } catch (err) {
        if (err.code === "session_expired") return "";
        if (err.code !== "23505") return err.code === "too_many" ? "Tu as déjà bloqué 200 comptes." : "Le blocage n’a pas marché. Vérifie ta connexion et réessaie.";
      }
      setSquad((old) => old.filter((m) => m.id !== id));
    }
    setBlocked((old) => (old.some((b) => b.id === id) ? old : [...old, { id, pseudo: user }]));
    setBlocking(null); setReporting(null); setViewer(null); setPerson(null);
    notify(`@${user} est bloqué·e. Vous ne verrez plus vos looks.`);
    return "";
  }
  function unblock(b) {
    setBlocked((old) => old.filter((x) => x.id !== b.id));
    notify(`@${b.pseudo} est débloqué·e`);
    persist(() => unblockUser(b.id), () => setBlocked((old) => [...old, b]), "Le déblocage n’a pas marché. Réessaie.");
    if (mode === "cloud") setTimeout(loadFeed, 600); // their stories may be visible again
  }
  function serverNameError(err) {
    return err.code === "23505" ? "Tu as déjà une collection avec ce nom."
      : err.code === "too_many" ? "50 collections maximum."
      : "La collection n’a pas pu être enregistrée. Vérifie ta connexion et réessaie.";
  }
  async function createCollection(name, lookId) {
    const err = nameError(name);
    if (err) return { error: err };
    const n = name.trim();
    let id = "c" + Date.now();
    let added = !!lookId;
    if (mode === "cloud") {
      try { id = (await addCollection(n)).id; } catch (e) {
        return { error: e.code === "session_expired" ? "" : serverNameError(e) };
      }
      if (lookId) added = await setInCollection(id, lookId, true).then(() => true, () => false);
    }
    setCollections((old) => [...old, { id, name: n, looks: added ? [lookId] : [] }]);
    notify(added ? `Ajouté à « ${n} »` : lookId ? `Collection « ${n} » créée, mais le look n’a pas pu y être ajouté` : `Collection « ${n} » créée`);
    return { id };
  }
  async function renameCollection(id, name) {
    const err = nameError(name, id);
    if (err) return err;
    if (mode === "cloud") {
      try { await renameCollectionOnServer(id, name.trim()); } catch (e) { return e.code === "session_expired" ? "" : serverNameError(e); }
    }
    setCollections((old) => old.map((c) => (c.id === id ? { ...c, name: name.trim() } : c)));
    notify("Collection renommée");
    return "";
  }
  function toggleInCollection(id, look) {
    const col = collections.find((c) => c.id === id);
    const has = col.looks.includes(look.id);
    const flip = (remove) => setCollections((old) => old.map((c) => (c.id === id ? { ...c, looks: remove ? c.looks.filter((x) => x !== look.id) : [...c.looks, look.id] } : c)));
    flip(has);
    notify(has ? `Retiré de « ${col.name} »` : `Ajouté à « ${col.name} »`);
    persist(() => setInCollection(id, look.id, !has), () => flip(!has));
  }
  function toggleSave(look) {
    const isSaved = saved.includes(look.id);
    const flip = (remove) => setSaved((old) => (remove ? old.filter((x) => x !== look.id) : [...old, look.id]));
    flip(isSaved);
    notify(isSaved ? "Retiré des Enregistrés" : "Ajouté aux Enregistrés");
    persist(() => setSavedLook(look.id, !isSaved), () => flip(!isSaved));
  }
  function react(look, key, asNamed) {
    const before = reacted[look.id] || null;
    const same = before?.key === key;
    setReacted((old) => ({ ...old, [look.id]: same ? null : { key, named: asNamed } }));
    const r = REACTIONS.find((x) => x.key === key);
    notify(same ? "Réaction retirée" : `${r.emoji} envoyé${asNamed ? "" : " sans ton nom"}`);
    persist(() => saveReaction(look.id, same ? null : key), () => setReacted((old) => ({ ...old, [look.id]: before })), "Ta réaction n’a pas été enregistrée. Réessaie.");
  }
  function changeNamed(value) {
    setNamed(value);
    if (mode === "cloud" && me) saveShowName(me.id, value).catch(() => notify("Ton choix n’a pas pu être enregistré sur le serveur"));
  }
  async function publish(entry) {
    if (mode !== "cloud") {
      setDemoLooks((old) => [{ ...entry, id: "p" + Date.now(), story: true }, ...old]);
      go("Profile");
      notify(entry.audience === "Public" ? "Publié pour tout le monde" : "Publié pour ta Squad");
      return null;
    }
    try {
      const row = await publishStory({
        format: entry.kind === "Mstory" ? "mstory" : "dstory",
        audience: entry.audience === "Public" ? "public" : "squad",
        occasion: TO_SERVER_OCCASION[entry.occasion],
        alt: entry.description,
      });
      setCloudLooks((old) => [toLook({ ...row, author: { pseudo: me.pseudo } }, me.id), ...old]);
      go("Profile");
      notify(entry.kind + " publiée · visible par " + (entry.audience === "Public" ? "tout le monde" : "ta Squad"));
      return null;
    } catch (err) {
      if (err.code === "session_expired") return null;
      return err.code === "mstory_closed" ? "La Mstory ferme à midi : choisis Dstory. Rien n’a été publié."
        : err.code === "network" ? "Pas de connexion : ta story n’est pas publiée. Ton brouillon est gardé, réessaie."
        : err.code === "too_many" ? "Tu as déjà publié 10 stories en 24 h. Réessaie plus tard."
        : "La story n’a pas pu être publiée. Réessaie dans un instant.";
    }
  }
  async function updateBio(value) {
    if (mode !== "cloud") { setDemoBio(value); notify("Profil mis à jour"); return true; }
    try { await saveBio(me.id, value); setMe({ ...me, bio: value }); notify("Profil mis à jour"); return true; }
    catch { notify("Ta bio n’a pas pu être enregistrée. Réessaie."); return false; }
  }

  /* ---------- Not signed in: welcome and account screens only (no member content). ---------- */
  if (mode === "guest") {
    if (screen === "SignIn") return <SignIn notice={loginNotice} onBack={() => go("Welcome")} onSignUp={() => go("SignUp")} onSignedIn={(m) => { setLoginNotice(""); cloudStart(m); }} onSent={(x) => { setSent(x); setLoginNotice(""); go("CheckEmail"); }} />;
    if (screen === "SignUp") return <SignUp onBack={() => go("Welcome")} onSignIn={() => go("SignIn")} onDemo={startDemo} onSent={(x) => { setSent(x); go("CheckEmail"); }} />;
    if (screen === "CheckEmail" && sent) return <CheckEmail sent={sent} onBack={() => go(sent.kind === "signup" ? "SignUp" : "SignIn")} onResent={() => setSent({ ...sent, at: Date.now() })} />;
    return <><Welcome onStart={() => go("SignUp")} onSignIn={() => go("SignIn")} onDemo={startDemo} /><div className="toast" role="status" aria-live="polite" hidden={!notice}>{notice}</div></>;
  }

  const cloud = mode === "cloud";
  const blockedIds = blocked.map((b) => b.id);
  const others = (cloud ? cloudLooks.filter((l) => !l.mine) : LOOKS)
    .filter((l) => !reported.includes(l.id) && !blockedIds.includes(cloud ? l.authorId : l.user));
  const mine = cloud ? cloudLooks.filter((l) => l.mine) : demoLooks;
  const profile = cloud
    ? { pseudo: me ? me.pseudo : "…", bio: me ? me.bio : "", email: me && me.email, ageBand: me && me.ageBand, followers: null, following: null }
    : { pseudo: ME.pseudo, bio: demoBio, followers: ME.followers, following: ME.following };
  const kept = [...saved, ...collections.flatMap((c) => c.looks)];
  const fresh = others.filter((l) => !seen.includes(l.id)); // Fil: one decision per look, no repeats (phase 37)
  const status = cloud && feed !== "ready" ? <FeedStatus state={feed} onRetry={loadFeed} /> : null;

  return (
    <div className="shell">
      <main className="screen">
        {!cloud && <p className="mode-badge">Démo · données fictives</p>}
        {person && <PersonProfile user={person} looks={others.filter((l) => l.user === person)} cloud={cloud} squad={squad} onSquad={toggleSquad} onReport={setReporting} onBlock={setBlocking} onBack={() => { setPerson(null); window.scrollTo(0, 0); }} onOpen={setViewer} />}
        {!person && screen === "Home" && (status || <HomeFeed onReport={setReporting} looks={fresh} hidden={others.length - fresh.length} onReview={() => setSeen([])} cloud={cloud} liked={liked} onLike={like} onPass={pass} saved={kept} onSave={setSheet} onPerson={(u) => { setPerson(u); window.scrollTo(0, 0); }} reacted={reacted} onReact={(look, key) => react(look, key, named)} onOpen={setViewer} go={go} notify={notify} />)}
        {!person && screen === "Discover" && (status || <Discover looks={others} liked={liked} onLike={like} onPass={pass} saved={kept} onSave={setSheet} onOpen={setViewer} notify={notify} />)}
        {!person && screen === "Shoot" && <Publish cloud={cloud} avatar={cloud ? null : ME_PHOTO} pseudo={profile.pseudo} onBack={() => go("Home")} onPublish={publish} />}
        {!person && screen === "Collections" && <MyLooks myLooks={mine} savedLooks={others.filter((l) => saved.includes(l.id))} allLooks={others} collections={collections} onCreate={createCollection} onRename={renameCollection} avatar={cloud ? null : ME_PHOTO} pseudo={profile.pseudo} notify={notify} />}
        {!person && screen === "Profile" && (
          <Profile profile={profile} myLooks={mine} savedCount={saved.length} onBio={updateBio} cloud={cloud} onLogOut={logOut} onEndDemo={endDemo} onReceived={setReceived} squad={squad} onSquad={toggleSquad} blocked={blocked} onUnblock={unblock} />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Main">
        {NAV.map(({ name, label, icon: Icon }) => (
          <button key={name} type="button" className="nav-btn" aria-current={screen === name ? "page" : undefined} onClick={() => go(name)}>
            <span className="nav-icon"><Icon size={20} strokeWidth={screen === name ? 2.2 : 1.8} aria-hidden="true" /></span>
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {sheet && <SaveSheet look={sheet} saved={saved.includes(sheet.id)} collections={collections} onSaved={() => toggleSave(sheet)} onToggle={(id) => toggleInCollection(id, sheet)} onCreate={(name) => createCollection(name, sheet.id)} onClose={() => setSheet(null)} />}
      {reporting && <ReportSheet target={reporting} demo={!cloud} onSend={report} onBlock={block} onClose={() => setReporting(null)} />}
      {blocking && <BlockSheet target={blocking} onConfirm={block} onClose={() => setBlocking(null)} />}
      {received && <ReceivedSheet look={received} onClose={() => setReceived(null)} />}
      {viewer && <ReactionViewer look={viewer} me={profile.pseudo} onReport={(l) => setReporting({ look: l, user: l.user, profileId: l.authorId })} current={reacted[viewer.id]} onReact={react} named={named} setNamed={changeNamed} onClose={() => setViewer(null)} />}
      <div className="toast" role="status" aria-live="polite" hidden={!notice}>{notice}</div>
    </div>
  );
}

function FeedStatus({ state, onRetry }) {
  if (state === "loading") return <section className="empty" aria-busy="true"><Logo size={56} /><h2>Chargement des looks…</h2></section>;
  return (
    <section className="empty">
      <h2>Les looks n’ont pas pu être chargés</h2>
      <p>Vérifie ta connexion et réessaie.</p>
      <button type="button" className="btn-primary" onClick={onRetry}>Réessayer</button>
    </section>
  );
}

/* ---------- Welcome ---------- */
function Welcome({ onStart, onSignIn, onDemo }) {
  return (
    <main className="welcome">
      <div className="welcome-hero">
        <img src={LOOKS[2].image} alt="" />
        <div className="welcome-fade" aria-hidden="true" />
      </div>
      <div className="welcome-brand">
        <Logo size={72} />
        <h1><Wordmark /></h1>
        <p className="welcome-slogan">Share • Ask • Style</p>
      </div>
      <div className="welcome-actions">
        <button type="button" className="btn-primary" onClick={onStart}>Commencer <ArrowRight size={19} aria-hidden="true" /></button>
        <button type="button" className="btn-outline" onClick={onSignIn}>Se connecter</button>
        <button type="button" className="btn-link" onClick={onDemo}>Découvrir la démo</button>
        <p className="welcome-foot">FitCheck est en test. Pour les 15 ans et plus.</p>
      </div>
    </main>
  );
}

function Chip({ on, onClick, icon: Icon, children, disabled }) {
  return (
    <button type="button" className={on ? "chip is-on" : "chip"} aria-pressed={on} onClick={onClick} disabled={disabled}>
      {Icon && <Icon size={16} aria-hidden="true" />}{children}
    </button>
  );
}

function OccIcon({ occasion }) {
  const I = OCC_ICON[occasion] || Shapes;
  return <I size={14} aria-hidden="true" />;
}

/* ---------- Discover ---------- */
function Discover({ looks, liked, onLike, onPass, saved, onSave, onOpen, notify }) {
  const [filter, setFilter] = useState("All");
  const [index, setIndex] = useState(0);
  const [dx, setDx] = useState(0);
  const start = useRef(null);

  const list = looks.filter((l) => filter === "All" || l.occasion === filter);
  const look = list[index];

  function choose(f) { setFilter(f); setIndex(0); }
  function decide(like) {
    if (like) onLike(look); else onPass(look);
    setIndex((i) => i + 1);
  }
  function down(e) {
    if (e.target.closest("button")) return; // the card's buttons keep their own click
    start.current = e.clientX;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }
  function move(e) { if (start.current !== null) setDx(e.clientX - start.current); }
  function up() {
    if (start.current === null) return;
    start.current = null;
    if (Math.abs(dx) > SWIPE_DISTANCE) decide(dx > 0);
    setDx(0);
  }

  return (
    <>
      <header className="top">
        <h1>Découvrir</h1>
        <div className="top-actions">
          <button type="button" className="ghost-icon" aria-label="Notifications" onClick={() => notify("Les notifications ne sont pas encore disponibles")}><Bell size={22} aria-hidden="true" /></button>
        </div>
      </header>
      <div className="chips scroll" role="group" aria-label="Occasion">
        {FILTERS.map((f) => <Chip key={f} on={filter === f} onClick={() => choose(f)}>{f === "All" ? "Pour toi" : OCC_FR[f]}</Chip>)}
      </div>

      {look ? (
        <article
          className="deck-card"
          aria-label={`Look de @${look.user}, ${index + 1} sur ${list.length}`}
          style={{ transform: `translateX(${dx}px) rotate(${dx / 24}deg)` }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        >
          <img src={look.image} alt={look.alt} draggable="false" />
          <div className="deck-shade" aria-hidden="true" />
          {dx > 30 && <span className="swipe-hint like" aria-hidden="true">J’AIME</span>}
          {dx < -30 && <span className="swipe-hint pass" aria-hidden="true">PASSER</span>}
          <span className="pill pill-time"><Clock size={14} aria-hidden="true" />{leftLabel(look)}</span>
          <span className="pill pill-count" aria-hidden="true">{index + 1}/{list.length}</span>
          <div className="deck-author">
            <span className="avatar" aria-hidden="true">{look.user[0].toUpperCase()}</span>
            <div>
              <p className="deck-user">@{look.user}{liked.includes(look.id) && <span className="liked-mark"> · aimé</span>}</p>
              <p className="deck-occ"><OccIcon occasion={look.occasion} />{OCC_FR[look.occasion] || look.occasion} · {look.kind}</p>
            </div>
          </div>
          <button type="button" className="add-btn" aria-label={`Enregistrer le look de @${look.user}`} aria-pressed={saved.includes(look.id)} onClick={() => onSave(look)}>
            {saved.includes(look.id) ? <Bookmark size={20} fill="currentColor" aria-hidden="true" /> : <Plus size={22} aria-hidden="true" />}
          </button>
          <div className="deck-actions">
            <button type="button" className="act act-pass" aria-label="Passer ce look" onClick={() => decide(false)}><X size={26} aria-hidden="true" /></button>
            <button type="button" className="act act-like" aria-label="J’aime ce look" onClick={() => decide(true)}><Heart size={30} fill="currentColor" aria-hidden="true" /></button>
            <button type="button" className="act act-react" aria-label={`Réagir au look de @${look.user}`} onClick={() => onOpen(look)}><Zap size={24} aria-hidden="true" /></button>
          </div>
        </article>
      ) : (
        <section className="empty">
          <Logo size={64} />
          <h2>{list.length ? "Tu as tout vu" : "Aucun look ici"}</h2>
          <p>{list.length ? "Les nouveaux looks arrivent quand les autres en publient." : "Essaie une autre occasion."}</p>
          {list.length > 0 && <button type="button" className="btn-primary" onClick={() => setIndex(0)}>Revoir les looks</button>}
        </section>
      )}
    </>
  );
}

/* ---------- Fil (Home): stories, then one look at a time (Passer / J'aime) ---------- */
function HomeFeed({ onReport, looks, hidden, onReview, cloud, liked, onLike, onPass, saved, onSave, onPerson, reacted, onReact, onOpen, go, notify }) {
  const [index, setIndex] = useState(0);
  const [dx, setDx] = useState(0);
  const start = useRef(null);
  const dragged = useRef(false); // a swipe must not also open the photo
  const stories = cloud
    ? [...new Map(looks.map((l) => [l.user, { user: l.user, kind: l.kind, image: null }])).values()]
    : STORIES;
  const look = looks[index];

  function decide(likeIt) {
    if (likeIt) onLike(look); else onPass(look);
    setIndex((i) => i + 1);
  }
  function down(e) {
    const btn = e.target.closest("button");
    if (btn && !btn.classList.contains("post-img")) return; // the photo itself can be swiped
    start.current = e.clientX;
    dragged.current = false;
  }
  function move(e) {
    if (start.current === null) return;
    const d = e.clientX - start.current;
    if (Math.abs(d) > 8 && !dragged.current) { dragged.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); }
    setDx(d);
  }
  function up() {
    if (start.current === null) return;
    start.current = null;
    if (Math.abs(dx) > SWIPE_DISTANCE) decide(dx > 0);
    setDx(0);
  }

  return (
    <>
      <header className="top">
        <h1 className="home-title"><Wordmark className="small" /></h1>
        <button type="button" className="soft-btn bell" aria-label="Notifications" onClick={() => notify("Les notifications ne sont pas encore disponibles")}><Bell size={22} aria-hidden="true" /></button>
      </header>
      <section aria-label="Stories" className="stories" tabIndex={0}>
        <ul>
          {stories.map((s) => (
            <li key={s.user}>
              <span className="story-ring">{s.image ? <img src={s.image} alt="" /> : <span className="story-face" aria-hidden="true">{s.user[0].toUpperCase()}</span>}</span>
              <span className="story-name"><span className="sr-only">@{s.user}, </span>{s.kind}</span>
            </li>
          ))}
          <li>
            <button type="button" className="story-btn" aria-label="Publier une story" onClick={() => go("Shoot")}>
              <span className="story-ring is-add"><Plus size={24} strokeWidth={1.6} aria-hidden="true" /></span>
            </button>
          </li>
        </ul>
      </section>
      {look ? (
        <>
          <article className="post" aria-label={`Look de @${look.user}, ${index + 1} sur ${looks.length}`}
            style={{ transform: `translateX(${dx}px) rotate(${dx / 30}deg)` }}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <div className="post-head">
              <button type="button" className="post-person" onClick={() => onPerson(look.user)} aria-label={`Voir le profil de @${look.user}`}>
                {look.avatar ? <img className="avatar small" src={look.avatar} alt="" /> : <span className="avatar small" aria-hidden="true">{look.user[0].toUpperCase()}</span>}
                <span className="post-who"><span className="post-user">@{look.user}{liked.includes(look.id) && <span className="liked-mark"> · aimé</span>}</span><span className="post-sub">{look.audience}</span></span>
              </button>
              <button type="button" className="soft-btn" aria-label={`Signaler le look de @${look.user}`} onClick={() => onReport({ look, user: look.user, profileId: look.authorId })}>
                <Flag size={19} aria-hidden="true" />
              </button>
              <button type="button" className="soft-btn save" aria-label={`Enregistrer le look de @${look.user}`} aria-pressed={saved.includes(look.id)} onClick={() => onSave(look)}>
                <Bookmark size={21} fill={saved.includes(look.id) ? "currentColor" : "none"} aria-hidden="true" />
              </button>
            </div>
            <button type="button" className="post-img" onClick={() => { if (!dragged.current) onOpen(look); dragged.current = false; }} aria-label={`Ouvrir le look de @${look.user} en plein écran`}>
              <img src={look.image} alt={look.alt} draggable="false" />
              <span className="post-scrim" aria-hidden="true" />
              {dx > 30 && <span className="swipe-hint like" aria-hidden="true">J’AIME</span>}
              {dx < -30 && <span className="swipe-hint pass" aria-hidden="true">PASSER</span>}
              <span className="occ-chip">{OCC_FR[look.occasion] || look.occasion}</span>
              <span className="time-pill"><b>{look.kind}</b><i aria-hidden="true" /><Clock size={13} aria-hidden="true" />{leftLabel(look)}</span>
            </button>
          </article>
          <div className="swipe-actions">
            <button type="button" className="sw-pass" onClick={() => decide(false)}><X size={22} aria-hidden="true" />Passer</button>
            <MoveHorizontal size={24} className="cue" aria-hidden="true" />
            <button type="button" className="sw-like" onClick={() => decide(true)}><Heart size={22} aria-hidden="true" />J’aime</button>
          </div>
          <div className="post-rx" role="group" aria-label={`Réagir au look de @${look.user}`}>
            {REACTIONS.map((r) => (
              <button key={r.key} type="button" className={reacted[look.id]?.key === r.key ? "is-on" : ""} aria-pressed={reacted[look.id]?.key === r.key} aria-label={r.label} onClick={() => onReact(look, r.key)}>
                <span aria-hidden="true">{r.emoji}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <section className="empty">
          <h2>{looks.length || hidden ? "Tu as tout vu" : "Aucun look pour l’instant"}</h2>
          <p>{looks.length || hidden ? "Les nouveaux looks arrivent quand ta Squad publie." : "Les looks de ta Squad et les looks publics apparaissent ici tant qu’ils sont visibles."}</p>
          {looks.length || hidden ? <button type="button" className="btn-primary" onClick={() => { setIndex(0); onReview(); }}>Revoir les looks</button>
            : <button type="button" className="btn-primary" onClick={() => go("Shoot")}>Publier un look</button>}
        </section>
      )}
    </>
  );
}

function HeadAvatar({ avatar, pseudo, size }) {
  return avatar
    ? <img className="head-avatar" src={avatar} alt="" style={{ width: size, height: size }} />
    : <span className="head-avatar" aria-hidden="true" style={{ width: size, height: size }}>{pseudo[0].toUpperCase()}</span>;
}

/* ---------- Publier (Shoot) ---------- */
function Publish({ cloud, avatar, pseudo, onBack, onPublish }) {
  const [hour] = useState(currentHour);
  const morningOpen = hour < 12;
  const [pick, setPick] = useState(0);
  const [occasion, setOccasion] = useState("");
  const [kind, setKind] = useState(morningOpen ? "Mstory" : "Dstory");
  const [audience, setAudience] = useState("Squad"); // never public without an explicit choice
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sample = SAMPLE_LOOKS[pick];

  async function submit() {
    if (busy) return;
    if (!occasion) { setError("Choisis une occasion."); return; }
    setBusy(true); setError("");
    const err = await onPublish({
      title: description.trim() || occasion + " look", description: description.trim(), occasion, kind, audience,
      image: sample.image, alt: sample.alt, hoursLeft: kind === "Mstory" ? 12 - hour : 24,
    });
    if (err) {
      setBusy(false); setError(err);
      if (/Mstory/.test(err)) setKind("Dstory");
    }
  }

  const formats = [
    { key: "Mstory", icon: Sun, note: morningOpen ? "Le matin · visible jusqu’à midi" : "Fermée l’après-midi · reviens demain matin", off: !morningOpen },
    { key: "Dstory", icon: Clock, note: "Visible pendant 24 h" },
  ];

  return (
    <>
      <header className="top pub-top">
        <button type="button" className="soft-btn back" aria-label="Retour" onClick={onBack}><ArrowLeft size={20} aria-hidden="true" /></button>
        <h1>Publier</h1>
        <HeadAvatar avatar={avatar} pseudo={pseudo} size={38} />
      </header>
      <div className="publish-photo">
        {cloud ? <img src={PENDING_PHOTO} alt="Photo pas encore partagée" /> : <img src={sample.image} alt={sample.alt} />}
        {!cloud && <button type="button" className="photo-edit" aria-label="Changer de photo (démo)" onClick={() => setPick((pick + 1) % SAMPLE_LOOKS.length)}><ImageIcon size={21} aria-hidden="true" /></button>}
      </div>
      {cloud && <p className="field-note">Les photos ne sont pas encore envoyées : ta story est enregistrée avec son occasion, son format, son audience et sa description.</p>}

      <label className="occ-field">
        <span className="sr-only">Occasion</span>
        <select value={occasion} onChange={(e) => { setOccasion(e.target.value); setError(""); }} aria-invalid={error === "Choisis une occasion." || undefined}>
          <option value="" disabled>C’est pour quelle occasion ?</option>
          {["School", "Beach", "Party", "Other"].map((o) => <option key={o} value={o}>{OCC_FR[o]}</option>)}
        </select>
        <ChevronDown size={18} aria-hidden="true" />
      </label>

      <div className="formats" role="radiogroup" aria-label="Format">
        {formats.map(({ key, icon: Icon, note, off }) => (
          <button key={key} type="button" role="radio" aria-checked={kind === key} disabled={off} className={kind === key ? "format is-on" : "format"} onClick={() => setKind(key)}>
            <span className="format-icon"><Icon size={20} aria-hidden="true" /></span>
            <span className="format-text"><b>{key}</b><small>{note}</small></span>
            <span className="radio" aria-hidden="true">{kind === key && <Check size={13} strokeWidth={3} />}</span>
          </button>
        ))}
      </div>

      <div className="audience" role="radiogroup" aria-label="Audience">
        {[["Squad", Users], ["Public", Globe]].map(([a, Icon]) => (
          <button key={a} type="button" role="radio" aria-checked={audience === a} className={audience === a ? "is-on" : ""} onClick={() => setAudience(a)}>
            <Icon size={20} aria-hidden="true" />{a}
          </button>
        ))}
      </div>

      <label className="sr-only" htmlFor="pub-desc">Description (facultative)</label>
      <input id="pub-desc" className="text-input" maxLength={100} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (facultative), ex. hoodie crème" aria-describedby="pub-desc-hint" />
      <p className="sr-only" id="pub-desc-hint">Aide les personnes qui utilisent un lecteur d’écran. Pas de nom, d’école ni d’adresse.</p>

      <p className="form-error light" role="alert">{error}</p>
      <button type="button" className="btn-primary publish-btn" onClick={submit} disabled={busy} aria-busy={busy || undefined}>
        {busy ? "Publication…" : "Publier"}
      </button>
    </>
  );
}

/* ---------- Mes Looks (Collections) ---------- */
function MyLooks({ myLooks, savedLooks, allLooks, collections, onCreate, onRename, avatar, pseudo }) {
  const [open, setOpen] = useState(null);
  const [creating, setCreating] = useState(false);
  const albums = [...ALBUMS, { key: "Saved", name: "Enregistrés" }, ...collections.map((c) => ({ key: c.id, name: c.name, custom: true }))];
  const looksOf = (key) => {
    if (key === "Saved") return savedLooks;
    const col = collections.find((c) => c.id === key);
    if (col) return [...allLooks, ...myLooks].filter((l) => col.looks.includes(l.id));
    return myLooks.filter((l) => l.occasion === key);
  };

  if (open) {
    const album = albums.find((a) => a.key === open);
    const looks = looksOf(open);
    return (
      <>
        <header className="top">
          <button type="button" className="soft-btn back" aria-label="Retour à Mes Looks" onClick={() => setOpen(null)}><ArrowLeft size={20} aria-hidden="true" /></button>
          <h1 className="title-left">{album.name}</h1>
        </header>
        {album.custom && <NameForm key={album.key} label="Renommer la collection" initial={album.name} submitLabel="Renommer" onSubmit={(n) => onRename(album.key, n)} />}
        {looks.length
          ? <ul className="grid-2">{looks.map((l) => <li key={l.id} className="tile"><img src={l.image} alt={l.alt} />{l.user && <span className="tile-name">@{l.user}</span>}</li>)}</ul>
          : <section className="empty"><h2>Rien ici pour l’instant</h2><p>{open === "Saved" || album.custom ? "Touche le signet d’un look sur Fil pour l’ajouter ici." : "Publie un look avec cette occasion pour remplir cet album."}</p></section>}
      </>
    );
  }

  return (
    <>
      <header className="top">
        <h1>Mes Looks</h1>
        <HeadAvatar avatar={avatar} pseudo={pseudo} size={42} />
      </header>
      {creating
        ? <NameForm label="Nom de la nouvelle collection" initial="" submitLabel="Créer" onCancel={() => setCreating(false)} onSubmit={async (n) => { const r = await onCreate(n); if (!r.error) setCreating(false); return r.error || ""; }} />
        : <button type="button" className="new-collection" aria-expanded={false} onClick={() => setCreating(true)}>+ Nouvelle collection</button>}
      <ul className="albums">
        {albums.map((a) => {
          const looks = looksOf(a.key);
          return (
            <li key={a.key} className={a.wide ? "album wide" : "album"}>
              <button type="button" className="album-open" onClick={() => setOpen(a.key)} aria-label={`${a.name}, ${looks.length} ${looks.length === 1 ? "look" : "looks"}`}>
                <span className="album-thumb">{looks[0] ? <img src={looks[0].image} alt="" /> : <span className="album-empty" />}</span>
                <span className="album-name">{a.name}<ChevronRight size={17} aria-hidden="true" /></span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/* Name field for creating or renaming a collection: the error is tied to the field. */
function NameForm({ label, initial, submitLabel, onSubmit, onCancel }) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const id = "nf" + useId().replace(/:/g, "");
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const err = await onSubmit(name);
    setBusy(false);
    setError(err);
    if (err) document.getElementById(id)?.focus();
    else if (!initial) setName("");
  }
  return (
    <form className="name-form" onSubmit={submit} noValidate>
      <label htmlFor={id} className="field-name">{label}</label>
      <div className="pw-row">
        <input id={id} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoFocus={!initial} aria-invalid={!!error || undefined} aria-describedby={error ? id + "-err" : id + "-hint"} />
        <button type="submit" className="btn-small" aria-busy={busy || undefined}>{submitLabel}</button>
      </div>
      {error ? <p className="field-error light" id={id + "-err"}>{error}</p> : <p className="field-note" id={id + "-hint"}>1 à 30 caractères. Tes collections sont privées.</p>}
      {onCancel && <button type="button" className="btn-link dark" onClick={onCancel}>Annuler</button>}
    </form>
  );
}

/* Add a look to "Enregistrés" and/or private collections (phase 24). */
function SaveSheet({ look, saved, collections, onSaved, onToggle, onCreate, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    d.showModal?.();
    const cancel = (e) => { e.preventDefault(); onClose(); };
    d.addEventListener("cancel", cancel);
    return () => d.removeEventListener("cancel", cancel);
  }, [onClose]);
  return (
    <dialog ref={ref} className="sheet" aria-labelledby="sheet-title">
      <div className="sheet-head">
        <h2 id="sheet-title">Ajouter le look de @{look.user}</h2>
        <button type="button" className="soft-btn" aria-label="Fermer" onClick={onClose}><X size={20} aria-hidden="true" /></button>
      </div>
      <ul className="sheet-list">
        <li><label className="check light"><input type="checkbox" checked={saved} onChange={onSaved} />Enregistrés</label></li>
        {collections.map((c) => (
          <li key={c.id}><label className="check light"><input type="checkbox" checked={c.looks.includes(look.id)} onChange={() => onToggle(c.id)} />{c.name}</label></li>
        ))}
      </ul>
      <NameForm label="Ou dans une nouvelle collection" initial="" submitLabel="Créer" onSubmit={async (n) => (await onCreate(n)).error || ""} />
    </dialog>
  );
}

/* Someone else's profile (phase 26): pseudo and the looks you are allowed to see. No counters, no follow button. */
function PersonProfile({ user, looks, onBack, onOpen, cloud, squad, onSquad, onReport, onBlock }) {
  const avatar = looks.find((l) => l.avatar)?.avatar;
  const authorId = looks.find((l) => l.authorId)?.authorId;
  const inSquad = cloud && authorId && squad.some((m) => m.id === authorId);
  return (
    <div className="profile">
      <header className="top">
        <button type="button" className="soft-btn back" aria-label="Retour" onClick={onBack}><ArrowLeft size={20} aria-hidden="true" /></button>
        <span className="spacer" />
      </header>
      <section className="profile-id">
        <span className="profile-photo">{avatar ? <img src={avatar} alt="" /> : <span className="profile-initial" aria-hidden="true">{user[0].toUpperCase()}</span>}</span>
        <h1>@{user}</h1>
        <p className="profile-bio">Tu vois ses looks publics, et ses looks Squad si cette personne t’a mis·e dans sa Squad.</p>
        {cloud && authorId && <button type="button" className="btn-edit" aria-pressed={inSquad} onClick={() => onSquad({ id: authorId, pseudo: user })}>{inSquad ? "Retirer de ma Squad" : "Ajouter à ma Squad"}</button>}
        {cloud && authorId && <p className="field-note">{inSquad ? `@${user} voit tes stories Squad.` : `Si tu l’ajoutes, @${user} verra tes stories Squad. Cette personne n’est pas prévenue.`}</p>}
        {(!cloud || authorId) && (
          <div className="person-safety">
            <button type="button" className="btn-link dark" onClick={() => onReport({ user, profileId: authorId })}>Signaler ce profil</button>
            <button type="button" className="btn-link dark" onClick={() => onBlock({ user, profileId: authorId })}>Bloquer @{user}</button>
          </div>
        )}
      </section>
      <h2 className="field-label">Ses looks visibles en ce moment</h2>
      {looks.length
        ? <ul className="grid-3">{looks.map((l) => <li key={l.id}><button type="button" className="tile-btn" onClick={() => onOpen(l)} aria-label={`Ouvrir le look de @${user} en plein écran`}><img src={l.image} alt={l.alt} /></button><span className="pill pill-light small-pill">{l.kind}</span></li>)}</ul>
        : <section className="empty"><h2>Aucun look visible</h2><p>Ses stories ont expiré, ou elles sont réservées à sa Squad.</p></section>}
    </div>
  );
}

/* ---------- Profile ---------- */
function Profile({ profile, myLooks, savedCount, onBio, cloud, onLogOut, onEndDemo, onReceived, squad, onSquad, blocked, onUnblock }) {
  const [tab, setTab] = useState("Looks");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile.bio);
  const [settings, setSettings] = useState(false);
  const stories = myLooks.filter((l) => l.story);
  const cover = cloud ? null : ME_PHOTO;

  async function saveBioForm(e) {
    e.preventDefault();
    const value = draft.trim().slice(0, 60);
    if (await onBio(value)) setEditing(false);
  }

  return (
    <div className="profile">
      <header className="top profile-top">
        <span className="spacer" />
        <button type="button" className="ghost-icon" aria-label="Réglages" aria-expanded={settings} aria-controls="account-panel" onClick={() => setSettings(!settings)}><Settings size={22} aria-hidden="true" /></button>
      </header>
      {settings && (cloud ? <AccountPanel profile={profile} onLogOut={onLogOut} squad={squad} onSquad={onSquad} blocked={blocked} onUnblock={onUnblock} /> : (
        <section className="account" id="account-panel" aria-labelledby="account-title">
          <h2 id="account-title">Mode démo</h2>
          <p className="muted">Tout est fictif ici, et rien n’est enregistré.</p>
          <BlockedList blocked={blocked} onUnblock={onUnblock} />
          <button type="button" className="btn-edit" onClick={onEndDemo}>Quitter la démo</button>
        </section>
      ))}
      <section className="profile-id">
        <span className="profile-photo">{cover ? <img src={cover} alt="" /> : <span className="profile-initial" aria-hidden="true">{profile.pseudo[0].toUpperCase()}</span>}</span>
        <h1>{profile.pseudo}</h1>
        {editing ? (
          <form className="bio-form" onSubmit={saveBioForm}>
            <label className="sr-only" htmlFor="bio">Bio</label>
            <input id="bio" value={draft} maxLength={60} onChange={(e) => setDraft(e.target.value)} autoFocus />
            <button type="submit" className="btn-small">Enregistrer</button>
          </form>
        ) : <p className="profile-bio">{profile.bio || "Pas encore de bio"}</p>}
        <dl className="stats">
          <div><dt>Looks</dt><dd>{myLooks.length}</dd></div>
          {profile.followers !== null && <div><dt>Abonnés</dt><dd>{profile.followers}</dd></div>}
          {profile.following !== null && <div><dt>Abonnements</dt><dd>{profile.following}</dd></div>}
        </dl>
        {!editing && <button type="button" className="btn-edit" onClick={() => { setDraft(profile.bio); setEditing(true); }}>Modifier le profil</button>}
      </section>
      <div className="tabs" role="tablist" aria-label="Contenu du profil">
        {["Looks", "Collections", "Stories"].map((t) => (
          <button key={t} type="button" role="tab" id={"tab-" + t} aria-controls="profile-panel" aria-selected={tab === t} className={tab === t ? "is-on" : ""} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>
      <div id="profile-panel" role="tabpanel" aria-labelledby={"tab-" + tab}>
        {tab === "Looks" && (myLooks.length
          ? <ul className="grid-3">{myLooks.map((l) => <li key={l.id}><img src={l.image} alt={l.alt} /></li>)}</ul>
          : <section className="empty"><h2>Pas encore de look</h2><p>Tes looks publiés s’affichent ici.</p></section>)}
        {tab === "Collections" && (
          <ul className="list">
            {ALBUMS.map((a) => <li key={a.key}><span>{a.name}</span><span>{myLooks.filter((l) => l.occasion === a.key).length} looks</span></li>)}
            <li><span>Enregistrés</span><span>{savedCount} looks</span></li>
          </ul>
        )}
        {tab === "Stories" && (stories.length
          ? <ul className="grid-3">{stories.map((l) => <li key={l.id}>{cloud
              ? <button type="button" className="tile-btn" onClick={() => onReceived(l)} aria-label={`Réactions reçues sur ta ${l.kind} ${OCC_FR[l.occasion] || ""}`}><img src={l.image} alt="" /></button>
              : <img src={l.image} alt={l.alt} />}<span className="pill pill-light small-pill">{l.kind} · {l.hoursLeft} h</span></li>)}</ul>
          : <section className="empty"><h2>Aucune story en ce moment</h2><p>Tes Mstory et Dstory s’affichent ici jusqu’à leur fin.</p></section>)}
      </div>
    </div>
  );
}

/* Signed in: account facts, optional password (D23), sign out. */
function AccountPanel({ profile, onLogOut, squad, onSquad, blocked, onUnblock }) {
  const [pw, setPw] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (pw.length < 10) { setError("10 caractères minimum."); setMsg(""); return; }
    setBusy(true); setError("");
    try { await setPassword(pw); setPw(""); setMsg("Mot de passe enregistré. Tu peux toujours te connecter avec un lien par e-mail."); }
    catch (err) {
      setError(err.code === "weak_password" ? "Mot de passe trop faible : allonge-le ou mélange lettres, chiffres et signes."
        : err.code === "same_password" ? "C’est déjà ton mot de passe." : err.code === "network" ? "Pas de connexion : rien n’a changé." : "Le mot de passe n’a pas pu être enregistré.");
    }
    setBusy(false);
  }

  return (
    <section className="account" id="account-panel" aria-labelledby="account-title">
      <h2 id="account-title">Mon compte</h2>
      <dl className="facts">
        <div><dt>E-mail</dt><dd>{profile.email} <span className="muted">· visible par toi seulement</span></dd></div>
        <div><dt>Tranche d’âge</dt><dd>{profile.ageBand === "18+" ? "18 ans et plus" : "15 à 17 ans"} <span className="muted">· visible par toi seulement</span></dd></div>
      </dl>
      <p className="muted">Enregistré sur le serveur (en Europe) : ton compte, ta bio, tes stories (format, audience, occasion, description), tes J’aime et Passer, tes réactions, tes looks enregistrés, tes collections et ta Squad. Pas envoyé : les photos.</p>
      <h3 className="field-name" id="squad-title">Ma Squad</h3>
      <p className="field-note">Les personnes de ta Squad voient tes stories « Squad ». Elles ne sont pas prévenues quand tu les ajoutes ou les retires. Pour protéger les mineurs, les stories Squad ne sont partagées qu’entre personnes de la même tranche d’âge (15-17 ans ou 18 ans et plus). Pour ajouter quelqu’un, ouvre son profil depuis un de ses looks.</p>
      {squad.length
        ? <ul className="list squad-list" aria-labelledby="squad-title">{squad.map((m) => <li key={m.id}><span>@{m.pseudo}</span><button type="button" className="btn-small" aria-label={`Retirer @${m.pseudo} de ta Squad`} onClick={() => onSquad(m)}>Retirer</button></li>)}</ul>
        : <p className="field-note">Ta Squad est vide : tes stories Squad ne sont visibles que par toi.</p>}
      <BlockedList blocked={blocked} onUnblock={onUnblock} />
      <form className="pw-form" onSubmit={submit} noValidate>
        <label htmlFor="pw-new" className="field-name">Mot de passe <span className="optional">(facultatif)</span></label>
        <div className="pw-row">
          <input id="pw-new" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} aria-invalid={!!error || undefined} aria-describedby={"pw-hint" + (error ? " pw-err" : "")} />
          <button type="submit" className="btn-small" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
        </div>
        <p className="field-note" id="pw-hint">Pour te connecter sans attendre d’e-mail. 10 caractères minimum.</p>
        {error && <p className="field-error light" id="pw-err">{error}</p>}
        <p className="field-note" aria-live="polite">{msg}</p>
      </form>
      <button type="button" className="btn-edit" disabled={leaving} onClick={() => { setLeaving(true); onLogOut(); }}>{leaving ? "Déconnexion…" : "Se déconnecter"}</button>
    </section>
  );
}

/* ---------- Reactions: the look full screen ---------- */
function ReactionViewer({ onReport, look, me, current, onReact, named, setNamed, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const d = ref.current;
    d.showModal?.();
    const cancel = (e) => { e.preventDefault(); onClose(); };
    d.addEventListener("cancel", cancel);
    return () => d.removeEventListener("cancel", cancel);
  }, [onClose]);

  return (
    <dialog ref={ref} className="viewer" aria-label={`Réagir au look de @${look.user}`}>
      <img src={look.image} alt={look.alt} className="viewer-img" />
      <div className="viewer-shade" aria-hidden="true" />
      <button type="button" className="viewer-close" aria-label="Fermer" onClick={onClose}><X size={24} aria-hidden="true" /></button>
      <button type="button" className="viewer-close viewer-report" aria-label={`Signaler le look de @${look.user}`} onClick={() => onReport(look)}><Flag size={20} aria-hidden="true" /></button>
      <div className="viewer-author">
        <span className="avatar small" aria-hidden="true">{look.user[0].toUpperCase()}</span>
        <div><p className="deck-user">@{look.user}</p><p className="deck-occ"><OccIcon occasion={look.occasion} />{OCC_FR[look.occasion] || look.occasion} · {leftLabel(look)}</p></div>
      </div>
      <div className="rx-rail" role="group" aria-label="Réactions : une par look, touche à nouveau pour retirer">
        {REACTIONS.map((r) => (
          <button key={r.key} type="button" className={current?.key === r.key ? "rx is-on" : "rx"} aria-pressed={current?.key === r.key} aria-label={r.label} onClick={() => onReact(look, r.key, named)}>
            <span aria-hidden="true">{r.emoji}</span>
          </button>
        ))}
      </div>
      <div className="identity">
        <span id="identity-label">Réagir avec ton identité ?</span>
        <button type="button" role="switch" aria-checked={named} aria-labelledby="identity-label" className="switch" onClick={() => setNamed(!named)}><span /></button>
      </div>
      <p className="identity-note">{named ? `@${look.user} voit que ${me} a réagi.` : `@${look.user} voit la réaction, pas ton nom.`}</p>
    </dialog>
  );
}

/* Phase 38, for the author: how many reactions of each kind, and the pseudos of the people who chose to show it.
   Never who passed, never a ranking. */
function ReceivedSheet({ look, onClose }) {
  const ref = useRef(null);
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const d = ref.current;
    d.showModal?.();
    const cancel = (e) => { e.preventDefault(); onClose(); };
    d.addEventListener("cancel", cancel);
    fetchReceivedReactions(look.id).then(setRows, () => setFailed(true));
    return () => d.removeEventListener("cancel", cancel);
  }, [look.id, onClose]);
  const named = rows ? rows.filter((r) => r.pseudo) : [];
  return (
    <dialog ref={ref} className="sheet" aria-labelledby="received-title">
      <div className="sheet-head">
        <h2 id="received-title">Réactions sur ta {look.kind}</h2>
        <button type="button" className="soft-btn" aria-label="Fermer" onClick={onClose}><X size={20} aria-hidden="true" /></button>
      </div>
      {failed ? <p className="field-note">Les réactions n’ont pas pu être chargées. Réessaie plus tard.</p>
        : !rows ? <p className="field-note" aria-busy="true">Chargement…</p>
        : !rows.length ? <p className="field-note">Pas encore de réaction.</p>
        : <>
          <ul className="list">
            {REACTIONS.map((r) => <li key={r.key}><span><span aria-hidden="true">{r.emoji} </span>{r.label}</span><span>{rows.filter((x) => x.kind === r.key).length}</span></li>)}
          </ul>
          {named.length > 0 && <p className="field-note">Ont choisi de montrer leur nom : {named.map((r) => "@" + r.pseudo).join(", ")}.</p>}
          <p className="field-note">Les autres réactions sont anonymes. Personne ne voit qui a passé ton look.</p>
        </>}
    </dialog>
  );
}

/* ---------- Phase 41: report a look or a profile ---------- */
const REPORT_REASONS = [
  { key: "sexual", label: "Contenu sexuel ou nudité" },
  { key: "harassment", label: "Harcèlement ou moquerie" },
  { key: "hate", label: "Haine ou discrimination" },
  { key: "violence", label: "Violence ou menace" },
  { key: "danger", label: "Quelqu’un est en danger (détresse, automutilation)" },
  { key: "spam", label: "Spam ou arnaque" },
  { key: "impersonation", label: "Faux compte ou usurpation" },
  { key: "other", label: "Autre chose" },
];

function ReportSheet({ target, demo, onSend, onBlock, onClose }) {
  const ref = useRef(null);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [alsoBlock, setAlsoBlock] = useState(false);
  useEffect(() => {
    const d = ref.current;
    d.showModal?.();
    const cancel = (e) => { e.preventDefault(); onClose(); };
    d.addEventListener("cancel", cancel);
    return () => d.removeEventListener("cancel", cancel);
  }, [onClose]);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (!reason) { setError("Choisis une raison."); ref.current.querySelector("input[type=radio]")?.focus(); return; }
    setBusy(true); setError("");
    let err = await onSend(target, reason, details.trim());
    if (!err && alsoBlock) err = await onBlock(target);
    setBusy(false);
    if (err) setError(err);
  }
  const what = target.look ? `le look de @${target.user}` : `le profil de @${target.user}`;
  return (
    <dialog ref={ref} className="sheet report-sheet" aria-labelledby="report-title">
      <div className="sheet-head">
        <h2 id="report-title">Signaler {what}</h2>
        <button type="button" className="soft-btn" aria-label="Fermer" onClick={onClose}><X size={20} aria-hidden="true" /></button>
      </div>
      <form onSubmit={submit} noValidate>
        <fieldset className="report-reasons" aria-describedby={error ? "report-err" : undefined}>
          <legend className="field-name">Pourquoi ?</legend>
          {REPORT_REASONS.map((r) => (
            <label key={r.key} className="check light"><input type="radio" name="report-reason" value={r.key} checked={reason === r.key} onChange={() => { setReason(r.key); setError(""); }} />{r.label}</label>
          ))}
        </fieldset>
        {reason === "danger" && (
          <p className="report-help" role="note"><b>Si quelqu’un est en danger maintenant, appelle le 112.</b> Pour parler à quelqu’un : 3114 (prévention du suicide, 24 h/24, gratuit). Harcèlement en ligne : 3018. Enfant ou ado en danger : 119.</p>
        )}
        <label htmlFor="report-details" className="field-name">Précisions <span className="optional">(facultatif)</span></label>
        <textarea id="report-details" className="report-details" rows={3} maxLength={300} value={details} onChange={(e) => setDetails(e.target.value)} aria-describedby="report-count" />
        <p className="field-note" id="report-count">{details.length}/300 · N’écris pas d’informations personnelles (adresse, téléphone).</p>
        {error && <p className="field-error light" id="report-err" role="alert">{error}</p>}
        <p className="field-note">@{target.user} ne saura pas qui a signalé. {demo ? "Démo : rien n’est envoyé." : "Pendant ce prototype, l’équipe de modération n’est pas encore en place : ton signalement est enregistré, sans délai de traitement garanti."}</p>
        {reason !== "danger" && <p className="field-note">Danger immédiat : 112. Harcèlement en ligne : 3018.</p>}
        {(demo || target.profileId) && <label className="check light"><input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} />Bloquer aussi @{target.user}</label>}
        <button type="submit" className="btn-primary" aria-busy={busy || undefined}>{busy ? "Envoi…" : "Envoyer le signalement"}</button>
      </form>
    </dialog>
  );
}

/* ---------- Phase 42: block ---------- */
function BlockSheet({ target, onConfirm, onClose }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const d = ref.current;
    d.showModal?.();
    const cancel = (e) => { e.preventDefault(); onClose(); };
    d.addEventListener("cancel", cancel);
    return () => d.removeEventListener("cancel", cancel);
  }, [onClose]);
  async function confirm() {
    if (busy) return;
    setBusy(true);
    const err = await onConfirm(target);
    setBusy(false);
    setError(err);
  }
  return (
    <dialog ref={ref} className="sheet" aria-labelledby="block-title" aria-describedby="block-what">
      <div className="sheet-head">
        <h2 id="block-title">Bloquer @{target.user} ?</h2>
        <button type="button" className="soft-btn" aria-label="Fermer" onClick={onClose}><X size={20} aria-hidden="true" /></button>
      </div>
      <ul className="block-what" id="block-what">
        <li>@{target.user} ne verra plus tes looks et ne pourra plus y réagir.</li>
        <li>Tu ne verras plus les siens.</li>
        <li>Vous sortez de la Squad l’un de l’autre, et vos réactions entre vous sont retirées.</li>
        <li>Cette personne n’est pas prévenue, mais elle peut remarquer que tes looks ont disparu.</li>
        <li>Tu peux débloquer dans Profil → Réglages.</li>
      </ul>
      <p className="field-note">Si tu te sens en danger ou harcelé·e, signale aussi le profil et parles-en à un adulte de confiance. Danger immédiat : 112. Harcèlement en ligne : 3018.</p>
      {error && <p className="field-error light" role="alert">{error}</p>}
      <div className="block-actions">
        <button type="button" className="btn-primary" aria-busy={busy || undefined} onClick={confirm}>{busy ? "Blocage…" : "Bloquer"}</button>
        <button type="button" className="btn-link dark" onClick={onClose}>Annuler</button>
      </div>
    </dialog>
  );
}

function BlockedList({ blocked, onUnblock }) {
  return (
    <>
      <h3 className="field-name" id="blocked-title">Comptes bloqués</h3>
      {blocked.length
        ? <ul className="list squad-list" aria-labelledby="blocked-title">{blocked.map((b) => <li key={b.id}><span>@{b.pseudo}</span><button type="button" className="btn-small" aria-label={`Débloquer @${b.pseudo}`} onClick={() => onUnblock(b)}>Débloquer</button></li>)}</ul>
        : <p className="field-note">Tu n’as bloqué personne.</p>}
    </>
  );
}
