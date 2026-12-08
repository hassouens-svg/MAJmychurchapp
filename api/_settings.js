/**
 * Réglages de l'application modifiables en ligne (pour l'instant : le bandeau défilant de l'accueil).
 * Lecture publique ; écriture réservée à un compte super admin connecté (jeton émis par le serveur Python).
 *
 * Stockage : Vercel Blob en production (variable BLOB_READ_WRITE_TOKEN, injectée en reliant un store Blob au projet),
 * fichier local en développement (voir vite.config.js).
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

/** Vérifie un jeton de compte (JWT HS256 signé avec SECRET_KEY par le serveur Python) et renvoie son contenu. */
export function readAccount(headers, env = process.env) {
  const secret = env.SECRET_KEY;
  const auth = headers.authorization || headers.Authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const parts = token.split('.');
  if (!secret || parts.length !== 3) return null;
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString());
    if (header.alg !== 'HS256') return null;
    const attendu = createHmac('sha256', secret).update(`${parts[0]}.${parts[1]}`).digest();
    const recu = Buffer.from(parts[2], 'base64url');
    if (recu.length !== attendu.length || !timingSafeEqual(recu, attendu)) return null;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
    if (payload.exp && payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch { return null; }
}

export const DEFAULT_BANDEAU = [
  '2026, Année du Discipolat',
  'Objectif **1000** disciples affermis du Christ en Bourgogne-Franche-Comté',
  'La BFC pour Christ',
];
const MAX_MESSAGES = 10;
const MAX_LENGTH = 200;
const BLOB_PATH = 'settings/bandeau.json';

export function cleanMessages(input) {
  if (!Array.isArray(input)) return null;
  const out = input.map((m) => String(m ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (out.length === 0 || out.length > MAX_MESSAGES || out.some((m) => m.length > MAX_LENGTH)) return null;
  return out;
}

/** Stockage Vercel Blob (chargé seulement s'il est configuré). */
export function blobStore() {
  return {
    configured: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
    async read() {
      const { head } = await import('@vercel/blob');
      try {
        const meta = await head(BLOB_PATH);
        // Le paramètre contourne le cache du CDN après une modification
        const r = await fetch(`${meta.url}?v=${new Date(meta.uploadedAt).getTime()}`, { cache: 'no-store' });
        return r.ok ? await r.json() : null;
      } catch { return null; }
    },
    async write(data) {
      const { put } = await import('@vercel/blob');
      await put(BLOB_PATH, JSON.stringify(data), {
        access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', cacheControlMaxAge: 60,
      });
    },
  };
}

/** @returns {{status:number, body:object}} */
export async function handleSettings(action, { method, headers = {}, body = {} }, store, env = process.env) {
  if (action !== 'bandeau') return { status: 404, body: { detail: 'Introuvable' } };

  if (method === 'GET') {
    const saved = store.configured ? await store.read() : null;
    const messages = cleanMessages(saved?.messages) || DEFAULT_BANDEAU;
    return { status: 200, body: { messages, updated_at: saved?.updated_at || null, editable: store.configured } };
  }

  if (method === 'PUT') {
    const compte = readAccount(headers, env);
    if (!compte) return { status: 401, body: { detail: 'Connectez-vous avec le compte super admin.' } };
    if (compte.role !== 'super_admin') return { status: 403, body: { detail: 'Réservé au super admin.' } };
    if (!store.configured) {
      return { status: 503, body: { detail: "Le stockage n'est pas encore configuré sur le serveur (store Vercel Blob à relier au projet)." } };
    }
    const messages = cleanMessages(body?.messages);
    if (!messages) {
      return { status: 400, body: { detail: `Entre 1 et ${MAX_MESSAGES} messages, de ${MAX_LENGTH} caractères au plus chacun.` } };
    }
    const data = { messages, updated_at: new Date().toISOString() };
    await store.write(data);
    return { status: 200, body: { ...data, editable: true } };
  }

  return { status: 405, body: { detail: 'Méthode non autorisée' } };
}
