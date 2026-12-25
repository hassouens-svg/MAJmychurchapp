import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Copy, KeyRound, Loader2, Lock, Mail, Plus, Search, Shield, Star, Trash2, Unlock } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { MODULES_STARS, TOUT } from '../lib/niveaux';

const champ = 'h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15';
const nomModule = (id) => (id === TOUT ? 'Tous les modules' : MODULES_STARS.find((m) => m.id === id)?.nom || id);

/**
 * Accès Key User (niveau 2) et STARS (niveau 3).
 * `api` : { liste, creer, maj, mdp, supprimer } — appels de l'application (Key User) ou de l'Hyper Admin.
 * La liste renvoie `ville_imposee` pour un Key User : il ne gère que sa ville.
 */
export default function GestionAcces({ api, moi = null }) {
  const [donnees, setDonnees] = useState(null);
  const [q, setQ] = useState('');
  const [ville, setVille] = useState('');
  const [creation, setCreation] = useState(null); // 'key_user' | 'stars'
  const [resultat, setResultat] = useState(null); // identifiants à transmettre (pas d'e-mail)
  const [edition, setEdition] = useState(null);

  const charger = useCallback(() => api.liste().then(setDonnees).catch((e) => toast.error(e.message)), [api]);
  useEffect(() => { charger(); }, [charger]);

  const villeImposee = donnees?.ville_imposee || null;
  const villes = donnees?.villes || [];
  const liste = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (donnees?.comptes || []).filter((a) => (!ville || a.ville === ville)
      && (!t || `${a.nom} ${a.email} ${a.ville} ${a.modules.map(nomModule).join(' ')}`.toLowerCase().includes(t)));
  }, [donnees, q, ville]);

  const action = async (promesse, message) => {
    try { const r = await promesse; if (message) toast.success(message); charger(); return r; } catch (e) { toast.error(e.message); return null; }
  };
  const nouveauMdp = async (a) => {
    if (!window.confirm(`Créer un nouveau mot de passe pour ${a.email} ? L'ancien ne fonctionnera plus.`)) return;
    const r = await action(api.mdp(a.id));
    if (r) setResultat({ email: a.email, mot_de_passe: r.mot_de_passe, mail_envoye: r.mail_envoye, nouveau: true });
  };
  const supprimer = (a) => {
    if (window.confirm(`Supprimer l'accès de ${a.nom || a.email} ? La personne ne pourra plus se connecter. Les données qu'elle a saisies restent.`)) action(api.supprimer(a.id), 'Accès supprimé.');
  };

  if (!donnees) return <div className="h-48 animate-pulse rounded-xl bg-slate-100" />;
  const keyUsers = liste.filter((a) => a.niveau === 'key_user');
  const stars = liste.filter((a) => a.niveau === 'stars');

  return (
    <div className="space-y-5" data-testid="gestion-acces">
      <div className="grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={() => setCreation('key_user')} data-testid="creer-key-user"
          className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-indigo-400 hover:shadow">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white"><Shield className="h-5 w-5" /></span>
          <span><span className="block font-semibold text-slate-900">Nouveau Key User</span><span className="block text-sm text-slate-600">Voit et gère tout pour {villeImposee || 'une ville'}, crée des accès.</span></span>
        </button>
        <button type="button" onClick={() => setCreation('stars')} data-testid="creer-stars"
          className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-amber-400 hover:shadow">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-white"><Star className="h-5 w-5" /></span>
          <span><span className="block font-semibold text-slate-900">Nouvel accès STARS</span><span className="block text-sm text-slate-600">Seulement les modules choisis, pour {villeImposee || 'une ville'}.</span></span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <label className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className={`${champ} pl-9`} placeholder="Rechercher un nom, une adresse, un module…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        {!villeImposee && villes.length > 1 && (
          <select className={`${champ} w-auto`} value={ville} onChange={(e) => setVille(e.target.value)} aria-label="Ville">
            <option value="">Toutes les villes</option>{villes.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        )}
      </div>

      {[['Key Users', keyUsers, 'key_user'], ['STARS', stars, 'stars']].map(([titre, l, niveau]) => (
        <section key={niveau} className="rounded-xl border bg-white shadow-sm">
          <h3 className="flex items-center justify-between border-b px-4 py-3 text-sm font-semibold text-slate-900">{titre}<span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{l.length}</span></h3>
          <ul className="divide-y">
            {l.map((a) => (
              <li key={a.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${a.bloque ? 'opacity-55' : ''}`} data-testid={`acces-${a.email}`}>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">{a.nom || a.email}{a.bloque && <span className="ml-2 rounded bg-red-50 px-1.5 py-0.5 text-[11px] font-medium text-red-700">bloqué</span>}</p>
                  <p className="truncate text-xs text-slate-500">{a.email} · {a.ville}</p>
                  {niveau === 'stars' && (
                    <div className="mt-1.5 flex flex-wrap gap-1">{a.modules.map((m) => <span key={m} className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">{nomModule(m)}</span>)}</div>
                  )}
                </div>
                <div className="flex shrink-0 gap-0.5">
                  {niveau === 'stars' && <Button size="sm" variant="ghost" onClick={() => setEdition(a)} title="Modules">Modules</Button>}
                  <Button size="sm" variant="ghost" onClick={() => nouveauMdp(a)} title="Nouveau mot de passe" aria-label="Nouveau mot de passe"><KeyRound className="h-4 w-4" /></Button>
                  {a.id !== moi && <Button size="sm" variant="ghost" onClick={() => action(api.maj(a.id, { bloque: !a.bloque }), a.bloque ? 'Accès débloqué.' : 'Accès bloqué.')} title={a.bloque ? 'Débloquer' : 'Bloquer'} aria-label={a.bloque ? 'Débloquer' : 'Bloquer'}>{a.bloque ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}</Button>}
                  {a.id !== moi && <Button size="sm" variant="ghost" onClick={() => supprimer(a)} title="Supprimer" aria-label="Supprimer" className="text-red-600 hover:text-red-700"><Trash2 className="h-4 w-4" /></Button>}
                </div>
              </li>
            ))}
            {!l.length && <li className="px-4 py-6 text-center text-sm text-slate-500">Aucun accès {titre} pour l'instant.</li>}
          </ul>
        </section>
      ))}

      <Dialog open={!!creation} onOpenChange={(o) => !o && setCreation(null)}>
        <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
          <DialogHeader><DialogTitle>{creation === 'stars' ? 'Nouvel accès STARS' : 'Nouveau Key User'}</DialogTitle></DialogHeader>
          {creation && (
            <FormulaireAcces niveau={creation} villes={villes} villeImposee={villeImposee}
              onCreer={async (corps) => { const r = await action(api.creer(corps), 'Accès créé.'); if (r) { setCreation(null); setResultat({ email: r.acces.email, mot_de_passe: r.mot_de_passe, mail_envoye: r.mail_envoye }); } }} />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!edition} onOpenChange={(o) => !o && setEdition(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Modules de {edition?.nom || edition?.email}</DialogTitle></DialogHeader>
          {edition && <ChoixModules valeur={edition.modules} onValider={async (m) => { const r = await action(api.maj(edition.id, { modules: m }), 'Modules mis à jour.'); if (r) setEdition(null); }} />}
        </DialogContent>
      </Dialog>

      <Dialog open={!!resultat} onOpenChange={(o) => !o && setResultat(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{resultat?.nouveau ? 'Nouveau mot de passe' : 'Accès prêt'}</DialogTitle></DialogHeader>
          {resultat && (resultat.mail_envoye ? (
            <p className="flex gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800"><Mail className="mt-0.5 h-4 w-4 shrink-0" />Les identifiants ont été envoyés par e-mail à {resultat.email}.</p>
          ) : (
            <div className="space-y-3 text-sm">
              <p className="rounded-lg bg-amber-50 p-3 text-amber-900">L'envoi d'e-mails n'est pas encore branché. Transmettez ces identifiants à la personne. <b>Ils ne seront plus affichés.</b></p>
              <dl className="grid grid-cols-[auto,1fr] gap-x-3 gap-y-2 rounded-lg border p-3">
                <dt className="text-slate-500">Identifiant</dt><dd className="font-semibold">{resultat.email}</dd>
                <dt className="text-slate-500">Mot de passe</dt><dd className="font-mono font-semibold" data-testid="mot-de-passe-genere">{resultat.mot_de_passe}</dd>
              </dl>
              <Button variant="outline" className="w-full" onClick={() => { navigator.clipboard?.writeText(`Identifiant : ${resultat.email}\nMot de passe : ${resultat.mot_de_passe}\nConnexion : ${window.location.origin}`); toast.success('Copié.'); }}>
                <Copy className="mr-1.5 h-4 w-4" />Copier pour l'envoyer
              </Button>
            </div>
          ))}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ChoixModules({ valeur = [], onValider }) {
  const [m, setM] = useState(valeur.includes(TOUT) ? MODULES_STARS.map((x) => x.id) : valeur);
  const tout = m.length === MODULES_STARS.length;
  const basculer = (id) => setM((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const contenu = (
    <div className="space-y-2">
      <label className="flex items-center gap-2 rounded-md border bg-slate-50 px-3 py-2 text-sm font-semibold">
        <input type="checkbox" checked={tout} onChange={() => setM(tout ? [] : MODULES_STARS.map((x) => x.id))} />Tous les modules
      </label>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {MODULES_STARS.map((x) => (
          <label key={x.id} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
            <input type="checkbox" checked={m.includes(x.id)} onChange={() => basculer(x.id)} data-testid={`module-${x.id}`} />{x.nom}
          </label>
        ))}
      </div>
      <p className="text-xs text-slate-500">« Événements » est ouvert à tout le monde.</p>
    </div>
  );
  return (
    <div className="space-y-4">
      {contenu}
      <Button className="w-full" disabled={!m.length} onClick={() => onValider(tout ? [TOUT] : m)}>Enregistrer</Button>
    </div>
  );
}

function FormulaireAcces({ niveau, villes, villeImposee, onCreer }) {
  const [f, setF] = useState({ nom: '', email: '', ville: villeImposee || (villes.length === 1 ? villes[0] : '') });
  const [modules, setModules] = useState([]);
  const [envoi, setEnvoi] = useState(false);
  const tout = modules.length === MODULES_STARS.length;
  const valider = async (e) => {
    e.preventDefault();
    setEnvoi(true);
    await onCreer({ niveau, nom: f.nom, email: f.email, ville: villeImposee || f.ville, modules: niveau === 'stars' ? (tout ? [TOUT] : modules) : [] });
    setEnvoi(false);
  };
  return (
    <form onSubmit={valider} className="space-y-3" noValidate>
      <label className="block text-sm font-medium text-slate-700">Nom et prénom
        <input className={`${champ} mt-1`} value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} autoComplete="off" data-testid="acces-nom" />
      </label>
      <label className="block text-sm font-medium text-slate-700">Adresse e-mail (identifiant)
        <input type="email" className={`${champ} mt-1`} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="off" data-testid="acces-email" />
      </label>
      <label className="block text-sm font-medium text-slate-700">Ville
        {villeImposee ? <p className="mt-1 flex h-10 items-center rounded-md border bg-slate-50 px-3 text-sm">{villeImposee}</p> : (
          <select className={`${champ} mt-1`} value={f.ville} onChange={(e) => setF({ ...f, ville: e.target.value })} data-testid="acces-ville">
            <option value="">Choisir…</option>{villes.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        )}
      </label>
      {niveau === 'stars' && (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium text-slate-700">Modules</legend>
          <label className="flex items-center gap-2 rounded-md border bg-slate-50 px-3 py-2 text-sm font-semibold">
            <input type="checkbox" checked={tout} onChange={() => setModules(tout ? [] : MODULES_STARS.map((x) => x.id))} />Tous les modules
          </label>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {MODULES_STARS.map((x) => (
              <label key={x.id} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                <input type="checkbox" checked={modules.includes(x.id)} data-testid={`module-${x.id}`}
                  onChange={() => setModules((m) => (m.includes(x.id) ? m.filter((y) => y !== x.id) : [...m, x.id]))} />{x.nom}
              </label>
            ))}
          </div>
          <p className="text-xs text-slate-500">« Événements » est ouvert à tout le monde.</p>
        </fieldset>
      )}
      <p className="rounded-md bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
        Un mot de passe est créé automatiquement et envoyé à cette adresse par e-mail. Tant que l'envoi d'e-mails n'est pas branché, il s'affiche une seule fois après la création.
      </p>
      <Button type="submit" className="w-full" disabled={envoi || (niveau === 'stars' && !modules.length)} data-testid="acces-creer">
        {envoi ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />}Créer l'accès
      </Button>
    </form>
  );
}
