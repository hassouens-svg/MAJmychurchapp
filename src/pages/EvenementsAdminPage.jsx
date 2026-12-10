import React, { useState } from 'react';
import { toast } from 'sonner';
import { CalendarPlus, ExternalLink, Eye, EyeOff, Link2, Loader2, LogOut, Trash2 } from 'lucide-react';
import AppShell from '../components/AppShell';
import { Button } from '../components/ui/button';
import { ListePlanning, useCalendrier } from '../components/EvenementsDialog';
import { useEglise } from '../lib/eglise';

const API = import.meta.env.VITE_BACKEND_URL || '';
const CLE = 'mec_session';
const champ = 'h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15';
const lireSession = () => { try { return JSON.parse(sessionStorage.getItem(CLE) || 'null'); } catch { return null; } };
const garder = (s) => { try { if (s) sessionStorage.setItem(CLE, JSON.stringify(s)); else sessionStorage.removeItem(CLE); } catch { /* */ } };

async function appel(chemin, options = {}, mec = null) {
  const entetes = { Authorization: `Bearer ${localStorage.getItem('token') || ''}`, 'Content-Type': 'application/json' };
  if (mec) entetes['X-MEC-Token'] = mec.access_token;
  const r = await fetch(`${API}/api${chemin}`, { ...options, headers: entetes });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(typeof d.detail === 'string' ? d.detail : 'Action impossible.'); e.statut = r.status; throw e; }
  return d;
}

function Connexion({ onConnecte }) {
  const [email, setEmail] = useState('');
  const [mdp, setMdp] = useState('');
  const [voir, setVoir] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');
  const envoyer = async (e) => {
    e.preventDefault(); setEnvoi(true); setErreur('');
    try { const s = await appel('/evenements/connexion', { method: 'POST', body: JSON.stringify({ email, mot_de_passe: mdp }) }); garder(s); onConnecte(s); }
    catch (err) { setErreur(err.message); } finally { setEnvoi(false); }
  };
  return (
    <form onSubmit={envoyer} className="max-w-md space-y-3 rounded-2xl border bg-white p-5 shadow-sm" noValidate>
      <div>
        <h2 className="text-lg font-semibold">Connexion à My Events Church</h2>
        <p className="text-sm text-slate-600">Entrez les identifiants d'un compte My Events Church (responsable de l'église) pour créer des événements et des activités du planning.</p>
      </div>
      <label className="block text-sm font-medium">E-mail<input id="mec-email" type="email" autoComplete="username" className={`${champ} mt-1`} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="block text-sm font-medium">Mot de passe
        <span className="relative mt-1 block">
          <input id="mec-mdp" type={voir ? 'text' : 'password'} autoComplete="current-password" className={`${champ} pr-10`} value={mdp} onChange={(e) => setMdp(e.target.value)} />
          <button type="button" onClick={() => setVoir((x) => !x)} aria-label={voir ? 'Masquer' : 'Afficher'} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400">{voir ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
        </span>
      </label>
      {erreur && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erreur}</p>}
      <Button type="submit" disabled={envoi} className="w-full" data-testid="mec-connexion">{envoi && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Se connecter</Button>
      <p className="text-xs text-slate-500">Votre mot de passe n'est pas enregistré dans MyChurchApp : la session reste dans ce navigateur jusqu'à sa fermeture.</p>
    </form>
  );
}

function Formulaire({ organisations, executer, onCree }) {
  const vide = { type: 'evenement', organisation_id: organisations.length === 1 ? organisations[0].id : '', titre: '', date: '', date_fin: '', heure: '', lieu: '', ville: '', ministere: '', commentaire: '', description: '' };
  const [f, setF] = useState(vide);
  const [envoi, setEnvoi] = useState(false);
  const maj = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const creer = async (e) => {
    e.preventDefault(); setEnvoi(true);
    try {
      await executer((mec) => appel('/evenements', { method: 'POST', body: JSON.stringify(f) }, mec));
      toast.success(f.type === 'evenement' ? 'Événement publié sur My Events Church.' : 'Activité ajoutée au planning.');
      setF({ ...vide, type: f.type, organisation_id: f.organisation_id }); onCree();
    } catch (err) { toast.error(err.message); } finally { setEnvoi(false); }
  };
  const evt = f.type === 'evenement';
  return (
    <form onSubmit={creer} className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarPlus className="h-5 w-5 text-indigo-600" />Ajouter</h2>
        <div role="radiogroup" className="inline-flex rounded-lg bg-slate-100 p-1">
          {[['evenement', 'Un événement'], ['planning', 'Une activité du planning']].map(([id, l]) => (
            <button key={id} type="button" role="radio" aria-checked={f.type === id} onClick={() => setF({ ...f, type: id })} data-testid={`type-${id}`}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${f.type === id ? 'bg-white shadow-sm' : 'text-slate-600'}`}>{l}</button>
          ))}
        </div>
      </div>
      {organisations.length > 1 && (
        <label className="block text-sm font-medium">Église (My Events Church)
          <select className={`${champ} mt-1`} value={f.organisation_id} onChange={maj('organisation_id')} required>
            <option value="">Choisir…</option>{organisations.map((o) => <option key={o.id} value={o.id}>{o.nom}</option>)}
          </select>
        </label>
      )}
      <label className="block text-sm font-medium">Titre<input className={`${champ} mt-1`} value={f.titre} onChange={maj('titre')} required data-testid="f-titre" /></label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm font-medium">{evt ? 'Date' : 'Date de début'}<input type="date" className={`${champ} mt-1`} value={f.date} onChange={maj('date')} required data-testid="f-date" /></label>
        {evt
          ? <label className="text-sm font-medium">Heure<input type="time" className={`${champ} mt-1`} value={f.heure} onChange={maj('heure')} /></label>
          : <label className="text-sm font-medium">Date de fin<input type="date" className={`${champ} mt-1`} value={f.date_fin} onChange={maj('date_fin')} /></label>}
        {evt
          ? <label className="text-sm font-medium">Lieu<input className={`${champ} mt-1`} value={f.lieu} onChange={maj('lieu')} /></label>
          : <label className="text-sm font-medium">Ville<input className={`${champ} mt-1`} value={f.ville} onChange={maj('ville')} /></label>}
      </div>
      {!evt && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">Ministère<input className={`${champ} mt-1`} value={f.ministere} onChange={maj('ministere')} placeholder="Ex. : Jeunesse" /></label>
          <label className="text-sm font-medium">Commentaire<input className={`${champ} mt-1`} value={f.commentaire} onChange={maj('commentaire')} /></label>
        </div>
      )}
      <label className="block text-sm font-medium">Description<textarea rows={3} className={`${champ} mt-1 h-auto py-2`} value={f.description} onChange={maj('description')} /></label>
      <Button type="submit" disabled={envoi} data-testid="f-creer">{envoi && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{evt ? "Publier l'événement" : "Ajouter au planning"}</Button>
      {evt && <p className="text-xs text-slate-500">Pour l'affiche, les questions du formulaire d'inscription ou l'envoi par e-mail, ouvrez My Events Church.</p>}
    </form>
  );
}

/** Événements : l'Administrateur se connecte à My Events Church pour créer événements et activités du planning. */
export default function EvenementsAdminPage() {
  const eglise = useEglise();
  const [session, setSession] = useState(lireSession);
  const [recharge, setRecharge] = useState(0);
  const { donnees, erreur } = useCalendrier(true, recharge);
  const organisations = donnees?.organisations || [];

  // Exécute une action ; si le jeton My Events Church a expiré, il est renouvelé une fois.
  const executer = async (action) => {
    try { return await action(session); } catch (err) {
      if (err.statut !== 401 || !session?.refresh_token) throw err;
      try {
        const s = await appel('/evenements/rafraichir', { method: 'POST', body: JSON.stringify({ refresh_token: session.refresh_token }) });
        garder(s); setSession(s); return await action(s);
      } catch { garder(null); setSession(null); throw new Error('Session My Events Church expirée. Reconnectez-vous.'); }
    }
  };
  const supprimer = async (type, id, titre) => {
    if (!window.confirm(`Supprimer « ${titre} » de My Events Church ?`)) return;
    try { await executer((mec) => appel('/evenements/supprimer', { method: 'POST', body: JSON.stringify({ type, id }) }, mec)); toast.success('Supprimé.'); setRecharge((x) => x + 1); }
    catch (err) { toast.error(err.message); }
  };
  const ouvrirMec = () => {
    const site = (donnees?.site || '').replace(/\/$/, '');
    if (!site) { toast.error("L'adresse de My Events Church n'est pas configurée."); return; }
    const h = new URLSearchParams({ access_token: session.access_token, refresh_token: session.refresh_token, next: '/app/planning' });
    window.open(`${site}/connexion-externe#${h.toString()}`, '_blank', 'noopener');
  };
  const quitter = () => { garder(null); setSession(null); };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Événements</h1>
            <p className="text-sm text-slate-600">Les événements et le planning de {eglise.nom} viennent de My Events Church. Ils s'affichent dans la carte « Événements » de l'accueil.</p>
          </div>
          {session && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200">
                Connecté : {session.utilisateur?.email}{session.organisation?.name ? ` · ${session.organisation.name}` : ''}
              </span>
              <Button size="sm" variant="outline" onClick={ouvrirMec} data-testid="ouvrir-mec"><ExternalLink className="mr-1.5 h-4 w-4" />Ouvrir My Events Church</Button>
              <Button size="sm" variant="ghost" onClick={quitter}><LogOut className="mr-1.5 h-4 w-4" />Déconnecter</Button>
            </div>
          )}
        </header>

        {erreur && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erreur}</p>}
        {donnees && !donnees.couple && (
          <p className="flex items-center gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
            <Link2 className="h-4 w-4 shrink-0" />Votre église n'est pas encore couplée à My Events Church. Le couplage se fait dans l'espace Hyper Admin.
          </p>
        )}

        {donnees?.couple && (session
          ? <Formulaire organisations={organisations} executer={executer} onCree={() => setRecharge((x) => x + 1)} />
          : <Connexion onConnecte={setSession} />)}

        {donnees?.couple && (
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="space-y-2">
              <h2 className="font-semibold">Prochains événements ({donnees.evenements.length})</h2>
              {!donnees.evenements.length && <p className="text-sm text-slate-500">Aucun événement à venir.</p>}
              <ul className="divide-y rounded-xl border bg-white">
                {donnees.evenements.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 px-3 py-2.5">
                    <span className="w-24 shrink-0 text-sm tabular-nums text-slate-600">{new Date(`${e.event_date}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: '2-digit' })}</span>
                    <div className="min-w-0 flex-1"><p className="truncate font-medium">{e.title}</p>{organisations.length > 1 && <p className="text-xs text-slate-500">{e.organisation}</p>}</div>
                    {e.public_url && <a href={e.public_url} target="_blank" rel="noopener noreferrer" aria-label="Voir" className="p-1 text-slate-500 hover:text-indigo-700"><ExternalLink className="h-4 w-4" /></a>}
                    {session && <button type="button" aria-label={`Supprimer ${e.title}`} onClick={() => supprimer('evenement', e.id, e.title)} className="p-1 text-slate-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>}
                  </li>
                ))}
              </ul>
            </section>
            <section className="space-y-2">
              <h2 className="font-semibold">Planning ({donnees.planning.length})</h2>
              <ListePlanning planning={donnees.planning} avecOrg={organisations.length > 1}
                actions={session ? (p) => <button type="button" aria-label={`Supprimer ${p.title}`} onClick={() => supprimer('planning', p.id, p.title)} className="p-1 text-slate-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button> : undefined} />
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
