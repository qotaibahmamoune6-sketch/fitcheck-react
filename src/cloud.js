/* FitCheck — accounts and stories on Supabase (decision D21, EU region), same project as the original app.
   No library: direct HTTP calls to /auth/v1 and /rest/v1.
   The key below is the project's "publishable" key: it is meant to be in the browser.
   What protects the data is the row-level security on the server (../fitcheck/supabase/migrations). */

export const CLOUD = {
  url: "https://cfivcewhsqwxekrcjlfe.supabase.co",
  key: "sb_publishable_AnIyEmMBvGF7h31JzJmqOA_pMhOHBOm",
  rulesVersion: "2026-12",
};
const SESSION_KEY = "fitcheck.session";
const DEMO_KEY = "fitcheck.demo";

/* Occasions: the server keeps the original app's list; the board shows four. */
export const TO_SERVER_OCCASION = { School: "École", Beach: "Plage", Party: "Soirée", Other: "Week-end" };
export const FROM_SERVER_OCCASION = { "École": "School", "Plage": "Beach", "Soirée": "Party", "Week-end": "Other", "Sport": "Other" };

let session = loadSession();
let onExpired = () => {};
export function setOnSessionExpired(fn) { onExpired = fn; }

/* Return from an e-mail link: https://…/#access_token=…&refresh_token=…&type=magiclink (or #error=…).
   Read once at start-up, then removed from the address. */
export const startNotice = readAuthRedirect();
function readAuthRedirect() {
  if (typeof window === "undefined") return {};
  const h = window.location.hash.replace(/^#/, "");
  if (!/(^|&)(access_token|error)=/.test(h)) return {};
  const p = new URLSearchParams(h);
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  if (p.get("access_token")) {
    saveSession({
      access_token: p.get("access_token"),
      refresh_token: p.get("refresh_token"),
      expires_at: Math.floor(Date.now() / 1000) + Number(p.get("expires_in") || 3600),
      user: null,
    });
    sessionStorage.removeItem(DEMO_KEY);
    return { toast: p.get("type") === "signup" ? "E-mail confirmé : bienvenue sur FitCheck" : "Connecté" };
  }
  const code = p.get("error_code") || p.get("error");
  return { login: code === "otp_expired" ? "Ce lien a expiré ou a déjà servi. Demande-en un nouveau ci-dessous." : "La connexion avec le lien n’a pas marché. Demande un nouveau lien ci-dessous." };
}

function loadSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)) || null; } catch { return null; }
}
function saveSession(s) {
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch { /* storage refused: the session lasts this tab only */ }
  session = s;
}
function clearSession() {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* nothing to clear */ }
  session = null;
}

/** Start mode: "demo" (fictional data only), "cloud" (signed in) or "guest". */
export function initialMode() {
  const demo = /[?&](demo|heure=)/.test(window.location.search) || sessionStorage.getItem(DEMO_KEY) === "1";
  return demo ? "demo" : session ? "cloud" : "guest";
}
export function enterDemo() { sessionStorage.setItem(DEMO_KEY, "1"); }
export function leaveDemo() { sessionStorage.removeItem(DEMO_KEY); }

export class CloudError extends Error {
  constructor(code, message, status) { super(message || code); this.code = code; this.status = status || 0; }
}

async function cloudFetch(path, { method = "GET", body, auth = true, retried = false, prefer } = {}) {
  if (auth) await ensureFreshSession();
  let res;
  try {
    res = await fetch(CLOUD.url + path, {
      method,
      headers: {
        apikey: CLOUD.key,
        "Content-Type": "application/json",
        ...(auth && session ? { Authorization: "Bearer " + session.access_token } : {}),
        ...(prefer ? { Prefer: prefer } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new CloudError("network", "No connection to the service");
  }
  let data = null;
  const text = await res.text();
  if (text) { try { data = JSON.parse(text); } catch { data = text; } }
  if (res.status === 401 && auth && !retried) {
    if (await refreshSession()) return cloudFetch(path, { method, body, auth, retried: true, prefer });
    expire();
    throw new CloudError("session_expired", "Session expired", 401);
  }
  if (!res.ok) {
    const raw = (data && (data.error_code || data.code || data.error)) || "";
    const msg = (data && (data.msg || data.message || data.error_description)) || "";
    const fit = /fitcheck:(\w+)/.exec(msg); // deliberate errors from our server functions
    throw new CloudError(fit ? fit[1] : String(raw || res.status), msg, res.status);
  }
  return data;
}

async function ensureFreshSession() {
  if (!session) throw new CloudError("session_expired", "No session");
  if (session.expires_at - 60 > Date.now() / 1000) return;
  if (!(await refreshSession())) { expire(); throw new CloudError("session_expired", "Session expired"); }
}

let refreshing = null;
function refreshSession() {
  if (!session || !session.refresh_token) return Promise.resolve(false);
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      const r = await fetch(CLOUD.url + "/auth/v1/token?grant_type=refresh_token", {
        method: "POST",
        headers: { apikey: CLOUD.key, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: session.refresh_token }),
      });
      if (!r.ok) return false;
      storeTokens(await r.json());
      return true;
    } catch { return false; } finally { refreshing = null; }
  })();
  return refreshing;
}

function storeTokens(t) {
  saveSession({
    access_token: t.access_token,
    refresh_token: t.refresh_token,
    expires_at: t.expires_at || Math.floor(Date.now() / 1000) + (t.expires_in || 3600),
    user: t.user ? { id: t.user.id, email: t.user.email } : (session && session.user) || null,
  });
}

function expire() {
  if (!session) return;
  clearSession();
  onExpired();
}

/* ---------- Authentication ---------- */

function redirectUrl() { return window.location.origin + window.location.pathname; }

/** E-mail sign-in link (D23). `signup` carries the pseudo, the age band and the rules version. */
export function sendMagicLink(email, signup) {
  const body = { email, create_user: !!signup };
  if (signup) body.data = { pseudo: signup.pseudo, age_band: signup.ageBand, rules_version: CLOUD.rulesVersion };
  return cloudFetch("/auth/v1/otp?redirect_to=" + encodeURIComponent(redirectUrl()), { method: "POST", body, auth: false });
}

export async function signInWithPassword(email, password) {
  const t = await cloudFetch("/auth/v1/token?grant_type=password", { method: "POST", body: { email, password }, auth: false });
  storeTokens(t);
  leaveDemo();
}

/** Optional password, chosen from the Profile once signed in (D23). */
export function setPassword(password) {
  return cloudFetch("/auth/v1/user", { method: "PUT", body: { password } });
}

/** Sign out of this device: the server revokes the refresh token, then the local session is erased. */
export async function signOut() {
  try { await cloudFetch("/auth/v1/logout?scope=local", { method: "POST" }); } catch { /* offline: erase anyway */ }
  clearSession();
}

export function pseudoAvailable(pseudo) {
  return cloudFetch("/rest/v1/rpc/pseudo_available", { method: "POST", body: { p_pseudo: pseudo }, auth: false });
}

/* ---------- Data ---------- */

export async function fetchMe() {
  const user = await cloudFetch("/auth/v1/user");
  session.user = { id: user.id, email: user.email };
  saveSession(session);
  const [profiles, privates, settings] = await Promise.all([
    cloudFetch("/rest/v1/profiles?select=id,pseudo,avatar_color,bio&id=eq." + user.id),
    cloudFetch("/rest/v1/private_profiles?select=age_band&id=eq." + user.id),
    cloudFetch("/rest/v1/settings?select=show_name_with_reactions&id=eq." + user.id),
  ]);
  if (!profiles.length) throw new CloudError("no_profile", "Profile missing");
  return {
    id: user.id, email: user.email, pseudo: profiles[0].pseudo, bio: profiles[0].bio || "",
    ageBand: (privates[0] || {}).age_band || "", showName: !!(settings[0] || {}).show_name_with_reactions,
  };
}

/** Stories the server lets me see (audience, Squad and expiry are decided on the server), with their authors. */
export function fetchStories() {
  return cloudFetch("/rest/v1/stories?select=id,author_id,format,audience,occasion,alt_text,published_at,expires_at," +
    "author:profiles!stories_author_id_fkey(id,pseudo,avatar_color,bio)&order=published_at.desc&limit=100");
}

/** The server sets the publication time and the end of visibility (Mstory refused less than a minute before noon). */
export function publishStory({ format, audience, occasion, alt }) {
  return cloudFetch("/rest/v1/rpc/publish_story", {
    method: "POST",
    body: { p_format: format, p_audience: audience, p_occasion: occasion, p_alt: alt, p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone },
  });
}

export function saveBio(id, bio) {
  return cloudFetch("/rest/v1/profiles?id=eq." + id, { method: "PATCH", body: { bio } });
}

export function saveShowName(id, showName) {
  return cloudFetch("/rest/v1/settings?id=eq." + id, { method: "PATCH", body: { show_name_with_reactions: showName } });
}

/* ---------- Phases 37 to 39: my choices, kept on the server and readable by me only ---------- */

/** Likes/passes, my reactions, "Enregistrés" and my collections. Expired stories are not returned (server rules). */
export async function fetchActivity() {
  const [swipes, reactions, saved, collections, squad, reports, blocks] = await Promise.all([
    cloudFetch("/rest/v1/swipes?select=story_id,choice"),
    cloudFetch("/rest/v1/reactions?select=story_id,kind,show_name"),
    cloudFetch("/rest/v1/saved_looks?select=story_id&order=added_at.desc"),
    cloudFetch("/rest/v1/collections?select=id,name,collection_items(story_id)&order=created_at"),
    cloudFetch("/rest/v1/squad_members?select=member_id,member:profiles!squad_members_member_id_fkey(pseudo)&order=added_at"),
    cloudFetch("/rest/v1/reports?select=story_id&status=eq.open&story_id=not.is.null"),
    cloudFetch("/rest/v1/blocks?select=blocked_id,blocked:profiles!blocks_blocked_id_fkey(pseudo)&order=created_at"),
  ]);
  return {
    decided: Object.fromEntries(swipes.map((r) => [r.story_id, r.choice])),
    reacted: Object.fromEntries(reactions.map((r) => [r.story_id, { key: r.kind, named: r.show_name }])),
    saved: saved.map((r) => r.story_id),
    collections: collections.map((c) => ({ id: c.id, name: c.name, looks: (c.collection_items || []).map((i) => i.story_id) })),
    squad: squad.map((m) => ({ id: m.member_id, pseudo: m.member ? m.member.pseudo : "?" })),
    reported: reports.map((r) => r.story_id),
    blocked: blocks.map((b) => ({ id: b.blocked_id, pseudo: b.blocked ? b.blocked.pseudo : "?" })),
  };
}

const UPSERT = "resolution=merge-duplicates,return=minimal";

/** One decision per look: a new swipe replaces the old one (phase 37). */
export function saveSwipe(storyId, choice) {
  return cloudFetch("/rest/v1/swipes", { method: "POST", body: { story_id: storyId, choice }, prefer: UPSERT });
}

/** One reaction per look; null removes it. The server copies my name setting and limits changes to 60 an hour. */
export function saveReaction(storyId, kind) {
  if (!kind) return cloudFetch("/rest/v1/reactions?story_id=eq." + storyId, { method: "DELETE" });
  return cloudFetch("/rest/v1/reactions", { method: "POST", body: { story_id: storyId, kind }, prefer: UPSERT });
}

/** For the author only: the kind of each reaction, and a pseudo only when that person chose to show it. */
export function fetchReceivedReactions(storyId) {
  return cloudFetch("/rest/v1/rpc/reactions_on_my_story", { method: "POST", body: { p_story: storyId } });
}

export function setSavedLook(storyId, on) {
  return on
    ? cloudFetch("/rest/v1/saved_looks", { method: "POST", body: { story_id: storyId }, prefer: "return=minimal" })
    : cloudFetch("/rest/v1/saved_looks?story_id=eq." + storyId, { method: "DELETE" });
}

export async function addCollection(name) {
  const rows = await cloudFetch("/rest/v1/collections?select=id,name", { method: "POST", body: { name }, prefer: "return=representation" });
  return rows[0];
}

export function renameCollectionOnServer(id, name) {
  return cloudFetch("/rest/v1/collections?id=eq." + id, { method: "PATCH", body: { name } });
}

export function setInCollection(collectionId, storyId, on) {
  return on
    ? cloudFetch("/rest/v1/collection_items", { method: "POST", body: { collection_id: collectionId, story_id: storyId }, prefer: "return=minimal" })
    : cloudFetch("/rest/v1/collection_items?collection_id=eq." + collectionId + "&story_id=eq." + storyId, { method: "DELETE" });
}

/** My Squad: the people who see my Squad stories (phase 40). Only I can read or change this list. */
export function addToSquad(memberId) {
  return cloudFetch("/rest/v1/squad_members", { method: "POST", body: { member_id: memberId }, prefer: "return=minimal" });
}
export function removeFromSquad(memberId) {
  return cloudFetch("/rest/v1/squad_members?member_id=eq." + memberId, { method: "DELETE" });
}

/** Phase 42: block / unblock. The server hides stories both ways and removes each other from the Squad. */
export function blockUser(id) {
  return cloudFetch("/rest/v1/blocks", { method: "POST", body: { blocked_id: id }, prefer: "return=minimal" });
}
export function unblockUser(id) {
  return cloudFetch("/rest/v1/blocks?blocked_id=eq." + id, { method: "DELETE" });
}

/** Phase 41: report a story (with its author) or a profile. The reported person never sees who reported. */
export function sendReport({ storyId, profileId, reason, details }) {
  return cloudFetch("/rest/v1/reports", { method: "POST", body: { story_id: storyId || null, profile_id: profileId, reason, details }, prefer: "return=minimal" });
}

/* Shown while photos are not sent to the server (photo storage is not authorized yet): never a fake outfit. */
export const PENDING_PHOTO = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 400"><defs><radialGradient id="g" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="#335d46"/><stop offset="1" stop-color="#192b23"/></radialGradient></defs>' +
  '<rect width="320" height="400" fill="url(#g)"/>' +
  '<g fill="none" stroke="#c6efda" stroke-width="8" stroke-linejoin="round" opacity=".8" transform="translate(100 130)">' +
  '<path d="M8 32a11 11 0 0 1 11-11h16l11-14h36l11 14h16a11 11 0 0 1 11 11v56a11 11 0 0 1-11 11H19A11 11 0 0 1 8 88z"/><circle cx="60" cy="58" r="19"/></g>' +
  '<text x="160" y="290" fill="#e5f3e8" font-family="system-ui,sans-serif" font-size="18" text-anchor="middle">Photo pas encore partagée</text></svg>');

/** Server row → the look shape the screens use. */
export function toLook(row, meId, now = Date.now()) {
  const expires = new Date(row.expires_at).getTime();
  const occasion = FROM_SERVER_OCCASION[row.occasion] || "Other";
  const alt = (row.alt_text || "").trim();
  return {
    id: row.id, cloud: true, mine: row.author_id === meId, authorId: row.author_id,
    user: row.author ? row.author.pseudo : "unknown",
    title: alt || occasion,
    occasion,
    kind: row.format === "mstory" ? "Mstory" : "Dstory",
    audience: row.audience === "public" ? "Public" : "Squad",
    hoursLeft: Math.max(0, Math.ceil((expires - now) / 3600000)),
    minutesLeft: Math.max(0, Math.ceil((expires - now) / 60000)),
    image: PENDING_PHOTO,
    alt: "Photo pas encore partagée" + (alt ? " : " + alt : " · " + occasion),
    story: true,
  };
}
