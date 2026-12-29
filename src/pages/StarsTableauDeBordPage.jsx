import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BadgeCheck, CalendarDays, ClipboardList, Eye, Layers, Link2, Pencil, RotateCcw, Search, Star, Trash2, UserCheck, Users,
} from 'lucide-react';
import { toast } from 'sonner';
import AppShell from '../components/AppShell';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { couleurDept, dateLongue, starsApi, useVilleStars, aujourdhui } from '../lib/stars';

/** Tableau de bord STARS (nouvelle version) : chiffres, répartition par département, gestion des départements. */

const bouton = 'inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50';
const champ = 'h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15';

function Tuile({ icone: Icone, libelle, valeur, detail, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} onClick={onClick} className={`rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm ${onClick ? 'transition hover:border-indigo-300 hover:shadow' : ''}`}>
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{libelle}</p>
        <Icone className="h-4 w-4 text-indigo-500" />
      </div>
      <p className="mt-1 text-3xl font-bold tabular-nums text-slate-900">{valeur}</p>
      {detail && <p className="mt-0.5 text-xs text-slate-500">{detail}</p>}
    </Tag>
  );
}

export default function StarsTableauDeBordPage() {
  const navigate = useNavigate();
  const { ville, setVille, villes, imposee } = useVilleStars();
  const [ctx, setCtx] = useState(null);
  const [masques, setMasques] = useState([]);
  const [collectes, setCollectes] = useState([]);
  const [recherche, setRecherche] = useState('');
  const [renommer, setRenommer] = useState(null); // { ancien, nouveau }
  const [envoi, setEnvoi] = useState(false);
  const [voirMasques, setVoirMasques] = useState(false);
  const q = `?ville=${encodeURIComponent(ville)}`;

  const charger = useCallback(() => {
    if (!ville) return;
    starsApi('/contexte', { params: { ville } }).then(setCtx).catch((e) => toast.error(e.message));
    starsApi('/departements-masques', { params: { ville } }).then(setMasques).catch(() => {});
    starsApi('/collectes', { params: { ville } }).then((d) => setCollectes(d.collectes || [])).catch(() => {});
  }, [ville]);
  useEffect(() => { charger(); }, [charger]);

  const stars = useMemo(() => ctx?.stars || [], [ctx]);
  const actives = stars.filter((s) => String(s.statut || 'actif').toLowerCase().startsWith('actif'));
  const depts = useMemo(() => {
    const eff = {};
    actives.forEach((s) => (s.departements || []).forEach((d) => { eff[d] = (eff[d] || 0) + 1; }));
    const noms = new Set([...(ctx?.departements || []).map((d) => d.nom), ...Object.keys(eff)]);
    return [...noms].filter((n) => n && !masques.includes(n)).map((n) => ({ nom: n, effectif: eff[n] || 0 }))
      .sort((a, b) => b.effectif - a.effectif || a.nom.localeCompare(b.nom, 'fr'));
  }, [ctx, actives, masques]);
  const max = Math.max(1, ...depts.map((d) => d.effectif));
  const multi = actives.filter((s) => (s.departements || []).length >= 2).length;
  const sansDept = actives.filter((s) => !(s.departements || []).length).length;
  const repartition = [1, 2, 3].map((n) => ({ n, nb: actives.filter((s) => (n === 3 ? (s.departements || []).length >= 3 : (s.departements || []).length === n)).length }));
  const aVenir = collectes.filter((c) => !c.date || c.date >= aujourdhui()).slice(0, 3);
  const filtres = depts.filter((d) => d.nom.toLowerCase().includes(recherche.toLowerCase()));

  const retirer = async (d) => {
    const msg = d.effectif
      ? `Supprimer « ${d.nom} » de la liste de ${ville} ?\n\n${d.effectif} STAR(S) y sont rattachées : leurs fiches ne sont pas modifiées et vous pourrez rétablir le département.`
      : `Supprimer « ${d.nom} » de la liste de ${ville} ? Vous pourrez le rétablir.`;
    if (!window.confirm(msg)) return;
    try { await starsApi('/departements-masques', { method: 'POST', body: { ville, nom: d.nom } }); toast.success(`« ${d.nom} » retiré.`); charger(); } catch (e) { toast.error(e.message); }
  };
  const retablir = async (nom) => {
    try { await starsApi('/departements-masques', { method: 'DELETE', params: { ville, nom } }); toast.success(`« ${nom} » rétabli.`); charger(); } catch (e) { toast.error(e.message); }
  };
  const validerRenommage = async (e) => {
    e.preventDefault();
    const nouveau = renommer.nouveau.trim();
    if (!nouveau || nouveau === renommer.ancien) { setRenommer(null); return; }
    if (depts.some((d) => d.nom.toLowerCase() === nouveau.toLowerCase() && d.nom !== renommer.ancien)
      && !window.confirm(`« ${nouveau} » existe déjà : les deux départements seront réunis. Continuer ?`)) return;
    setEnvoi(true);
    try {
      const r = await starsApi('/departements/renommer', { method: 'POST', body: { ville, ancien: renommer.ancien, nouveau } });
      toast.success(`Renommé en « ${nouveau} » : ${r.stars} fiche(s) STAR mise(s) à jour.`);
      setRenommer(null); charger();
    } catch (err) { toast.error(err.message); } finally { setEnvoi(false); }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-indigo-600">Ministère des STARS · {ville}</p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Tableau de bord STARS</h1>
            <p className="text-sm text-slate-500">Les STARS de la ville, leur répartition et les départements.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!imposee && villes.length > 1 && (
              <select value={ville} onChange={(e) => setVille(e.target.value)} className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm" aria-label="Ville">
                {villes.map((v) => <option key={v}>{v}</option>)}
              </select>
            )}
            <button type="button" onClick={() => navigate(`/ministere-stars/dashboard${q}`)} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-700" data-testid="voir-detail-stars">
              <Eye className="h-4 w-4" />Voir le détail des STARS
            </button>
          </div>
        </div>

        {/* Raccourcis */}
        <div className="mb-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => navigate(`/ministere-stars/planning${q}`)} className={bouton}><ClipboardList className="h-4 w-4" />Planning de service</button>
          <button type="button" onClick={() => navigate(`/ministere-stars/agenda${q}`)} className={bouton}><CalendarDays className="h-4 w-4" />Agenda annuel</button>
          <button type="button" onClick={() => navigate(`/ministere-stars/plannings-evenements${q}`)} className={bouton}><Link2 className="h-4 w-4" />Plannings d&apos;événement (lien)</button>
          <button type="button" onClick={() => navigate(`/ministere-stars/badges${q}`)} className={bouton} data-testid="tdb-badges"><BadgeCheck className="h-4 w-4" />Badges STARS</button>
        </div>

        {!ctx ? <div className="h-64 animate-pulse rounded-xl bg-white" /> : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Tuile icone={Users} libelle="STARS" valeur={stars.length} detail={`${actives.length} actives`} onClick={() => navigate(`/ministere-stars/dashboard${q}`)} />
              <Tuile icone={Layers} libelle="Départements" valeur={depts.filter((d) => d.effectif).length} detail={`avec au moins une STAR, sur ${depts.length}`} />
              <Tuile icone={UserCheck} libelle="Dans plusieurs départements" valeur={multi} detail={actives.length ? `${Math.round((multi / actives.length) * 100)} % des actives` : ''} />
              <Tuile icone={Star} libelle="Sans département" valeur={sansDept} detail="à rattacher" />
            </div>

            <div className="mt-5 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
              {/* Répartition par département */}
              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm" data-testid="repartition">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold text-slate-900">STARS actives par département</h2>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input className="h-9 w-48 rounded-md border border-slate-200 pl-8 pr-2 text-sm outline-none focus:border-indigo-500" placeholder="Rechercher" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
                  </div>
                </div>
                <ul className="divide-y divide-slate-100">
                  {filtres.map((d) => (
                    <li key={d.nom} className="group flex items-center gap-3 py-1.5">
                      <button type="button" onClick={() => navigate(`/ministere-stars/departement/${encodeURIComponent(d.nom)}`, { state: { ville } })}
                        className="w-40 shrink-0 truncate text-left text-sm font-medium text-slate-800 hover:text-indigo-700 sm:w-52" title={d.nom}>{d.nom}</button>
                      <span className="relative h-5 flex-1" title={`${d.nom} : ${d.effectif} STAR(S)`}>
                        <span className="absolute inset-y-0 left-0 rounded-r-[4px] bg-indigo-500" style={{ width: `${(d.effectif / max) * 100}%`, minWidth: d.effectif ? 4 : 0 }} />
                      </span>
                      <span className="w-8 text-right text-sm tabular-nums text-slate-700">{d.effectif}</span>
                      <span className="flex shrink-0 gap-0.5">
                        <button type="button" onClick={() => setRenommer({ ancien: d.nom, nouveau: d.nom })} className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-700" aria-label={`Renommer ${d.nom}`} data-testid={`renommer-${d.nom}`}><Pencil className="h-4 w-4" /></button>
                        <button type="button" onClick={() => retirer(d)} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={`Supprimer ${d.nom}`}><Trash2 className="h-4 w-4" /></button>
                      </span>
                    </li>
                  ))}
                  {!filtres.length && <li className="py-6 text-center text-sm text-slate-500">Aucun département.</li>}
                </ul>
                {!!masques.length && (
                  <div className="mt-3 border-t pt-3">
                    <button type="button" onClick={() => setVoirMasques((v) => !v)} className="text-sm font-medium text-slate-500 hover:text-slate-800">{voirMasques ? 'Masquer' : 'Voir'} les départements supprimés ({masques.length})</button>
                    {voirMasques && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {masques.map((n) => <button key={n} type="button" onClick={() => retablir(n)} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1 text-sm text-slate-600 hover:bg-slate-50"><RotateCcw className="h-3.5 w-3.5" />Rétablir {n}</button>)}
                      </div>
                    )}
                  </div>
                )}
              </section>

              <div className="space-y-5">
                <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <h2 className="font-semibold text-slate-900">Nombre de départements par STAR</h2>
                  <div className="mt-3 space-y-2">
                    {repartition.map(({ n, nb }) => (
                      <div key={n} className="flex items-center gap-3 text-sm">
                        <span className="w-28 shrink-0 text-slate-600">{n === 3 ? '3 ou plus' : `${n} département${n > 1 ? 's' : ''}`}</span>
                        <span className="relative h-4 flex-1"><span className="absolute inset-y-0 left-0 rounded-r-[4px] bg-indigo-500" style={{ width: `${actives.length ? (nb / actives.length) * 100 : 0}%`, minWidth: nb ? 4 : 0 }} /></span>
                        <span className="w-8 text-right tabular-nums text-slate-700">{nb}</span>
                      </div>
                    ))}
                  </div>
                </section>
                <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h2 className="font-semibold text-slate-900">Plannings d&apos;événement</h2>
                    <button type="button" onClick={() => navigate(`/ministere-stars/plannings-evenements${q}`)} className="text-sm font-medium text-indigo-700 hover:underline">Tout voir</button>
                  </div>
                  <ul className="mt-2 divide-y divide-slate-100">
                    {aVenir.map((c) => {
                      const col = couleurDept(c.titre);
                      return (
                        <li key={c.id}>
                          <button type="button" onClick={() => navigate(`/ministere-stars/plannings-evenements${q}&planning=${c.id}`)} className="flex w-full items-center gap-3 py-2.5 text-left">
                            <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: col.fort }} />
                            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-slate-900">{c.titre}</span><span className="block text-xs text-slate-500">{c.date ? dateLongue(c.date) : 'Sans date'}</span></span>
                            {c.conflits > 0 && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700" title="Inscriptions à décider">{c.conflits} à décider</span>}
                            <span className="text-sm tabular-nums text-slate-700">{c.inscriptions}</span>
                          </button>
                        </li>
                      );
                    })}
                    {!aVenir.length && <li className="py-4 text-sm text-slate-500">Aucun planning à venir.</li>}
                  </ul>
                </section>
              </div>
            </div>
          </>
        )}
      </div>

      <Dialog open={!!renommer} onOpenChange={(o) => !o && setRenommer(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Renommer le département</DialogTitle>
            <DialogDescription>Le nouveau nom s&apos;applique à {ville} : fiches des STARS, planning de service, agenda et plannings d&apos;événement.</DialogDescription>
          </DialogHeader>
          {renommer && (
            <form onSubmit={validerRenommage} className="space-y-4">
              <p className="text-sm text-slate-600">Ancien nom : <b>{renommer.ancien}</b></p>
              <input className={champ} value={renommer.nouveau} onChange={(e) => setRenommer({ ...renommer, nouveau: e.target.value })} autoFocus data-testid="renommer-champ" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setRenommer(null)} className={bouton}>Annuler</button>
                <button type="submit" disabled={envoi} className="h-9 rounded-md bg-indigo-600 px-4 text-sm font-semibold text-white disabled:opacity-60" data-testid="renommer-valider">Renommer</button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
