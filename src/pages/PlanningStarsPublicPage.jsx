import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CalendarDays, Check, ChevronLeft, LayoutGrid, Loader2, MapPin, Search, UserPlus, Users, X } from 'lucide-react';
import { enteteEglise } from '../lib/eglise';
import { couleurDept, dateLongue } from '../lib/stars';

/**
 * Lien public d'un planning d'événement STARS : chacun choisit son département, son nom
 * (ou l'écrit s'il n'est pas dans la liste), son rôle et un commentaire.
 */
const API = `${import.meta.env.VITE_BACKEND_URL || ''}/api/public/stars-planning`;
const champ = 'h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-[15px] text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15';
const sansAccent = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function PlanningStarsPublicPage() {
  const { jeton } = useParams();
  const [p, setP] = useState(null);
  const [erreur, setErreur] = useState('');
  const [dept, setDept] = useState('');
  const [rechercheDept, setRechercheDept] = useState('');
  const [starId, setStarId] = useState('');
  const [manuel, setManuel] = useState(false);
  const [nom, setNom] = useState('');
  const [role, setRole] = useState('');
  const [commentaire, setCommentaire] = useState('');
  const [moments, setMoments] = useState([]);
  const [badge, setBadge] = useState('');
  const [reponsesQ, setReponsesQ] = useState({});
  const [deja, setDeja] = useState(null); // inscriptions existantes quand la personne est déjà inscrite
  const [envoi, setEnvoi] = useState(false);
  const [fini, setFini] = useState(null);
  const [message, setMessage] = useState('');
  const [voirPlanning, setVoirPlanning] = useState(false);

  const charger = () => fetch(`${API}/${encodeURIComponent(jeton)}`, { headers: enteteEglise() })
    .then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.detail || 'Lien introuvable.'); return d; })
    .then((d) => { setP(d); document.title = d.titre; })
    .catch((e) => setErreur(e.message));
  useEffect(() => { charger(); }, [jeton]); // eslint-disable-line react-hooks/exhaustive-deps

  const d = useMemo(() => p?.departements.find((x) => x.nom === dept), [p, dept]);
  const depts = useMemo(() => (p?.departements || []).filter((x) => sansAccent(x.nom).includes(sansAccent(rechercheDept))), [p, rechercheDept]);

  const recommencer = () => { setFini(null); setDept(''); setStarId(''); setManuel(false); setNom(''); setRole(''); setCommentaire(''); setMoments([]); setBadge(''); setReponsesQ({}); setDeja(null); setMessage(''); };
  const choisirDept = (n) => { setDept(n); setStarId(''); setManuel(false); setNom(''); setMessage(''); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const envoyer = async (e, confirmer = false) => {
    e?.preventDefault();
    setMessage('');
    if (!confirmer) setDeja(null);
    if (!starId && !nom.trim()) { setMessage('Choisissez votre nom ou écrivez-le.'); return; }
    if (p.moments?.length && !moments.length) { setMessage('Choisissez au moins un moment.'); return; }
    if (p.question_badge !== false && !badge) { setMessage('Dites-nous si vous avez votre badge de service.'); return; }
    const manque = (p.questions || []).find((q) => q.obligatoire && !(reponsesQ[q.id] || '').trim());
    if (manque) { setMessage(`Répondez à la question : « ${manque.texte} »`); return; }
    setEnvoi(true);
    try {
      const r = await fetch(`${API}/${encodeURIComponent(jeton)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...enteteEglise() },
        body: JSON.stringify({ departement: dept, star_id: starId || null, nom: starId ? '' : nom.trim(), role, commentaire, moments, badge, questions: reponsesQ, confirmer }),
      });
      const res = await r.json().catch(() => ({}));
      if (r.status === 409 && res.detail?.code === 'deja_inscrit') { setDeja(res.detail.inscriptions || []); return; }
      if (!r.ok) throw new Error(typeof res.detail === 'string' ? res.detail : 'Envoi impossible.');
      setDeja(null);
      setFini(res);
      charger();
    } catch (err) { setMessage(err.message); } finally { setEnvoi(false); }
  };

  if (erreur) {
    return <Cadre><div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-black/5"><p className="text-lg font-semibold text-slate-900">{erreur}</p><p className="mt-2 text-sm text-slate-500">Demandez le bon lien au responsable de votre département.</p></div></Cadre>;
  }
  if (!p) return <Cadre><div className="flex justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-indigo-600" /></div></Cadre>;

  const entete = (
    <header className="mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 p-6 text-white shadow-lg sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[.18em] text-white/70">Ministère des STARS · {p.ville}</p>
      <h1 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">{p.titre}</h1>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/85">
        {p.date && <span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4" />{dateLongue(p.date)}</span>}
        <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4" />{p.ville}</span>
      </div>
      {p.description && <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-white/90">{p.description}</p>}
      {p.planning_public !== false && (
        <button type="button" onClick={() => setVoirPlanning((v) => !v)} data-testid="planning-voir"
          className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-indigo-700 shadow-sm hover:bg-indigo-50">
          {voirPlanning ? <><X className="h-4 w-4" />Revenir à l&apos;inscription</> : <><LayoutGrid className="h-4 w-4" />Voir le planning</>}
        </button>
      )}
    </header>
  );

  if (voirPlanning) return <Cadre>{entete}<PlanningComplet p={p} /></Cadre>;

  if (!p.actif) return <Cadre>{entete}<div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-black/5"><p className="text-lg font-semibold">Les inscriptions sont fermées.</p><p className="mt-1 text-sm text-slate-500">Contactez votre responsable si vous devez être ajouté.</p></div></Cadre>;

  if (fini) {
    return (
      <Cadre>
        {entete}
        <div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-black/5" data-testid="planning-merci">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600"><Check className="h-8 w-8" /></span>
          <p className="mt-4 text-xl font-bold text-slate-900">Merci {fini.nom.split(' ')[0]} !</p>
          <p className="mt-1 text-slate-600">{fini.mise_a_jour ? 'Votre inscription a été mise à jour' : 'Vous êtes inscrit'} au département <b>{fini.departement}</b>.</p>
          {fini.a_valider && <p className="mx-auto mt-3 max-w-sm rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Votre responsable va vérifier et valider cette inscription.</p>}
          <button type="button" onClick={recommencer} className="mt-6 inline-flex h-12 items-center gap-2 rounded-xl border border-slate-200 px-5 font-medium text-slate-700 hover:bg-slate-50">
            <UserPlus className="h-4 w-4" />Inscrire une autre personne
          </button>
        </div>
      </Cadre>
    );
  }

  // Étape 1 : le département
  if (!dept) {
    return (
      <Cadre>
        {entete}
        <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5 sm:p-6">
          <h2 className="text-lg font-bold text-slate-900">1. Votre département</h2>
          {p.departements.length > 8 && (
            <div className="relative mt-4">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input className={`${champ} pl-11`} placeholder="Rechercher un département" value={rechercheDept} onChange={(e) => setRechercheDept(e.target.value)} />
            </div>
          )}
          <div className="mt-4 grid gap-2 sm:grid-cols-2" data-testid="planning-departements">
            {depts.map((x) => {
              const c = couleurDept(x.nom);
              return (
                <button key={x.nom} type="button" onClick={() => choisirDept(x.nom)}
                  className="flex min-h-[56px] items-center gap-3 rounded-2xl border border-slate-200 px-4 py-3 text-left transition hover:border-indigo-300 hover:bg-indigo-50/50">
                  <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: c.fort }} />
                  <span className="flex-1 font-semibold text-slate-900">{x.nom}</span>
                  {!!x.inscrits.length && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">{x.inscrits.length} inscrit{x.inscrits.length > 1 ? 's' : ''}</span>}
                </button>
              );
            })}
            {!depts.length && <p className="py-6 text-center text-sm text-slate-500 sm:col-span-2">Aucun département trouvé.</p>}
          </div>
        </section>
      </Cadre>
    );
  }

  // Étape 2 : nom, rôle, commentaire
  const c = couleurDept(dept);
  return (
    <Cadre>
      {entete}
      <form onSubmit={envoyer} className="space-y-5 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5 sm:p-6">
        <button type="button" onClick={() => setDept('')} className="-ml-1 flex items-center gap-1 text-sm font-medium text-indigo-700 hover:underline"><ChevronLeft className="h-4 w-4" />Changer de département</button>
        <div className="flex items-center gap-3 rounded-2xl px-4 py-3" style={{ background: c.doux }}>
          <span className="h-8 w-1.5 rounded-full" style={{ background: c.fort }} />
          <p className="text-lg font-bold" style={{ color: c.fort }}>{dept}</p>
        </div>

        <div>
          <h2 className="text-lg font-bold text-slate-900">2. Votre nom</h2>
          {!!d?.membres.length && !manuel && (
            <div className="mt-3 grid gap-2 sm:grid-cols-2" data-testid="planning-membres">
              {d.membres.map((m) => (
                <button key={m.id} type="button" onClick={() => setStarId(m.id)} aria-pressed={starId === m.id}
                  className={`flex min-h-[48px] items-center gap-3 rounded-xl border px-4 text-left text-[15px] transition ${starId === m.id ? 'border-indigo-600 bg-indigo-50 font-semibold text-indigo-900 ring-2 ring-indigo-600/20' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${starId === m.id ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300'}`}>{starId === m.id && <Check className="h-3 w-3" />}</span>
                  {m.nom}
                </button>
              ))}
            </div>
          )}
          {(manuel || !d?.membres.length) ? (
            <div className="mt-3">
              <input className={champ} placeholder="Prénom et nom" value={nom} onChange={(e) => setNom(e.target.value)} autoFocus={manuel} data-testid="planning-nom" />
              <p className="mt-1.5 text-xs text-slate-500">Vous serez ajouté(e) à la liste des STARS de votre département.</p>
              {!!d?.membres.length && <button type="button" onClick={() => { setManuel(false); setNom(''); }} className="mt-2 text-sm text-indigo-700 hover:underline">Revenir à la liste</button>}
            </div>
          ) : (
            <button type="button" onClick={() => { setManuel(true); setStarId(''); }} className="mt-3 flex items-center gap-2 text-sm font-medium text-indigo-700 hover:underline" data-testid="planning-pas-dans-liste">
              <UserPlus className="h-4 w-4" />Mon nom n&apos;est pas dans la liste
            </button>
          )}
        </div>

        {!!p.moments?.length && (
          <div>
            <h2 className="text-lg font-bold text-slate-900">3. {p.type === 'dimanche' ? 'À quel culte servez-vous ?' : 'Quand servez-vous ?'}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {p.moments.map((m) => {
                const on = moments.includes(m);
                return (
                  <button key={m} type="button" aria-pressed={on} onClick={() => setMoments((l) => (on ? l.filter((x) => x !== m) : [...l, m]))}
                    className={`min-h-[44px] rounded-full border px-4 text-sm font-medium transition ${on ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>{m}</button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-slate-800">Votre rôle</span>
            <input className={champ} list="roles-planning" placeholder="ex. Régie, cadreur, accueil…" value={role} onChange={(e) => setRole(e.target.value)} data-testid="planning-role" />
            <datalist id="roles-planning">{(p.roles || []).map((r) => <option key={r} value={r} />)}</datalist>
          </label>
          {p.question_badge !== false && (
            <div className="sm:col-span-2" role="radiogroup" aria-label="Badge de service">
              <span className="mb-1.5 block text-sm font-semibold text-slate-800">Avez-vous votre badge de service ?</span>
              <div className="grid grid-cols-2 gap-2">
                {[['oui', 'Oui, je l’ai'], ['non', 'Non, il me faut un badge']].map(([v, t]) => (
                  <button key={v} type="button" role="radio" aria-checked={badge === v} onClick={() => setBadge(v)} data-testid={`planning-badge-${v}`}
                    className={`min-h-12 rounded-xl border px-3 py-2 text-sm font-semibold transition ${badge === v ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>{t}</button>
                ))}
              </div>
            </div>
          )}
          {(p.questions || []).map((q) => {
            const v = reponsesQ[q.id] || '';
            const fixer = (x) => setReponsesQ((r) => ({ ...r, [q.id]: x }));
            const titre = <span className="mb-1.5 block text-sm font-semibold text-slate-800">{q.texte}{!q.obligatoire && <span className="font-normal text-slate-500"> (facultatif)</span>}</span>;
            if (q.type === 'texte') {
              return <label key={q.id} className="block sm:col-span-2">{titre}<input className={champ} value={v} onChange={(e) => fixer(e.target.value)} data-testid={`planning-q-${q.id}`} /></label>;
            }
            const options = q.type === 'oui_non' ? [['oui', 'Oui'], ['non', 'Non']] : q.options.map((o) => [o, o]);
            return (
              <div key={q.id} className="sm:col-span-2" role="radiogroup" aria-label={q.texte}>
                {titre}
                <div className="flex flex-wrap gap-2">
                  {options.map(([val, t]) => (
                    <button key={val} type="button" role="radio" aria-checked={v === val} onClick={() => fixer(v === val && !q.obligatoire ? '' : val)}
                      className={`min-h-11 min-w-[4.5rem] rounded-xl border px-4 py-2 text-sm font-semibold ${v === val ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>{t}</button>
                  ))}
                </div>
              </div>
            );
          })}
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-sm font-semibold text-slate-800">Commentaire <span className="font-normal text-slate-500">(facultatif)</span></span>
            <textarea className={`${champ} h-24 py-3`} placeholder="Disponibilités, contraintes, remarques…" value={commentaire} onChange={(e) => setCommentaire(e.target.value)} />
          </label>
        </div>

        {message && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">{message}</p>}
        {deja && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4" role="alertdialog" aria-labelledby="deja-titre" data-testid="planning-deja">
            <p id="deja-titre" className="font-semibold text-amber-900">Vous êtes déjà inscrit(e) sur ce planning</p>
            <ul className="mt-2 space-y-1 text-sm text-amber-900">
              {deja.map((x, k) => <li key={k}>• <b>{x.departement}</b>{(x.moments || []).length ? ` · ${x.moments.join(', ')}` : ''}{x.role ? ` · ${x.role}` : ''}</li>)}
            </ul>
            <p className="mt-2 text-sm text-amber-800">Voulez-vous vous inscrire encore ? Votre responsable validera.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setDeja(null)} className="h-11 rounded-xl border border-amber-300 bg-white text-sm font-semibold text-amber-900">Non, annuler</button>
              <button type="button" disabled={envoi} onClick={() => envoyer(null, true)} className="h-11 rounded-xl bg-amber-600 text-sm font-semibold text-white disabled:opacity-60" data-testid="planning-deja-confirmer">Oui, m&apos;inscrire encore</button>
            </div>
          </div>
        )}
        <button type="submit" disabled={envoi} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60" data-testid="planning-envoyer">
          {envoi ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />}Valider mon inscription
        </button>

        {!!d?.inscrits.length && (
          <div className="border-t pt-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-slate-700"><Users className="h-4 w-4" />Déjà inscrits dans ce département ({d.inscrits.length})</p>
            <ul className="mt-3 space-y-1.5 text-sm">
              {d.inscrits.map((x, k) => (
                <li key={`${x.nom}-${k}`} className="flex flex-wrap items-baseline gap-x-2 rounded-lg bg-slate-50 px-3 py-2">
                  <span className="font-medium text-slate-900">{x.nom}</span>
                  {x.role && <span className="text-slate-600">· {x.role}</span>}
                  {!!x.moments?.length && <span className="text-xs text-slate-500">({x.moments.join(', ')})</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </form>
    </Cadre>
  );
}

/** Planning complet, en lecture : qui sert, dans quel département, à quel moment. */
function PlanningComplet({ p }) {
  const depts = p.departements.filter((d) => d.inscrits.length);
  const total = depts.reduce((n, d) => n + d.inscrits.length, 0);
  const moments = p.moments || [];
  if (!total) {
    return <div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-black/5"><p className="font-semibold text-slate-900">Personne n&apos;est encore inscrit.</p><p className="mt-1 text-sm text-slate-500">Soyez le premier !</p></div>;
  }
  return (
    <section className="space-y-4" data-testid="planning-complet">
      <p className="px-1 text-sm font-medium text-slate-600">{total} inscrit{total > 1 ? 's' : ''} · {depts.length} département{depts.length > 1 ? 's' : ''}</p>
      {moments.length > 0 && (
        <div className="overflow-x-auto rounded-3xl bg-white shadow-sm ring-1 ring-black/5">
          <table className="w-full min-w-[480px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-4 py-3">Département</th>{moments.map((m) => <th key={m} className="px-4 py-3">{m}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {depts.map((d) => {
                const c = couleurDept(d.nom);
                return (
                  <tr key={d.nom} className="align-top">
                    <td className="px-4 py-3 font-semibold" style={{ color: c.fort, borderLeft: `4px solid ${c.fort}` }}>{d.nom}</td>
                    {moments.map((m) => {
                      const qui = d.inscrits.filter((x) => (x.moments || []).includes(m));
                      return <td key={m} className="px-4 py-3">{qui.length ? qui.map((x, k) => <p key={`${x.nom}-${k}`}><span className="font-medium text-slate-900">{x.nom}</span>{x.role && <span className="text-slate-500"> · {x.role}</span>}</p>) : <span className="text-slate-300">—</span>}</td>;
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {moments.length === 0 && depts.map((d) => {
        const c = couleurDept(d.nom);
        return (
          <div key={d.nom} className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-black/5">
            <p className="flex items-center justify-between px-5 py-3 font-bold" style={{ background: c.doux, color: c.fort }}>{d.nom}<span className="rounded-full bg-white px-2 text-xs text-slate-700">{d.inscrits.length}</span></p>
            <ul className="divide-y divide-slate-100">
              {d.inscrits.map((x, k) => <li key={`${x.nom}-${k}`} className="px-5 py-2.5 text-sm"><span className="font-medium text-slate-900">{x.nom}</span>{x.role && <span className="text-slate-500"> · {x.role}</span>}</li>)}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

function Cadre({ children }) {
  return (
    <div className="min-h-screen bg-slate-100 px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-2xl">{children}</div>
      <p className="mt-8 text-center text-xs text-slate-400">Planning de service STARS</p>
    </div>
  );
}
