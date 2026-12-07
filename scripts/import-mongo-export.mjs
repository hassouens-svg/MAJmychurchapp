#!/usr/bin/env node
/**
 * Import de l'export JSON MongoDB (Emergent) vers Supabase.
 *
 * Formats acceptés :
 *   1. Export complet de l'app : { "meta": …, "par_ville": …, "collections": { "<nom>": [docs…] } }
 *   2. Sauvegarde simple       : { "<nom>": [docs…], … }
 *   3. Un fichier par collection (mongoexport --jsonArray) : passer --collection <nom>
 *
 * Utilisation :
 *   node scripts/import-mongo-export.mjs <fichier.json> --dry-run
 *   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/import-mongo-export.mjs <fichier.json>
 *
 * Prérequis : avoir exécuté supabase/migrations/20261208000000_fonctions_application.sql
 * (les tables manquantes sont créées automatiquement).
 *
 * Options :
 *   --dry-run            analyse le fichier et affiche ce qui serait importé, sans rien écrire
 *   --collection <nom>   le fichier est un tableau de documents d'une seule collection
 *   --only a,b,c         n'importer que certaines collections
 *
 * L'import est idempotent (upsert sur "id") : on peut le relancer sans créer de doublons.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KNOWN = new Set(JSON.parse(fs.readFileSync(path.join(__dirname, 'collections.json'), 'utf8')));

// Collections de l'ancien module « MyEventChurch » : jamais importées.
const EXCLUDED = new Set([
  'campagnes_communication', 'church_events', 'commentaires_projet', 'contact_groups',
  'contact_groups_sms', 'contact_groups_whatsapp', 'depenses_projet', 'event_rsvps',
  'fichiers_projet', 'jalons', 'planning_activites', 'poles', 'projets', 'rsvp', 'taches',
]);

const BATCH = 500;

function parseArgs(argv) {
  const args = { file: null, dryRun: false, collection: null, only: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') args.dryRun = true;
    else if (a === '--collection') args.collection = argv[++i];
    else if (a === '--only') args.only = new Set(argv[++i].split(',').map((s) => s.trim()));
    else if (!a.startsWith('--')) args.file = a;
  }
  return args;
}

/** Convertit les types étendus MongoDB ($oid, $date, $numberLong…) en JSON simple. */
function normalize(value) {
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === 'object') {
    const keys = Object.keys(value);
    if (keys.length === 1) {
      const k = keys[0];
      if (k === '$oid') return value.$oid;
      if (k === '$date') return typeof value.$date === 'object' ? normalize(value.$date) : value.$date;
      if (k === '$numberLong' || k === '$numberInt' || k === '$numberDouble' || k === '$numberDecimal') return Number(value[k]);
    }
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = normalize(v);
    return out;
  }
  return value;
}

function extractCollections(json, args) {
  if (args.collection) {
    if (!Array.isArray(json)) throw new Error('--collection attend un fichier contenant un tableau de documents');
    return { [args.collection]: json };
  }
  if (json && typeof json === 'object' && json.collections && typeof json.collections === 'object') {
    return json.collections;
  }
  const out = {};
  for (const [k, v] of Object.entries(json || {})) if (Array.isArray(v)) out[k] = v;
  return out;
}

function toRow(doc) {
  const data = normalize(doc);
  const id = data.id ?? data._id;
  if (id === undefined || id === null || id === '') return null;
  delete data._id;
  const created = data.created_at && !Number.isNaN(Date.parse(data.created_at)) ? new Date(data.created_at).toISOString() : undefined;
  return { id: String(id), data, ...(created ? { created_at: created } : {}) };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.file) {
    console.error('Usage : node scripts/import-mongo-export.mjs <fichier.json> [--dry-run] [--collection nom] [--only a,b]');
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(args.file, 'utf8'));
  const collections = extractCollections(raw, args);

  const plan = [];
  for (const [name, docs] of Object.entries(collections)) {
    if (args.only && !args.only.has(name)) continue;
    if (EXCLUDED.has(name)) { plan.push({ name, status: 'ignorée (MyEventChurch)', docs: docs.length }); continue; }
    const rows = [];
    let invalid = 0;
    for (const d of docs) { const r = toRow(d); if (r) rows.push(r); else invalid++; }
    const unique = new Map(rows.map((r) => [r.id, r]));
    plan.push({ name, status: KNOWN.has(name) ? 'à importer' : 'à importer (nouvelle table)', docs: docs.length, rows: [...unique.values()], invalid, duplicates: rows.length - unique.size });
  }

  console.log(`\nFichier : ${args.file}`);
  console.table(plan.map(({ rows, ...p }) => ({ ...p, lignes: rows ? rows.length : 0 })));

  if (args.dryRun) {
    console.log('\nMode --dry-run : rien n\'a été écrit.');
    return;
  }

  const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error('\nDéfinissez SUPABASE_URL et SUPABASE_SECRET_KEY (clé secrète, à ne jamais exposer côté navigateur).');
    process.exit(1);
  }
  const headers = { apikey: key, 'Content-Type': 'application/json', ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}) };
  const rpc = async (fn, body) => {
    const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`${fn} ${r.status} : ${(await r.text()).slice(0, 300)}`);
    return r.json();
  };

  for (const p of plan) {
    if (!p.rows) continue;
    let done = 0;
    for (let i = 0; i < p.rows.length; i += BATCH) {
      const chunk = p.rows.slice(i, i + BATCH).map((r) => [r.id, r.data]);
      try {
        await rpc('mca_upsert', { tbl: p.name, rows: chunk });
      } catch (e) {
        console.error(`❌ ${p.name} (lot ${i / BATCH + 1}) : ${e.message}`);
        process.exit(1);
      }
      done += chunk.length;
    }
    const count = (await rpc('mca_find', { tbl: p.name, crit: {} })).length;
    const ok = count >= p.rows.length;
    console.log(`${ok ? '✅' : '⚠️ '} ${p.name} : ${done} importés, ${count} en base`);
  }
  console.log('\nImport terminé.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
