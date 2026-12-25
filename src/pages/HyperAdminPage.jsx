import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Building2, CalendarDays, Eye, EyeOff, KeyRound, Link2, Loader2, Lock, LogOut, Plus, Power, Search, ShieldCheck, Unlock, Users, X,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Switch } from '../components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { openLoginSession } from '../lib/session';
import { getRoleLabel } from '../lib/roles';
import ImportDonnees from '../components/ImportDonnees';
import SiteEditeur from '../components/SiteEditeur';
import GestionAcces from '../components/GestionAcces';

const API = import.meta.env.VITE_BACKEND_URL || '';
const CLE = 'hyper_token';
const lireJeton = () => { try { return sessionStorage.getItem(CLE); } catch { return null; } };
// Comptes Administrateur d'une église (les autres accès sont des Key Users et des STARS)
const ROLES = ['super_admin', 'pasteur'];
const champ = 'h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15';

async function appel(chemin, options = {}) {
  const r = await fetch(`${API}/api/hyper${chemin}`, {
    ...options, headers: { Authorization: `Bearer ${lireJeton() || ''}`, 'Content-Type': 'application/json' },
  });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) { try { sessionStorage.removeItem(CLE); } catch { /* */ } window.location.reload(); }
  if (!r.ok) throw new Error(typeof d.detail === 'string' ? d.detail : 'Action impossible.');
  return d;
}

function Connexion() {
  const [email, setEmail] = useState('');
  const [mdp, setMdp] = useState('');
  const [voir, setVoir] = useState(false);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const envoyer = async (e) => {
    e.preventDefault(); setEnvoi(true); setErreur('');
    try {
      const r = await fetch(`${API}/api/hyper/connexion`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, mot_de_passe: mdp }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setErreur(d.detail || 'Connexion impossible.'); return; }
      sessionStorage.setItem(CLE, d.token); window.location.reload();
    } catch { setErreur('Connexion impossible.'); } finally { setEnvoi(false); }
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <form onSubmit={envoyer} className="w-full max-w-sm rounded-2xl bg-white p-7 shadow-2xl" noValidate>
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white"><ShieldCheck className="h-5 w-5" /></span>
          <div><h1 className="text-lg font-bold text-slate-900">Hyper Admin</h1><p className="text-sm text-slate-500">Pilotage de toutes les églises</p></div>
        </div>
        <label htmlFor="h-email" className="mb-1.5 block text-sm font-medium text-slate-700">Identifiant</label>
        <input id="h-email" type="email" autoComplete="username" className={champ} value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="h-mdp" className="mb-1.5 mt-4 block text-sm font-medium text-slate-700">Mot de passe</label>
        <div className="relative">
          <input id="h-mdp" type={voir ? 'text' : 'password'} autoComplete="current-password" className={`${champ} pr-10`} value={mdp} onChange={(e) => setMdp(e.target.value)} />
          <button type="button" onClick={() => setVoir((x) => !x)} aria-label={voir ? 'Masquer' : 'Afficher'} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400">{voir ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
        </div>
        {erreur && <p role="alert" className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erreur}</p>}
        <button type="submit" disabled={envoi} className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-md bg-indigo-600 font-medium text-white hover:bg-indigo-700 disabled:opacity-60" data-testid="hyper-connexion">
          {envoi && <Loader2 className="h-4 w-4 animate-spin" />}Se connecter
        </button>
      </form>
    </div>
  );
}

function NouvelleEglise({ modules, onFini }) {
  const [f, setF] = useState({ nom: '', code: '', villes: '', admin_identifiant: '', admin_mot_de_passe: '', modules_off: [] });
  const [envoi, setEnvoi] = useState(false);
  const code = f.code || f.nom.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
  const creer = async (e) => {
    e.preventDefault(); setEnvoi(true);
    try {
      await appel('/eglises', { method: 'POST', body: JSON.stringify({ ...f, code, villes: f.villes.split(',').map((v) => v.trim()).filter(Boolean) }) });
      toast.success(`Église « ${f.nom} » créée. Son Administrateur peut se connecter avec ${f.admin_identifiant}.`); onFini();
    } catch (err) { toast.error(err.message); } finally { setEnvoi(false); }
  };
  return (
    <form onSubmit={creer} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
        <label className="text-sm font-medium">Nom de l'église mère<input className={`${champ} mt-1`} value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} placeholder="Ex. : ICC Lyon-Grenoble" data-testid="ne-nom" /></label>
        <label className="text-sm font-medium">Code<input className={`${champ} mt-1`} value={code} onChange={(e) => setF({ ...f, code: e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) })} /></label>
      </div>
      <label className="block text-sm font-medium">Villes (églises locales), séparées par des virgules
        <input className={`${champ} mt-1`} value={f.villes} onChange={(e) => setF({ ...f, villes: e.target.value })} placeholder="Lyon, Grenoble" data-testid="ne-villes" />
      </label>
      <div className="rounded-xl border bg-slate-50 p-3">
        <p className="mb-2 text-sm font-semibold">Compte Administrateur de l'église</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Identifiant (e-mail)<input type="email" className={`${champ} mt-1`} value={f.admin_identifiant} onChange={(e) => setF({ ...f, admin_identifiant: e.target.value })} data-testid="ne-admin" /></label>
          <label className="text-sm">Mot de passe (8 caractères min.)<input type="text" className={`${champ} mt-1`} value={f.admin_mot_de_passe} onChange={(e) => setF({ ...f, admin_mot_de_passe: e.target.value })} data-testid="ne-mdp" /></label>
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold">Modules activés</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {modules.map((m) => (
            <label key={m.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={!f.modules_off.includes(m.id)}
                onChange={(e) => setF({ ...f, modules_off: e.target.checked ? f.modules_off.filter((x) => x !== m.id) : [...f.modules_off, m.id] })} />{m.label}
            </label>
          ))}
        </div>
      </div>
      <Button type="submit" disabled={envoi} className="w-full" data-testid="ne-creer">{envoi ? 'Création…' : "Créer l'église et son Administrateur"}</Button>
    </form>
  );
}

function ComptesEglise({ eglise, comptes, onChange }) {
  const [f, setF] = useState({ identifiant: '', mot_de_passe: '', role: 'super_admin', ville: eglise.villes?.[0] || '' });
  const liste = comptes.filter((c) => c.eglise === eglise.id);
  const ajouter = async (e) => {
    e.preventDefault();
    try { await appel(`/eglises/${eglise.id}/comptes`, { method: 'POST', body: JSON.stringify(f) }); toast.success('Compte créé.'); setF({ ...f, identifiant: '', mot_de_passe: '' }); onChange(); } catch (err) { toast.error(err.message); }
  };
  const maj = async (c, corps, message) => {
    try { await appel(`/eglises/${eglise.id}/comptes/${c.id}`, { method: 'PUT', body: JSON.stringify(corps) }); toast.success(message); onChange(); } catch (err) { toast.error(err.message); }
  };
  return (
    <div className="space-y-4">
      <div className="max-h-[40vh] overflow-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Identifiant</th><th className="px-3 py-2">Rôle</th><th className="px-3 py-2">Ville</th><th className="px-3 py-2 text-right">Actions</th></tr></thead>
          <tbody className="divide-y">
            {liste.map((c) => (
              <tr key={c.id} className={c.is_blocked ? 'opacity-50' : ''}>
                <td className="px-3 py-2 font-medium">{c.username}{c.is_blocked && <span className="ml-2 rounded bg-red-50 px-1.5 text-xs text-red-700">bloqué</span>}</td>
                <td className="px-3 py-2">{getRoleLabel(c.role)}</td>
                <td className="px-3 py-2">{c.city || '—'}</td>
                <td className="px-3 py-2">
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="ghost" title="Changer le mot de passe" onClick={() => { const m = window.prompt(`Nouveau mot de passe pour ${c.username} (8 caractères min.) :`); if (m) maj(c, { mot_de_passe: m }, 'Mot de passe changé.'); }}><KeyRound className="h-4 w-4" /></Button>
                    <Button size="sm" variant="ghost" title={c.is_blocked ? 'Débloquer' : 'Bloquer'} onClick={() => maj(c, { bloque: !c.is_blocked }, c.is_blocked ? 'Compte débloqué.' : 'Compte bloqué.')}>{c.is_blocked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}</Button>
                  </div>
                </td>
              </tr>
            ))}
            {!liste.length && <tr><td colSpan={4} className="px-3 py-6 text-center text-slate-500">Aucun compte.</td></tr>}
          </tbody>
        </table>
      </div>
      <form onSubmit={ajouter} className="grid gap-2 rounded-lg border bg-slate-50 p-3 sm:grid-cols-2">
        <p className="text-sm font-semibold sm:col-span-2">Ajouter un compte Administrateur</p>
        <input className={champ} placeholder="Identifiant (e-mail)" value={f.identifiant} onChange={(e) => setF({ ...f, identifiant: e.target.value })} />
        <input className={champ} placeholder="Mot de passe (8 caractères min.)" value={f.mot_de_passe} onChange={(e) => setF({ ...f, mot_de_passe: e.target.value })} />
        <select className={champ} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{ROLES.map((r) => <option key={r} value={r}>{getRoleLabel(r)}</option>)}</select>
        <select className={champ} value={f.ville} onChange={(e) => setF({ ...f, ville: e.target.value })}>
          <option value="">Sans ville (toutes)</option>{(eglise.villes || []).map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
        <Button type="submit" className="sm:col-span-2"><Plus className="mr-1.5 h-4 w-4" />Créer le compte</Button>
      </form>
    </div>
  );
}

function CouplageMec({ e, mec, onMaj }) {
  const [choix, setChoix] = useState('');
  const lies = e.mec_orgs || [];
  const libres = (mec?.organisations || []).filter((o) => !lies.some((l) => l.id === o.id));
  const coupler = () => {
    const o = mec.organisations.find((x) => x.id === choix);
    if (!o) return;
    onMaj(e, { mec_orgs: [...lies, { id: o.id, nom: o.nom }] }, `« ${o.nom} » couplée.`); setChoix('');
  };
  return (
    <div className="mt-4 border-t pt-4">
      <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700"><CalendarDays className="h-4 w-4 text-indigo-600" />My Events Church</p>
      {!mec?.configure && <p className="text-xs text-amber-700">Liaison non configurée (clé MEC_API_KEY absente).</p>}
      <div className="flex flex-wrap items-center gap-2">
        {lies.map((o) => (
          <span key={o.id} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 py-1 pl-3 pr-1 text-sm text-indigo-800 ring-1 ring-indigo-200">
            {o.nom || o.id}
            <button type="button" aria-label={`Découpler ${o.nom}`} className="rounded-full p-0.5 hover:bg-indigo-100"
              onClick={() => { if (window.confirm(`Découpler « ${o.nom} » ? Ses événements ne s'afficheront plus dans ${e.nom}.`)) onMaj(e, { mec_orgs: lies.filter((x) => x.id !== o.id) }, 'Organisation découplée.'); }}><X className="h-3.5 w-3.5" /></button>
          </span>
        ))}
        {!lies.length && <span className="text-sm text-slate-500">Aucune organisation couplée : la carte « Événements » n'apparaît pas.</span>}
      </div>
      {mec?.configure && libres.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          <select className={`${champ} max-w-xs`} value={choix} onChange={(x) => setChoix(x.target.value)} aria-label={`Organisation My Events Church pour ${e.nom}`} data-testid={`mec-choix-${e.id}`}>
            <option value="">Choisir une organisation…</option>
            {libres.map((o) => <option key={o.id} value={o.id}>{o.nom}{o.ville ? ` (${o.ville})` : ''}</option>)}
          </select>
          <Button size="sm" variant="outline" disabled={!choix} onClick={coupler} data-testid={`mec-coupler-${e.id}`}><Link2 className="mr-1.5 h-4 w-4" />Coupler</Button>
        </div>
      )}
    </div>
  );
}

function CarteEglise({ e, modules, mec, onMaj, onComptes, onOuvrir, onAcces }) {
  const off = e.modules_off || [];
  const basculer = (id, actif) => onMaj(e, { modules_off: actif ? off.filter((x) => x !== id) : [...off, id] }, actif ? 'Module activé.' : 'Module désactivé.');
  return (
    <article className={`rounded-2xl border bg-white p-5 shadow-sm ${e.actif === false ? 'border-red-200' : 'border-slate-200'}`} data-testid={`eglise-${e.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900"><Building2 className="h-5 w-5 text-indigo-600" />{e.nom}</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Code <b>{e.id}</b>{e.principale && ' · église d\'origine (données actuelles)'}
            {e.actif === false && <span className="ml-2 rounded bg-red-50 px-1.5 py-0.5 font-medium text-red-700">suspendue</span>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => onOuvrir(e)} disabled={e.actif === false} data-testid={`ouvrir-${e.id}`}><Eye className="mr-1.5 h-4 w-4" />Ouvrir l'espace</Button>
          <Button size="sm" variant="outline" onClick={() => onAcces(e)} data-testid={`acces-${e.id}`}><KeyRound className="mr-1.5 h-4 w-4" />Key Users et STARS</Button>
          <Button size="sm" variant="outline" onClick={() => onComptes(e)}><Users className="mr-1.5 h-4 w-4" />Comptes</Button>
          {!e.principale && (
            <Button size="sm" variant="outline" className={e.actif === false ? 'text-emerald-700' : 'text-red-600'}
              onClick={() => { if (e.actif === false || window.confirm(`Suspendre « ${e.nom} » ? Plus personne de cette église ne pourra se connecter (les données sont conservées).`)) onMaj(e, { actif: e.actif === false }, e.actif === false ? 'Église réactivée.' : 'Église suspendue.'); }}>
              <Power className="mr-1.5 h-4 w-4" />{e.actif === false ? 'Réactiver' : 'Suspendre'}
            </Button>
          )}
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[['Comptes', e.comptes], ['Villes', e.villes?.length || 0], ['Nouveaux arrivants', e.nouveaux_arrivants], ['STARS', e.stars]].map(([l, v]) => (
          <div key={l} className="rounded-lg bg-slate-50 px-3 py-2"><dt className="text-xs text-slate-500">{l}</dt><dd className="text-lg font-semibold tabular-nums text-slate-900">{v ?? '–'}</dd></div>
        ))}
      </dl>
      {e.villes?.length > 0 && <p className="mt-2 text-xs text-slate-500">Villes : {e.villes.join(', ')}</p>}
      <div className="mt-4 border-t pt-4">
        <p className="mb-2 text-sm font-semibold text-slate-700">Modules</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((m) => {
            const actif = !off.includes(m.id);
            return (
              <label key={m.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                <span className={actif ? 'text-slate-800' : 'text-slate-400'}>{m.label}</span>
                <Switch checked={actif} onCheckedChange={(v) => basculer(m.id, v)} aria-label={`${m.label} pour ${e.nom}`} data-testid={`module-${e.id}-${m.id}`} />
              </label>
            );
          })}
        </div>
      </div>
      <CouplageMec e={e} mec={mec} onMaj={onMaj} />
    </article>
  );
}

function AccesEglise({ eglise }) {
  const api = useMemo(() => {
    const b = `/eglises/${eglise.id}/acces`;
    return {
      liste: () => appel(b),
      creer: (corps) => appel(b, { method: 'POST', body: JSON.stringify(corps) }),
      maj: (id, corps) => appel(`${b}/${id}`, { method: 'PUT', body: JSON.stringify(corps) }),
      mdp: (id) => appel(`${b}/${id}/mot-de-passe`, { method: 'POST' }),
      supprimer: (id) => appel(`${b}/${id}`, { method: 'DELETE' }),
    };
  }, [eglise.id]);
  return <GestionAcces api={api} />;
}

/** Accès communs de la page de connexion (Administrateur commun, accès ville commun) : à couper une fois les Key Users créés. */
function AccesCommuns() {
  const [r, setR] = useState(null);
  useEffect(() => { appel('/acces-partages').then(setR).catch(() => {}); }, []);
  if (!r) return null;
  const changer = async (cle, v) => {
    if (!v && !window.confirm(cle === 'complet'
      ? "Couper l'accès Administrateur commun ? Il ne fonctionnera plus. Vous gardez l'Espace Gestion avec vos identifiants Hyper Admin."
      : "Couper l'accès ville commun ? Chaque personne devra utiliser son accès Key User ou STARS.")) return;
    const n = { ...r, [cle]: v };
    try { await appel('/acces-partages', { method: 'PUT', body: JSON.stringify(n) }); setR(n); toast.success(v ? 'Accès rouvert.' : 'Accès coupé.'); } catch (e) { toast.error(e.message); }
  };
  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4" data-testid="acces-communs">
      <p className="text-sm font-semibold text-slate-900">Accès communs de la page de connexion</p>
      <p className="mt-0.5 text-sm text-slate-600">Gardez-les le temps de créer les Key Users, puis coupez-les : chacun se connecte alors avec son propre accès.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {[['complet', 'Administrateur commun (accès complet)'], ['ville', 'Accès ville commun']].map(([cle, l]) => (
          <label key={cle} className="flex items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 text-sm">
            <span className={r[cle] ? 'text-slate-800' : 'text-slate-400'}>{l}<span className="ml-2 text-xs">{r[cle] ? 'ouvert' : 'coupé'}</span></span>
            <Switch checked={r[cle]} onCheckedChange={(v) => changer(cle, v)} aria-label={l} data-testid={`acces-commun-${cle}`} />
          </label>
        ))}
      </div>
    </section>
  );
}

/** Espace Hyper Admin : toutes les églises de la plateforme, leurs comptes et leurs modules. */
export default function HyperAdminPage() {
  const connecte = !!lireJeton();
  const [vue, setVue] = useState('eglises');
  const [eglises, setEglises] = useState(null);
  const [modules, setModules] = useState([]);
  const [mec, setMec] = useState(null);
  const [comptes, setComptes] = useState([]);
  const [journal, setJournal] = useState([]);
  const [recharge, setRecharge] = useState(0);
  const [creation, setCreation] = useState(false);
  const [comptesDe, setComptesDe] = useState(null);
  const [accesDe, setAccesDe] = useState(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    document.title = 'Hyper Admin · MyChurchApp';
    if (!connecte) return;
    appel('/modules').then(setModules).catch(() => {});
    appel('/mec/organisations').then(setMec).catch(() => setMec({ configure: false, organisations: [] }));
    appel('/eglises').then(setEglises).catch((e) => toast.error(e.message));
    appel('/comptes').then(setComptes).catch(() => {});
    appel('/journal').then(setJournal).catch(() => {});
  }, [connecte, recharge]);

  const tousComptes = useMemo(() => {
    const t = q.trim().toLowerCase();
    return comptes.filter((c) => !t || `${c.username} ${c.eglise_nom} ${c.city} ${getRoleLabel(c.role)}`.toLowerCase().includes(t));
  }, [comptes, q]);

  if (!connecte) return <Connexion />;

  const maj = async (e, corps, message) => {
    try { await appel(`/eglises/${e.id}`, { method: 'PUT', body: JSON.stringify(corps) }); toast.success(message); setRecharge((x) => x + 1); } catch (err) { toast.error(err.message); }
  };
  const ouvrir = async (e) => {
    if (!window.confirm(`Ouvrir l'espace de « ${e.nom} » en tant qu'Administrateur ? La session ouverte dans ce navigateur sera remplacée.`)) return;
    try { const d = await appel(`/eglises/${e.id}/ouvrir`, { method: 'POST' }); openLoginSession(d.token); window.location.href = '/tableau-de-bord'; } catch (err) { toast.error(err.message); }
  };
  const quitter = () => { try { sessionStorage.removeItem(CLE); } catch { /* */ } window.location.reload(); };

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-slate-950 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600"><ShieldCheck className="h-5 w-5" /></span>
            <div><p className="font-bold">Hyper Admin</p><p className="text-xs text-white/60">MyChurchApp · toutes les églises</p></div>
          </div>
          <button type="button" onClick={quitter} className="inline-flex h-9 items-center gap-2 rounded-md border border-white/20 px-3 text-sm hover:bg-white/10"><LogOut className="h-4 w-4" />Se déconnecter</button>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto whitespace-nowrap px-4 sm:px-6" aria-label="Sections">
          {[['eglises', 'Églises'], ['site', 'Site public'], ['import', 'Import de données'], ['comptes', 'Tous les comptes'], ['journal', 'Journal']].map(([id, l]) => (
            <button key={id} type="button" onClick={() => setVue(id)} aria-current={vue === id ? 'page' : undefined}
              className={`rounded-t-lg px-4 py-2.5 text-sm font-medium ${vue === id ? 'bg-slate-100 text-slate-900' : 'text-white/70 hover:text-white'}`}>{l}</button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6">
        {vue === 'eglises' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-600">Chaque église a ses propres données, comptes et modules. Les données d'ICC BFC-Italie restent telles quelles.</p>
              <Button onClick={() => setCreation(true)} data-testid="nouvelle-eglise"><Plus className="mr-1.5 h-4 w-4" />Nouvelle église</Button>
            </div>
            <AccesCommuns />
            {!eglises && <div className="h-64 animate-pulse rounded-2xl bg-white" />}
            {eglises?.map((e) => <CarteEglise key={e.id} e={e} modules={modules} mec={mec} onMaj={maj} onComptes={setComptesDe} onOuvrir={ouvrir} onAcces={setAccesDe} />)}
          </>
        )}

        {vue === 'site' && <SiteEditeur appel={appel} />}
        {vue === 'import' && <ImportDonnees appel={appel} eglises={eglises} />}

        {vue === 'comptes' && (
          <section className="rounded-2xl border bg-white p-4 shadow-sm">
            <label className="relative mb-3 block max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input className={`${champ} pl-9`} placeholder="Rechercher un compte, une église, une ville…" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="text-left text-xs uppercase text-slate-500"><tr><th className="py-2">Église</th><th>Identifiant</th><th>Rôle</th><th>Ville</th><th>État</th></tr></thead>
                <tbody className="divide-y">
                  {tousComptes.map((c) => (
                    <tr key={`${c.eglise}-${c.id}`}><td className="py-2 pr-3">{c.eglise_nom}</td><td className="pr-3 font-medium">{c.username}</td><td className="pr-3">{getRoleLabel(c.role)}</td><td className="pr-3">{c.city || '—'}</td><td>{c.is_blocked ? <span className="text-red-700">bloqué</span> : <span className="text-emerald-700">actif</span>}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {vue === 'journal' && (
          <section className="rounded-2xl border bg-white p-4 shadow-sm">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-slate-500"><tr><th className="py-2">Quand</th><th>Action</th><th>Église</th></tr></thead>
              <tbody className="divide-y">
                {journal.map((j) => (
                  <tr key={j.id}><td className="py-2 pr-3 whitespace-nowrap">{new Date(j.le).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</td><td className="pr-3">{j.type.replace(/_/g, ' ')}{j.champs ? ` (${j.champs.join(', ')})` : ''}</td><td>{j.nom || j.code || '—'}</td></tr>
                ))}
                {!journal.length && <tr><td colSpan={3} className="py-6 text-center text-slate-500">Rien pour l'instant.</td></tr>}
              </tbody>
            </table>
          </section>
        )}
      </main>

      <Dialog open={creation} onOpenChange={setCreation}>
        <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
          <DialogHeader><DialogTitle>Nouvelle église</DialogTitle></DialogHeader>
          <NouvelleEglise modules={modules} onFini={() => { setCreation(false); setRecharge((x) => x + 1); }} />
        </DialogContent>
      </Dialog>
      <Dialog open={!!accesDe} onOpenChange={(o) => !o && setAccesDe(null)}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>Key Users et STARS · {accesDe?.nom}</DialogTitle></DialogHeader>
          {accesDe && <AccesEglise eglise={accesDe} />}
        </DialogContent>
      </Dialog>
      <Dialog open={!!comptesDe} onOpenChange={(o) => !o && setComptesDe(null)}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>Comptes · {comptesDe?.nom}</DialogTitle></DialogHeader>
          <p className="-mt-2 text-sm text-slate-500">Tous les comptes de l'église. Seuls les Administrateurs, les Key Users et les STARS peuvent se connecter ; les anciens comptes restent comme fiches.</p>
          {comptesDe && <ComptesEglise eglise={comptesDe} comptes={comptes} onChange={() => setRecharge((x) => x + 1)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
