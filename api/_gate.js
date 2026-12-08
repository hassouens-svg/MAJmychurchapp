/**
 * Porte d'entrée de l'application (identifiant unique + captcha), vérifiée côté serveur.
 * Utilisée par la fonction Vercel api/gate/[action].js et par le serveur de développement Vite.
 *
 * Deux identifiants, un même mot de passe :
 *   - accès complet (GATE_EMAIL) : pasteur et direction, toutes les villes ;
 *   - accès ville (GATE_CITY_EMAIL) : après connexion, choix d'une ville ; l'application n'affiche que cette ville.
 *
 * Variables d'environnement (jamais dans le dépôt) :
 *   GATE_EMAIL, GATE_CITY_EMAIL, GATE_PASSWORD, GATE_SECRET (chaîne aléatoire longue)
 *   SUPABASE_URL + SUPABASE_SECRET_KEY (facultatif) : inscrit chaque connexion dans le journal.
 */
import crypto from 'node:crypto';

const CAPTCHA_TTL = 5 * 60 * 1000;
const SESSION_TTL = 30 * 24 * 3600 * 1000;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const b64 = (s) => Buffer.from(s).toString('base64url');
const unb64 = (s) => Buffer.from(s, 'base64url').toString('utf8');
const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('base64url');
const safeEqual = (a, b) => {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
};

function sign(secret, payload) {
  const body = b64(JSON.stringify(payload));
  return `${body}.${hmac(secret, body)}`;
}
function verify(secret, token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!safeEqual(sig, hmac(secret, body))) return null;
  try {
    const p = JSON.parse(unb64(body));
    return p.exp && p.exp > Date.now() ? p : null;
  } catch { return null; }
}

const rnd = (a, b) => a + Math.random() * (b - a);
function captchaSvg(text) {
  const w = 180; const h = 56;
  const colors = ['#3b2f8f', '#5b47d6', '#1e3a8a', '#7c3aed', '#0f172a'];
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" rx="10" fill="#f4f3fb"/>`;
  for (let i = 0; i < 6; i++) {
    out += `<path d="M${rnd(0, w)} ${rnd(0, h)} Q${rnd(0, w)} ${rnd(0, h)} ${rnd(0, w)} ${rnd(0, h)}" stroke="${colors[i % colors.length]}" stroke-opacity="0.35" stroke-width="${rnd(1, 2.2).toFixed(1)}" fill="none"/>`;
  }
  for (let i = 0; i < 30; i++) out += `<circle cx="${rnd(0, w).toFixed(0)}" cy="${rnd(0, h).toFixed(0)}" r="${rnd(0.6, 1.6).toFixed(1)}" fill="#5b47d6" fill-opacity="0.3"/>`;
  [...text].forEach((c, i) => {
    const x = 22 + i * 30 + rnd(-4, 4); const y = 38 + rnd(-6, 6);
    out += `<text x="${x.toFixed(0)}" y="${y.toFixed(0)}" font-family="Georgia, serif" font-size="${rnd(26, 32).toFixed(0)}" font-weight="700" fill="${colors[i % colors.length]}" transform="rotate(${rnd(-22, 22).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})">${c}</text>`;
  });
  return `${out}</svg>`;
}

/** Session valide d'après l'en-tête Authorization (Bearer), sinon null. */
export function readSession(headers = {}, env = process.env) {
  if (!env.GATE_SECRET) return null;
  const auth = headers.authorization || headers.Authorization || '';
  const p = verify(env.GATE_SECRET, auth.replace(/^Bearer\s+/i, ''));
  return p && p.k === 'session' ? p : null;
}

/** Inscrit un événement dans le journal (table « journal », via la fonction SQL mca_upsert). Sans effet hors production. */
async function journaliser(env, entree) {
  const url = env.SUPABASE_URL; const key = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return;
  const id = crypto.randomUUID();
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  try {
    await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/mca_upsert`, {
      method: 'POST', headers,
      body: JSON.stringify({ tbl: 'journal', rows: [[id, { id, le: new Date().toISOString(), ...entree }]] }),
      signal: AbortSignal.timeout(4000),
    });
  } catch { /* le journal ne doit jamais bloquer la connexion */ }
}

const VILLE_MAX = 80;

/** @returns {{status:number, body:object}} */
export async function handleGate(action, { method, headers = {}, body = {} }, env = process.env) {
  const secret = env.GATE_SECRET;
  if (!secret || !env.GATE_EMAIL || !env.GATE_PASSWORD) return { status: 500, body: { detail: 'Accès non configuré sur le serveur' } };

  if (action === 'captcha' && method === 'GET') {
    const text = Array.from({ length: 5 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
    const nonce = crypto.randomBytes(8).toString('hex');
    const token = sign(secret, { k: 'captcha', n: nonce, h: hmac(secret, `${nonce}:${text}`), exp: Date.now() + CAPTCHA_TTL });
    return { status: 200, body: { image: `data:image/svg+xml;base64,${Buffer.from(captchaSvg(text)).toString('base64')}`, token } };
  }

  if (action === 'login' && method === 'POST') {
    const { email = '', password = '', captcha = '', captchaToken = '' } = body || {};
    const c = verify(secret, captchaToken);
    const captchaOk = c && c.k === 'captcha' && safeEqual(c.h, hmac(secret, `${c.n}:${String(captcha).trim().toUpperCase()}`));
    if (!captchaOk) return { status: 400, body: { detail: 'Le code de vérification est incorrect ou a expiré.', field: 'captcha' } };
    const saisi = String(email).trim().toLowerCase();
    const motOk = safeEqual(password, env.GATE_PASSWORD);
    const complet = safeEqual(saisi, env.GATE_EMAIL.trim().toLowerCase());
    const ville = !!env.GATE_CITY_EMAIL && safeEqual(saisi, env.GATE_CITY_EMAIL.trim().toLowerCase());
    if (!complet && !ville) {
      // Pas un accès commun : peut-être un compte personnel créé par le superadmin.
      // Le ticket (1 minute, lié à cet identifiant) permet au serveur de vérifier le compte sans redemander le code.
      const ticket = saisi ? sign(secret, { k: 'ticket', e: hmac(secret, `e:${saisi}`), exp: Date.now() + 60 * 1000 }) : null;
      return { status: 401, body: { detail: 'Identifiant ou mot de passe incorrect.', ticket } };
    }
    if (!motOk) {
      await new Promise((r) => setTimeout(r, 800));
      await journaliser(env, { type: 'connexion_refusee', acces: null, detail: 'Identifiant ou mot de passe incorrect' });
      return { status: 401, body: { detail: 'Identifiant ou mot de passe incorrect.' } };
    }
    const s = complet ? 'complet' : 'ville';
    await journaliser(env, { type: 'connexion', acces: s });
    return { status: 200, body: { token: sign(secret, { k: 'session', s, exp: Date.now() + SESSION_TTL }), acces: s, expires_in_days: 30 } };
  }

  // Accès ville : la ville choisie est inscrite (signée) dans le jeton de session
  if (action === 'ville' && method === 'POST') {
    const p = readSession(headers, env);
    if (!p) return { status: 401, body: { detail: 'Session expirée, reconnectez-vous.' } };
    if (p.s !== 'ville') return { status: 400, body: { detail: "Le choix de ville est réservé à l'accès ville." } };
    const v = String(body?.ville || '').trim();
    if (!v || v.length > VILLE_MAX) return { status: 400, body: { detail: 'Choisissez une ville.' } };
    await journaliser(env, { type: 'choix_ville', acces: 'ville', ville: v });
    return { status: 200, body: { token: sign(secret, { k: 'session', s: 'ville', v, exp: p.exp }) } };
  }

  if (action === 'verify' && method === 'GET') {
    const p = readSession(headers, env);
    return p ? { status: 200, body: { ok: true, exp: p.exp, acces: p.s || 'complet', ville: p.v || null } } : { status: 401, body: { ok: false } };
  }

  return { status: 404, body: { detail: 'Introuvable' } };
}
