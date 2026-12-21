import { useEffect, useRef, useState } from "react";
import {
  Home, Sparkle, SquarePlus, User, X, Heart, Zap, Plus, Search, Bell, Settings,
  ArrowLeft, ArrowRight, Clock, GraduationCap, Sun, PartyPopper, Shapes, Users, Globe,
  Bookmark, Repeat, ChevronRight, ChevronDown, ImageIcon, MoveHorizontal, Check,
} from "lucide-react";
import Logo, { Wordmark } from "./Logo";
import { LOOKS, STORIES, REACTIONS, SAMPLE_LOOKS, MY_LOOKS, ME, ME_PHOTO } from "./data";
import { SignIn, SignUp, CheckEmail } from "./Auth";
import {
  initialMode, startNotice, setOnSessionExpired, enterDemo, leaveDemo, signOut, fetchMe, fetchStories, publishStory,
  saveBio, saveShowName, setPassword, toLook, TO_SERVER_OCCASION, PENDING_PHOTO,
} from "./cloud";
import "./index.css";

const NAV = [
  { name: "Home", label: "Fil", icon: Home },
  { name: "Discover", label: "Découvrir", icon: Sparkle },
  { name: "Shoot", label: "Publier", icon: SquarePlus },
  { name: "Collections", label: "Looks", icon: Bookmark },
  { name: "Profile", label: "Profil", icon: User },
];
const FILTERS = ["For You", "School", "Beach", "Party"];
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
  const [reacted, setReacted] = useState({}); // { lookId: { key, named } }
  const [demoLooks, setDemoLooks] = useState(MY_LOOKS);
  const [demoBio, setDemoBio] = useState(ME.bio);
  const [viewer, setViewer] = useState(null);  // look shown full screen for reactions
  const [named, setNamed] = useState(true);    // react with your identity (last choice is kept)
  const [notice, setNotice] = useState(startNotice.toast || "");
  const timer = useRef(0);

  function notify(message) {
    setNotice(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(""), 2600);
  }
  function go(name) { setScreen(name); window.scrollTo(0, 0); }

  /* Signed in: my account, then the stories the server lets me see. */
  async function loadFeed() {
    setFeed((f) => (f === "ready" && cloudLooks.length ? f : "loading"));
    try {
      const [account, rows] = await Promise.all([me ? Promise.resolve(me) : fetchMe(), fetchStories()]);
      setMe(account);
      if (!me) setNamed(account.showName);
      setCloudLooks(rows.map((r) => toLook(r, account.id)));
      setFeed("ready");
      return account;
    } catch (err) {
      if (err.code !== "session_expired") setFeed("error");
      return null;
    }
  }
  function cloudStart(message) {
    setMode("cloud"); setMe(null); setCloudLooks([]); setFeed("loading"); go("Home");
    (async () => {
      const [account, rows] = await Promise.all([fetchMe(), fetchStories()]).catch((err) => { if (err.code !== "session_expired") setFeed("error"); return [null, null]; });
      if (!account) return;
      setMe(account); setNamed(account.showName);
      setCloudLooks(rows.map((r) => toLook(r, account.id))); setFeed("ready");
      if (message) notify(message + " · " + account.pseudo);
    })();
  }
  const started = useRef(false);
  useEffect(() => {
    setOnSessionExpired(() => {
      setMode("guest"); setMe(null); setViewer(null);
      setLoginNotice("Your session has expired. Sign in again.");
      go("SignIn");
    });
    if (!started.current && initialMode() === "cloud") { started.current = true; cloudStart(startNotice.toast || ""); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function startDemo() { enterDemo(); setMode("demo"); go("Home"); notify("Demo: fictional data only, nothing is sent"); }
  function endDemo() { leaveDemo(); setMode("guest"); setDemoLooks(MY_LOOKS); setSaved([]); setLiked([]); setReacted({}); go("Welcome"); }
  async function logOut() { await signOut(); setMode("guest"); setMe(null); setCloudLooks([]); setSaved([]); setLiked([]); setReacted({}); go("Welcome"); notify("You are signed out on this device"); }

  function like(look) {
    setLiked((old) => (old.includes(look.id) ? old : [...old, look.id]));
    notify(`Tu aimes le look de @${look.user}`);
  }
  function toggleSave(look) {
    const isSaved = saved.includes(look.id);
    setSaved((old) => (isSaved ? old.filter((id) => id !== look.id) : [...old, look.id]));
    notify(isSaved ? "Retiré des Enregistrés" : "Ajouté aux Enregistrés");
  }
  function react(look, key, asNamed) {
    const same = reacted[look.id]?.key === key;
    setReacted((old) => ({ ...old, [look.id]: same ? null : { key, named: asNamed } }));
    const r = REACTIONS.find((x) => x.key === key);
    notify(same ? "Réaction retirée" : `${r.emoji} envoyé${asNamed ? "" : " sans ton nom"}`);
  }
  function changeNamed(value) {
    setNamed(value);
    if (mode === "cloud" && me) saveShowName(me.id, value).catch(() => notify("Your choice could not be saved on the server"));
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
      return err.code === "mstory_closed" ? "Mstory closes at noon: choose Dstory. Nothing was published."
        : err.code === "network" ? "No connection: your story is not published. Your draft is kept, try again."
        : err.code === "too_many" ? "You already published 10 stories in 24 h. Try again later."
        : "The story could not be published. Try again in a moment.";
    }
  }
  async function updateBio(value) {
    if (mode !== "cloud") { setDemoBio(value); notify("Profile updated"); return true; }
    try { await saveBio(me.id, value); setMe({ ...me, bio: value }); notify("Profile updated"); return true; }
    catch { notify("Your bio could not be saved. Try again."); return false; }
  }

  /* ---------- Not signed in: welcome and account screens only (no member content). ---------- */
  if (mode === "guest") {
    if (screen === "SignIn") return <SignIn notice={loginNotice} onBack={() => go("Welcome")} onSignUp={() => go("SignUp")} onSignedIn={(m) => { setLoginNotice(""); cloudStart(m); }} onSent={(x) => { setSent(x); setLoginNotice(""); go("CheckEmail"); }} />;
    if (screen === "SignUp") return <SignUp onBack={() => go("Welcome")} onSignIn={() => go("SignIn")} onDemo={startDemo} onSent={(x) => { setSent(x); go("CheckEmail"); }} />;
    if (screen === "CheckEmail" && sent) return <CheckEmail sent={sent} onBack={() => go(sent.kind === "signup" ? "SignUp" : "SignIn")} onResent={() => setSent({ ...sent, at: Date.now() })} />;
    return <><Welcome onStart={() => go("SignUp")} onSignIn={() => go("SignIn")} onDemo={startDemo} /><div className="toast" role="status" aria-live="polite" hidden={!notice}>{notice}</div></>;
  }

  const cloud = mode === "cloud";
  const others = cloud ? cloudLooks.filter((l) => !l.mine) : LOOKS;
  const mine = cloud ? cloudLooks.filter((l) => l.mine) : demoLooks;
  const profile = cloud
    ? { pseudo: me ? me.pseudo : "…", bio: me ? me.bio : "", email: me && me.email, ageBand: me && me.ageBand, followers: null, following: null }
    : { pseudo: ME.pseudo, bio: demoBio, followers: ME.followers, following: ME.following };
  const status = cloud && feed !== "ready" ? <FeedStatus state={feed} onRetry={loadFeed} /> : null;

  return (
    <div className="shell">
      <main className="screen">
        {!cloud && <p className="mode-badge">Demo · fictional data</p>}
        {screen === "Home" && (status || <HomeFeed looks={others} cloud={cloud} liked={liked} onLike={like} saved={saved} onSave={toggleSave} reacted={reacted} onReact={(look, key) => react(look, key, named)} onOpen={setViewer} go={go} notify={notify} />)}
        {screen === "Discover" && (status || <Discover looks={others} liked={liked} onLike={like} saved={saved} onSave={toggleSave} onOpen={setViewer} notify={notify} />)}
        {screen === "Shoot" && <Publish cloud={cloud} avatar={cloud ? null : ME_PHOTO} pseudo={profile.pseudo} onBack={() => go("Home")} onPublish={publish} />}
        {screen === "Collections" && <MyLooks myLooks={mine} savedLooks={others.filter((l) => saved.includes(l.id))} avatar={cloud ? null : ME_PHOTO} pseudo={profile.pseudo} notify={notify} />}
        {screen === "Profile" && (
          <Profile profile={profile} myLooks={mine} savedCount={saved.length} onBio={updateBio} cloud={cloud} onLogOut={logOut} onEndDemo={endDemo} />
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

      {viewer && <ReactionViewer look={viewer} me={profile.pseudo} current={reacted[viewer.id]} onReact={react} named={named} setNamed={changeNamed} onClose={() => setViewer(null)} />}
      <div className="toast" role="status" aria-live="polite" hidden={!notice}>{notice}</div>
    </div>
  );
}

function FeedStatus({ state, onRetry }) {
  if (state === "loading") return <section className="empty" aria-busy="true"><Logo size={56} /><h2>Loading looks…</h2></section>;
  return (
    <section className="empty">
      <h2>Looks could not be loaded</h2>
      <p>Check your connection and try again.</p>
      <button type="button" className="btn-primary" onClick={onRetry}>Try again</button>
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
        <p className="welcome-slogan">Your Style. Your Community.</p>
      </div>
      <div className="welcome-actions">
        <button type="button" className="btn-primary" onClick={onStart}>Get Started <ArrowRight size={19} aria-hidden="true" /></button>
        <button type="button" className="btn-outline" onClick={onSignIn}>Sign In</button>
        <button type="button" className="btn-link" onClick={onDemo}>Explore the demo</button>
        <p className="welcome-foot">FitCheck is in test. For people aged 15 and over.</p>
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
function Discover({ looks, liked, onLike, saved, onSave, onOpen, notify }) {
  const [filter, setFilter] = useState("For You");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [index, setIndex] = useState(0);
  const [dx, setDx] = useState(0);
  const start = useRef(null);

  const list = looks.filter((l) => (filter === "For You" || l.occasion === filter) && l.user.includes(query.trim().toLowerCase()));
  const look = list[index];

  function choose(f) { setFilter(f); setIndex(0); }
  function decide(like) {
    if (like) onLike(look); else notify("Passed");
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
          <button type="button" className="ghost-icon" aria-label="Search by pseudo" aria-expanded={searching} onClick={() => { setSearching(!searching); setQuery(""); setIndex(0); }}><Search size={22} aria-hidden="true" /></button>
          <button type="button" className="ghost-icon" aria-label="Notifications" onClick={() => notify("Notifications are not built yet")}><Bell size={22} aria-hidden="true" /></button>
        </div>
      </header>
      {searching && (
        <label className="search">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Search by pseudo</span>
          <input type="search" placeholder="Search a pseudo" value={query} onChange={(e) => { setQuery(e.target.value); setIndex(0); }} autoFocus />
        </label>
      )}
      <div className="chips scroll" role="group" aria-label="Occasion">
        {FILTERS.map((f) => <Chip key={f} on={filter === f} onClick={() => choose(f)}>{f}</Chip>)}
      </div>

      {look ? (
        <article
          className="deck-card"
          aria-label={`Look by @${look.user}, ${index + 1} of ${list.length}`}
          style={{ transform: `translateX(${dx}px) rotate(${dx / 24}deg)` }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        >
          <img src={look.image} alt={look.alt} draggable="false" />
          <div className="deck-shade" aria-hidden="true" />
          {dx > 30 && <span className="swipe-hint like" aria-hidden="true">LIKE</span>}
          {dx < -30 && <span className="swipe-hint pass" aria-hidden="true">PASS</span>}
          <span className="pill pill-time"><Clock size={14} aria-hidden="true" />{leftLabel(look)}</span>
          <span className="pill pill-count" aria-hidden="true">{index + 1}/{list.length}</span>
          <div className="deck-author">
            <span className="avatar" aria-hidden="true">{look.user[0].toUpperCase()}</span>
            <div>
              <p className="deck-user">@{look.user}{liked.includes(look.id) && <span className="liked-mark"> · liked</span>}</p>
              <p className="deck-occ"><OccIcon occasion={look.occasion} />{look.occasion} · {look.kind}</p>
            </div>
          </div>
          <button type="button" className="add-btn" aria-label={`Save look by @${look.user}`} aria-pressed={saved.includes(look.id)} onClick={() => onSave(look)}>
            {saved.includes(look.id) ? <Bookmark size={20} fill="currentColor" aria-hidden="true" /> : <Plus size={22} aria-hidden="true" />}
          </button>
          <div className="deck-actions">
            <button type="button" className="act act-pass" aria-label="Pass this look" onClick={() => decide(false)}><X size={26} aria-hidden="true" /></button>
            <button type="button" className="act act-like" aria-label="Like this look" onClick={() => decide(true)}><Heart size={30} fill="currentColor" aria-hidden="true" /></button>
            <button type="button" className="act act-react" aria-label={`React to look by @${look.user}`} onClick={() => onOpen(look)}><Zap size={24} aria-hidden="true" /></button>
          </div>
        </article>
      ) : (
        <section className="empty">
          <Logo size={64} />
          <h2>{list.length ? "You're all caught up" : "No look here"}</h2>
          <p>{list.length ? "New looks appear when people share them." : "Try another occasion or pseudo."}</p>
          {list.length > 0 && <button type="button" className="btn-primary" onClick={() => setIndex(0)}>See looks again</button>}
        </section>
      )}
    </>
  );
}

/* ---------- Fil (Home): stories, then one look at a time (Passer / J'aime) ---------- */
function HomeFeed({ looks, cloud, liked, onLike, saved, onSave, reacted, onReact, onOpen, go, notify }) {
  const [index, setIndex] = useState(0);
  const [dx, setDx] = useState(0);
  const start = useRef(null);
  const dragged = useRef(false); // a swipe must not also open the photo
  const stories = cloud
    ? [...new Map(looks.map((l) => [l.user, { user: l.user, kind: l.kind, image: null }])).values()]
    : STORIES;
  const look = looks[index];

  function decide(likeIt) {
    if (likeIt) onLike(look); else notify("Look passé");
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
              {look.avatar ? <img className="avatar small" src={look.avatar} alt="" /> : <span className="avatar small" aria-hidden="true">{look.user[0].toUpperCase()}</span>}
              <div className="post-who"><p className="post-user">@{look.user}{liked.includes(look.id) && <span className="liked-mark"> · aimé</span>}</p><p className="post-sub">{look.audience}</p></div>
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
          <h2>{looks.length ? "Tu as tout vu" : "Aucun look pour l’instant"}</h2>
          <p>{looks.length ? "Les nouveaux looks arrivent quand ta Squad publie." : "Les looks de ta Squad et les looks publics apparaissent ici tant qu’ils sont visibles."}</p>
          {looks.length ? <button type="button" className="btn-primary" onClick={() => setIndex(0)}>Revoir les looks</button>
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
function MyLooks({ myLooks, savedLooks, avatar, pseudo, notify }) {
  const [open, setOpen] = useState(null);
  const albums = [...ALBUMS, { key: "Saved", name: "Enregistrés" }];
  const looksOf = (key) => (key === "Saved" ? savedLooks : myLooks.filter((l) => l.occasion === key));

  if (open) {
    const album = albums.find((a) => a.key === open);
    const looks = looksOf(open);
    return (
      <>
        <header className="top">
          <button type="button" className="soft-btn back" aria-label="Retour à Mes Looks" onClick={() => setOpen(null)}><ArrowLeft size={20} aria-hidden="true" /></button>
          <h1 className="title-left">{album.name}</h1>
        </header>
        {looks.length
          ? <ul className="grid-2">{looks.map((l) => <li key={l.id} className="tile"><img src={l.image} alt={l.alt} />{l.user && <span className="tile-name">@{l.user}</span>}</li>)}</ul>
          : <section className="empty"><h2>Rien ici pour l’instant</h2><p>{open === "Saved" ? "Touche le signet d’un look sur Fil pour l’enregistrer ici." : "Publie un look avec cette occasion pour remplir cet album."}</p></section>}
      </>
    );
  }

  return (
    <>
      <header className="top">
        <h1>Mes Looks</h1>
        <HeadAvatar avatar={avatar} pseudo={pseudo} size={42} />
      </header>
      <button type="button" className="new-collection" onClick={() => notify("Créer une collection n’est pas encore disponible")}>+ Nouvelle collection</button>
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

/* ---------- Profile ---------- */
function Profile({ profile, myLooks, savedCount, onBio, cloud, onLogOut, onEndDemo }) {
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
        <button type="button" className="ghost-icon" aria-label="Settings" aria-expanded={settings} aria-controls="account-panel" onClick={() => setSettings(!settings)}><Settings size={22} aria-hidden="true" /></button>
      </header>
      {settings && (cloud ? <AccountPanel profile={profile} onLogOut={onLogOut} /> : (
        <section className="account" id="account-panel" aria-labelledby="account-title">
          <h2 id="account-title">Demo mode</h2>
          <p className="muted">Everything here is fictional, and nothing is saved.</p>
          <button type="button" className="btn-edit" onClick={onEndDemo}>Leave the demo</button>
        </section>
      ))}
      <section className="profile-id">
        <span className="profile-photo">{cover ? <img src={cover} alt="" /> : <span className="profile-initial" aria-hidden="true">{profile.pseudo[0].toUpperCase()}</span>}</span>
        <h1>{profile.pseudo}</h1>
        {editing ? (
          <form className="bio-form" onSubmit={saveBioForm}>
            <label className="sr-only" htmlFor="bio">Bio</label>
            <input id="bio" value={draft} maxLength={60} onChange={(e) => setDraft(e.target.value)} autoFocus />
            <button type="submit" className="btn-small">Save</button>
          </form>
        ) : <p className="profile-bio">{profile.bio || "No bio yet"}</p>}
        <dl className="stats">
          <div><dt>Looks</dt><dd>{myLooks.length}</dd></div>
          {profile.followers !== null && <div><dt>Followers</dt><dd>{profile.followers}</dd></div>}
          {profile.following !== null && <div><dt>Following</dt><dd>{profile.following}</dd></div>}
        </dl>
        {!editing && <button type="button" className="btn-edit" onClick={() => { setDraft(profile.bio); setEditing(true); }}>Edit Profile</button>}
      </section>
      <div className="tabs" role="tablist" aria-label="Profile content">
        {["Looks", "Collections", "Stories"].map((t) => (
          <button key={t} type="button" role="tab" id={"tab-" + t} aria-controls="profile-panel" aria-selected={tab === t} className={tab === t ? "is-on" : ""} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>
      <div id="profile-panel" role="tabpanel" aria-labelledby={"tab-" + tab}>
        {tab === "Looks" && (myLooks.length
          ? <ul className="grid-3">{myLooks.map((l) => <li key={l.id}><img src={l.image} alt={l.alt} /></li>)}</ul>
          : <section className="empty"><h2>No look yet</h2><p>Your published looks show here.</p></section>)}
        {tab === "Collections" && (
          <ul className="list">
            {ALBUMS.map((a) => <li key={a.key}><span>{a.name}</span><span>{myLooks.filter((l) => l.occasion === a.key).length} looks</span></li>)}
            <li><span>Saved</span><span>{savedCount} looks</span></li>
          </ul>
        )}
        {tab === "Stories" && (stories.length
          ? <ul className="grid-3">{stories.map((l) => <li key={l.id}><img src={l.image} alt={l.alt} /><span className="pill pill-light small-pill">{l.kind} · {l.hoursLeft}h</span></li>)}</ul>
          : <section className="empty"><h2>No story right now</h2><p>Your Mstory and Dstory looks show here until they expire.</p></section>)}
      </div>
    </div>
  );
}

/* Signed in: account facts, optional password (D23), sign out. */
function AccountPanel({ profile, onLogOut }) {
  const [pw, setPw] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (pw.length < 10) { setError("10 characters minimum."); setMsg(""); return; }
    setBusy(true); setError("");
    try { await setPassword(pw); setPw(""); setMsg("Password saved. You can still sign in with an e-mail link."); }
    catch (err) {
      setError(err.code === "weak_password" ? "Password too weak: make it longer or mix letters, digits and signs."
        : err.code === "same_password" ? "That is already your password." : err.code === "network" ? "No connection: nothing was changed." : "The password could not be saved.");
    }
    setBusy(false);
  }

  return (
    <section className="account" id="account-panel" aria-labelledby="account-title">
      <h2 id="account-title">My account</h2>
      <dl className="facts">
        <div><dt>E-mail</dt><dd>{profile.email} <span className="muted">· only you</span></dd></div>
        <div><dt>Age band</dt><dd>{profile.ageBand === "18+" ? "18 and over" : "15 to 17"} <span className="muted">· only you</span></dd></div>
      </dl>
      <p className="muted">Saved on the server (in Europe): your account, your bio and your stories (format, audience, occasion, description). Not saved yet: photos, reactions, likes and saved looks. They stay in this browser and are lost when the page reloads.</p>
      <form className="pw-form" onSubmit={submit} noValidate>
        <label htmlFor="pw-new" className="field-name">Password <span className="optional">(optional)</span></label>
        <div className="pw-row">
          <input id="pw-new" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} aria-invalid={!!error || undefined} aria-describedby={"pw-hint" + (error ? " pw-err" : "")} />
          <button type="submit" className="btn-small" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
        </div>
        <p className="field-note" id="pw-hint">To sign in without waiting for an e-mail. 10 characters minimum.</p>
        {error && <p className="field-error light" id="pw-err">{error}</p>}
        <p className="field-note" aria-live="polite">{msg}</p>
      </form>
      <button type="button" className="btn-edit" disabled={leaving} onClick={() => { setLeaving(true); onLogOut(); }}>{leaving ? "Signing out…" : "Sign out"}</button>
    </section>
  );
}

/* ---------- Reactions: the look full screen ---------- */
function ReactionViewer({ look, me, current, onReact, named, setNamed, onClose }) {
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
