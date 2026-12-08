import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, Copy, FileDown, Loader2, Pencil, Plus,
  Settings2, Trash2, Users, X,
} from 'lucide-react';
import { toast } from 'sonner';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import AppShell from '../components/AppShell';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../components/ui/dialog';
import {
  aujourdhui, bornesMois, couleurDept, dateCourte, dateLongue, depuisIso, dimanchesDuMois, iso, moisLabel, nomStar,
  starsApi, useContexteStars, useVilleStars,
} from '../lib/stars';

const champ = 'h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10';
const bouton = 'inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50';
const boutonPrincipal = 'inline-flex h-9 items-center gap-1.5 rounded-md bg-indigo-600 px-3 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50';

export default function StarsPlanningPage() {
  const navigate = useNavigate();
  const { ville, setVille, villes, imposee, params, setParams } = useVilleStars();
  const { ctx, erreur, recharger } = useContexteStars(ville);
  const now = new Date();
  const [mois, setMois] = useState({ y: Number(params.get('annee')) || now.getFullYear(), m: Number(params.get('mois')) || now.getMonth() + 1 });
  const [services, setServices] = useState(null);
  const [vue, setVue] = useState('departement'); // departement | journee | charge
  const [edition, setEdition] = useState(null); // date en cours de modification
  const [reglages, setReglages] = useState(false);
  const [jourVue, setJourVue] = useState(null);
  const [ajoutDate, setAjoutDate] = useState('');

  const departements = ctx?.departements || [];
  const departement = params.get('departement') || departements.find((d) => d.effectif > 0)?.nom || departements[0]?.nom || '';
  const setDepartement = (d) => { const p = new URLSearchParams(params); p.set('departement', d); setParams(p, { replace: true }); };
  const starsParId = useMemo(() => Object.fromEntries((ctx?.stars || []).map((s) => [s.id, s])), [ctx]);
  const reglage = ctx?.parametres?.[departement] || { postes: [], cultes: ctx?.cultes_defaut || ['Culte 1', 'Culte 2'] };

  const { debut, fin } = bornesMois(mois.y, mois.m);
  const charger = useCallback(async () => {
    if (!ville) return;
    try {
      setServices(await starsApi('/services', { params: { ville, debut, fin } }));
    } catch (e) { toast.error(e.message); setServices([]); }
  }, [ville, debut, fin]);
  useEffect(() => { setServices(null); charger(); }, [charger]);

  const changerMois = (delta) => setMois(({ y, m }) => {
    const d = new Date(y, m - 1 + delta, 1);
    return { y: d.getFullYear(), m: d.getMonth() + 1 };
  });

  const servicesDept = useMemo(() => (services || []).filter((s) => s.departement === departement), [services, departement]);
  const dates = useMemo(() => {
    const set = new Set([...dimanchesDuMois(mois.y, mois.m), ...servicesDept.map((s) => s.date)]);
    return [...set].sort();
  }, [mois, servicesDept]);

  // Où chaque STAR sert-elle ce jour-là ? (conflits entre départements)
  const affectations = useMemo(() => {
    const map = {};
    (services || []).forEach((s) => s.creneaux.forEach((c) => c.star_ids.forEach((id) => {
      const k = `${s.date}|${id}`;
      (map[k] = map[k] || new Set()).add(s.departement);
    })));
    return map;
  }, [services]);
  const autresDepts = (date, id) => [...(affectations[`${date}|${id}`] || [])].filter((d) => d !== departement);

  const charge = useMemo(() => {
    const c = {};
    (services || []).forEach((s) => s.creneaux.forEach((cr) => cr.star_ids.forEach((id) => { c[id] = (c[id] || 0) + 1; })));
    return c;
  }, [services]);

  const deptStars = useMemo(() => (ctx?.stars || []).filter((s) => (s.departements || []).includes(departement)), [ctx, departement]);

  const copierPrecedent = async (date) => {
    const precedent = [...(services || [])].filter((s) => s.departement === departement && s.date < date).sort((a, b) => b.date.localeCompare(a.date))[0];
    let source = precedent;
    if (!source) {
      // Chercher dans le mois précédent
      const d = depuisIso(date); d.setDate(d.getDate() - 35);
      const prec = await starsApi('/services', { params: { ville, debut: iso(d), fin: date, departement } }).catch(() => []);
      source = prec.filter((s) => s.date < date).sort((a, b) => b.date.localeCompare(a.date))[0];
    }
    if (!source) { toast.info('Aucun service précédent à copier.'); return; }
    try {
      await starsApi('/services', { method: 'PUT', body: { ville, departement, date, creneaux: source.creneaux } });
      toast.success(`Repris du ${dateCourte(source.date)}`);
      charger();
    } catch (e) { toast.error(e.message); }
  };

  const exporterPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(15); doc.text(`Planning de service · ${departement}`, 14, 16);
    doc.setFontSize(10); doc.setTextColor(100); doc.text(`${ville} · ${moisLabel(mois.y, mois.m)}`, 14, 22);
    const lignes = [];
    servicesDept.forEach((s) => s.creneaux.forEach((c, i) => {
      lignes.push([i === 0 ? dateLongue(s.date) : '', c.culte, c.poste, c.star_ids.map((id) => nomStar(starsParId[id])).join(', '), c.note || '']);
    }));
    autoTable(doc, {
      startY: 28, head: [['Date', 'Culte', 'Poste', 'STARS', 'Note']], body: lignes.length ? lignes : [['Aucun service ce mois-ci', '', '', '', '']],
      styles: { fontSize: 9, cellPadding: 2.2 }, headStyles: { fillColor: [79, 70, 229] }, columnStyles: { 0: { cellWidth: 38 } },
    });
    doc.save(`Planning_${departement}_${ville}_${mois.y}-${String(mois.m).padStart(2, '0')}.pdf`);
  };

  const { fort, doux } = couleurDept(departement);

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-6">
        {/* En-tête */}
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-indigo-600">Ministère des STARS</p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Planning de service</h1>
            <p className="text-sm text-slate-500">Qui sert, à quel poste et à quel culte, dimanche après dimanche.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => navigate(`/ministere-stars/agenda?ville=${encodeURIComponent(ville)}`)} className={bouton}>
              <CalendarDays className="h-4 w-4" />Agenda annuel
            </button>
            {!imposee && villes.length > 1 && (
              <select value={ville} onChange={(e) => setVille(e.target.value)} className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm">
                {villes.map((v) => <option key={v}>{v}</option>)}
              </select>
            )}
          </div>
        </div>

        {erreur && <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erreur}</p>}

        {/* Barre de contrôle */}
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-2">
          <select value={departement} onChange={(e) => setDepartement(e.target.value)} className="h-9 min-w-[200px] flex-1 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium sm:flex-none" aria-label="Département">
            {departements.map((d) => <option key={d.nom} value={d.nom}>{d.nom}{d.effectif ? ` (${d.effectif})` : ''}</option>)}
          </select>
          <div className="flex items-center rounded-md border border-slate-200">
            <button type="button" onClick={() => changerMois(-1)} className="flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-50" aria-label="Mois précédent"><ChevronLeft className="h-4 w-4" /></button>
            <span className="min-w-[132px] text-center text-sm font-semibold text-slate-800">{moisLabel(mois.y, mois.m)}</span>
            <button type="button" onClick={() => changerMois(1)} className="flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-50" aria-label="Mois suivant"><ChevronRight className="h-4 w-4" /></button>
          </div>
          <div className="flex-1" />
          <div className="flex gap-1 rounded-md bg-slate-100 p-1 text-sm">
            {[['departement', 'Département'], ['journee', 'Vue du jour'], ['charge', 'Charge des STARS']].map(([k, l]) => (
              <button key={k} type="button" onClick={() => setVue(k)} className={`rounded px-3 py-1 ${vue === k ? 'bg-white font-medium text-slate-900 shadow-sm' : 'text-slate-600'}`}>{l}</button>
            ))}
          </div>
        </div>

        {!ctx || !services ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
        ) : vue === 'departement' ? (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-sm font-semibold" style={{ background: doux, color: fort }}>
                <span className="h-2 w-2 rounded-full" style={{ background: fort }} />{departement}
              </span>
              <span className="text-sm text-slate-500">{deptStars.length} STAR{deptStars.length > 1 ? 'S' : ''} · {reglage.postes.length || 'aucun'} poste{reglage.postes.length > 1 ? 's' : ''} défini{reglage.postes.length > 1 ? 's' : ''}</span>
              <div className="flex-1" />
              <button type="button" onClick={() => setReglages(true)} className={bouton}><Settings2 className="h-4 w-4" />Postes et cultes</button>
              <button type="button" onClick={exporterPdf} className={bouton}><FileDown className="h-4 w-4" />PDF du mois</button>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {dates.map((date) => {
                const service = servicesDept.find((s) => s.date === date);
                const passe = date < aujourdhui();
                const conflits = (service?.creneaux || []).flatMap((c) => c.star_ids.filter((id) => autresDepts(date, id).length));
                const vides = (service?.creneaux || []).filter((c) => !c.star_ids.length).length;
                return (
                  <article key={date} className={`rounded-lg border bg-white ${passe ? 'border-slate-200 opacity-80' : 'border-slate-200'}`} style={{ borderLeft: `3px solid ${fort}` }}>
                    <header className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
                      <div>
                        <h3 className="text-[15px] font-semibold capitalize text-slate-900">{dateLongue(date)}</h3>
                        <p className="text-xs text-slate-500">
                          {service ? `${service.creneaux.length} poste${service.creneaux.length > 1 ? 's' : ''}` : 'Rien de prévu'}
                          {vides > 0 && <span className="text-amber-700"> · {vides} à pourvoir</span>}
                          {conflits.length > 0 && <span className="text-rose-700"> · {conflits.length} conflit{conflits.length > 1 ? 's' : ''}</span>}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        {!service && <button type="button" onClick={() => copierPrecedent(date)} className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100" title="Reprendre le service précédent"><Copy className="h-4 w-4" /></button>}
                        <button type="button" onClick={() => setEdition(date)} className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50">
                          {service ? <><Pencil className="h-3.5 w-3.5" />Modifier</> : <><Plus className="h-3.5 w-3.5" />Planifier</>}
                        </button>
                      </div>
                    </header>
                    {service && (
                      <div className="divide-y divide-slate-100">
                        {reglage.cultes.concat(service.creneaux.map((c) => c.culte).filter((c) => !reglage.cultes.includes(c))).filter((c, i, a) => a.indexOf(c) === i).map((culte) => {
                          const lignes = service.creneaux.filter((c) => c.culte === culte);
                          if (!lignes.length) return null;
                          return (
                            <div key={culte || 'sans'} className="px-4 py-2.5">
                              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{culte || 'Service'}</p>
                              <ul className="space-y-1.5">
                                {lignes.map((c, i) => (
                                  <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
                                    <span className="w-28 shrink-0 font-medium text-slate-700">{c.poste || '—'}</span>
                                    <span className="flex flex-1 flex-wrap gap-1">
                                      {c.star_ids.length ? c.star_ids.map((id) => {
                                        const ailleurs = autresDepts(date, id);
                                        return (
                                          <span key={id} title={ailleurs.length ? `Aussi en service : ${ailleurs.join(', ')}` : ''}
                                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[13px] ${ailleurs.length ? 'bg-rose-50 text-rose-800 ring-1 ring-rose-200' : 'bg-slate-100 text-slate-800'}`}>
                                            {ailleurs.length > 0 && <AlertTriangle className="h-3 w-3" />}{nomStar(starsParId[id])}
                                          </span>
                                        );
                                      }) : <span className="text-[13px] italic text-amber-700">à pourvoir</span>}
                                    </span>
                                    {c.note && <span className="w-full pl-0 text-xs text-slate-500 sm:pl-[124px]">{c.note}</span>}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-slate-300 p-3 text-sm">
              <CalendarPlus className="h-4 w-4 text-slate-400" />
              <span className="text-slate-600">Service hors dimanche (événement, veillée…) :</span>
              <input type="date" value={ajoutDate} min={debut} max={fin} onChange={(e) => setAjoutDate(e.target.value)} className="h-9 rounded-md border border-slate-200 px-2" />
              <button type="button" disabled={!ajoutDate} onClick={() => { setEdition(ajoutDate); setAjoutDate(''); }} className={bouton}>Planifier cette date</button>
            </div>
          </>
        ) : vue === 'journee' ? (
          <VueJournee services={services} dates={[...new Set([...dimanchesDuMois(mois.y, mois.m), ...services.map((s) => s.date)])].sort()}
            jour={jourVue} setJour={setJourVue} starsParId={starsParId} affectations={affectations} />
        ) : (
          <VueCharge services={services} stars={ctx.stars} charge={charge} departement={departement} />
        )}
      </div>

      {edition && (
        <EditeurService
          date={edition} ville={ville} departement={departement} reglage={reglage}
          service={servicesDept.find((s) => s.date === edition)} deptStars={deptStars} tousStars={ctx.stars}
          autresDepts={(id) => autresDepts(edition, id)} charge={charge}
          onClose={() => setEdition(null)} onSaved={() => { setEdition(null); charger(); }}
        />
      )}
      {reglages && (
        <ReglagesDepartement ville={ville} departement={departement} reglage={reglage}
          onClose={() => setReglages(false)} onSaved={() => { setReglages(false); recharger(); }} />
      )}
    </AppShell>
  );
}

/* ------------------------------------------------------------------ éditeur d'une date */
function EditeurService({ date, ville, departement, reglage, service, deptStars, tousStars, autresDepts, charge, onClose, onSaved }) {
  const initial = service?.creneaux?.length
    ? service.creneaux.map((c) => ({ ...c }))
    : reglage.cultes.flatMap((culte) => (reglage.postes.length ? reglage.postes : ['']).map((poste) => ({ culte, poste, star_ids: [], note: '' })));
  const [creneaux, setCreneaux] = useState(initial);
  const [occupe, setOccupe] = useState(false);
  const cultes = [...new Set([...reglage.cultes, ...creneaux.map((c) => c.culte)])].filter(Boolean);
  const [onglet, setOnglet] = useState(cultes[0] || '');
  const autres = tousStars.filter((s) => !deptStars.includes(s));

  const maj = (i, champ, val) => setCreneaux((l) => l.map((c, k) => (k === i ? { ...c, [champ]: val } : c)));
  const ajouterStar = (i, id) => {
    if (!id) return;
    const ailleurs = autresDepts(id);
    if (ailleurs.length) toast.warning(`Attention : déjà en service ce jour-là (${ailleurs.join(', ')})`);
    setCreneaux((l) => l.map((c, k) => (k === i && !c.star_ids.includes(id) ? { ...c, star_ids: [...c.star_ids, id] } : c)));
  };
  const retirerStar = (i, id) => setCreneaux((l) => l.map((c, k) => (k === i ? { ...c, star_ids: c.star_ids.filter((x) => x !== id) } : c)));

  const enregistrer = async (liste = creneaux) => {
    setOccupe(true);
    try {
      await starsApi('/services', { method: 'PUT', body: { ville, departement, date, creneaux: liste } });
      toast.success(liste.length ? 'Planning enregistré' : 'Service supprimé');
      onSaved();
    } catch (e) { toast.error(e.message); } finally { setOccupe(false); }
  };

  const labelStar = (s) => {
    const ailleurs = autresDepts(s.id);
    const n = charge[s.id] || 0;
    return `${nomStar(s)}${ailleurs.length ? `  ⚠ déjà : ${ailleurs.join(', ')}` : ''}${n ? `  · ${n} service${n > 1 ? 's' : ''} ce mois` : ''}`;
  };

  const visibles = creneaux.map((c, i) => ({ c, i })).filter(({ c }) => (cultes.length ? c.culte === onglet : true));

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="capitalize">{dateLongue(date)}</DialogTitle>
          <DialogDescription>{departement} · {ville}</DialogDescription>
        </DialogHeader>

        {cultes.length > 0 && (
          <div className="flex gap-1 rounded-md bg-slate-100 p-1 text-sm">
            {cultes.map((c) => (
              <button key={c} type="button" onClick={() => setOnglet(c)} className={`flex-1 rounded px-3 py-1.5 ${onglet === c ? 'bg-white font-medium shadow-sm' : 'text-slate-600'}`}>
                {c} <span className="text-xs text-slate-400">({creneaux.filter((x) => x.culte === c).length})</span>
              </button>
            ))}
          </div>
        )}

        <div className="space-y-2.5">
          {visibles.map(({ c, i }) => (
            <div key={i} className="rounded-md border border-slate-200 p-3">
              <div className="mb-2 flex gap-2">
                <input list="postes-dept" value={c.poste} onChange={(e) => maj(i, 'poste', e.target.value)} placeholder="Poste (ex. Accueil porte, Caméra 1…)" className={champ} />
                <button type="button" onClick={() => setCreneaux((l) => l.filter((_, k) => k !== i))} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label="Retirer ce poste"><Trash2 className="h-4 w-4" /></button>
              </div>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {c.star_ids.map((id) => {
                  const s = tousStars.find((x) => x.id === id);
                  const ailleurs = autresDepts(id);
                  return (
                    <span key={id} className={`inline-flex items-center gap-1 rounded-md py-1 pl-2 pr-1 text-sm ${ailleurs.length ? 'bg-rose-50 text-rose-800 ring-1 ring-rose-200' : 'bg-indigo-50 text-indigo-800'}`}>
                      {ailleurs.length > 0 && <AlertTriangle className="h-3.5 w-3.5" />}{nomStar(s)}
                      <button type="button" onClick={() => retirerStar(i, id)} className="rounded p-0.5 hover:bg-black/5" aria-label="Retirer"><X className="h-3.5 w-3.5" /></button>
                    </span>
                  );
                })}
                {!c.star_ids.length && <span className="text-sm italic text-slate-400">Aucune STAR affectée</span>}
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <select value="" onChange={(e) => ajouterStar(i, e.target.value)} className={champ} aria-label="Ajouter une STAR">
                  <option value="">+ Ajouter une STAR…</option>
                  <optgroup label={`${departement} (${deptStars.length})`}>
                    {deptStars.filter((s) => !c.star_ids.includes(s.id)).map((s) => <option key={s.id} value={s.id}>{labelStar(s)}</option>)}
                  </optgroup>
                  {autres.length > 0 && (
                    <optgroup label="Autres STARS de la ville (renfort)">
                      {autres.filter((s) => !c.star_ids.includes(s.id)).map((s) => <option key={s.id} value={s.id}>{labelStar(s)}</option>)}
                    </optgroup>
                  )}
                </select>
                <input value={c.note || ''} onChange={(e) => maj(i, 'note', e.target.value)} placeholder="Note (facultatif)" className={`${champ} sm:max-w-[220px]`} />
              </div>
            </div>
          ))}
          <datalist id="postes-dept">{reglage.postes.map((p) => <option key={p} value={p} />)}</datalist>
          <button type="button" onClick={() => setCreneaux((l) => [...l, { culte: onglet, poste: '', star_ids: [], note: '' }])} className={`${bouton} w-full justify-center border-dashed`}>
            <Plus className="h-4 w-4" />Ajouter un poste{onglet ? ` · ${onglet}` : ''}
          </button>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          {service && (
            <button type="button" disabled={occupe} onClick={() => window.confirm('Supprimer le planning de cette date ?') && enregistrer([])} className="inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm text-rose-600 hover:bg-rose-50">
              <Trash2 className="h-4 w-4" />Supprimer
            </button>
          )}
          <div className="flex-1" />
          <button type="button" onClick={onClose} className={bouton}>Annuler</button>
          <button type="button" disabled={occupe} onClick={() => enregistrer()} className={boutonPrincipal}>{occupe && <Loader2 className="h-4 w-4 animate-spin" />}Enregistrer</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ réglages du département */
function ReglagesDepartement({ ville, departement, reglage, onClose, onSaved }) {
  const [postes, setPostes] = useState(reglage.postes.join('\n'));
  const [cultes, setCultes] = useState(reglage.cultes.join('\n'));
  const [occupe, setOccupe] = useState(false);
  const enregistrer = async () => {
    setOccupe(true);
    try {
      await starsApi('/parametres', { method: 'PUT', body: { ville, departement, postes: postes.split('\n'), cultes: cultes.split('\n') } });
      toast.success('Réglages enregistrés');
      onSaved();
    } catch (e) { toast.error(e.message); } finally { setOccupe(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Postes et cultes · {departement}</DialogTitle>
          <DialogDescription>Ils pré-remplissent chaque nouvelle date du planning ({ville}).</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">Postes (un par ligne)</span>
            <textarea value={postes} onChange={(e) => setPostes(e.target.value)} rows={8} placeholder={'Responsable\nAccueil porte\nAccueil salle'} className="w-full rounded-md border border-slate-200 p-2.5 text-sm outline-none focus:border-indigo-500" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">Cultes (un par ligne)</span>
            <textarea value={cultes} onChange={(e) => setCultes(e.target.value)} rows={8} className="w-full rounded-md border border-slate-200 p-2.5 text-sm outline-none focus:border-indigo-500" />
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={bouton}>Annuler</button>
          <button type="button" disabled={occupe} onClick={enregistrer} className={boutonPrincipal}>Enregistrer</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ vue du jour (tous départements) */
function VueJournee({ services, dates, jour, setJour, starsParId, affectations }) {
  const actif = jour && dates.includes(jour) ? jour : (dates.find((d) => d >= aujourdhui()) || dates[dates.length - 1]);
  const duJour = services.filter((s) => s.date === actif).sort((a, b) => a.departement.localeCompare(b.departement));
  const total = new Set(duJour.flatMap((s) => s.creneaux.flatMap((c) => c.star_ids))).size;
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {dates.map((d) => (
          <button key={d} type="button" onClick={() => setJour(d)} className={`rounded-md px-3 py-1.5 text-sm capitalize ${d === actif ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>{dateCourte(d)}</button>
        ))}
      </div>
      <p className="mb-3 text-sm text-slate-600"><span className="font-semibold capitalize text-slate-900">{actif ? dateLongue(actif) : ''}</span> · {duJour.length} département{duJour.length > 1 ? 's' : ''} · {total} STAR{total > 1 ? 'S' : ''} en service</p>
      {duJour.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Aucun département n'a encore planifié cette date.</div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {duJour.map((s) => {
            const { fort, doux } = couleurDept(s.departement);
            return (
              <div key={s.id} className="rounded-lg border border-slate-200 bg-white">
                <div className="flex items-center gap-2 rounded-t-lg px-3 py-2 text-sm font-semibold" style={{ background: doux, color: fort }}>
                  <span className="h-2 w-2 rounded-full" style={{ background: fort }} />{s.departement}
                </div>
                <ul className="space-y-1 p-3 text-sm">
                  {s.creneaux.map((c, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="w-24 shrink-0 text-slate-500">{[c.culte, c.poste].filter(Boolean).join(' · ') || '—'}</span>
                      <span className="text-slate-800">{c.star_ids.length ? c.star_ids.map((id, k) => {
                        const n = affectations[`${s.date}|${id}`]?.size || 0;
                        return <span key={id} className={n > 1 ? 'font-medium text-rose-700' : ''}>{k > 0 && ', '}{nomStar(starsParId[id])}{n > 1 ? ' ⚠' : ''}</span>;
                      }) : <i className="text-amber-700">à pourvoir</i>}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ charge des STARS sur le mois */
function VueCharge({ services, stars, charge, departement }) {
  const [tous, setTous] = useState(false);
  const liste = stars
    .filter((s) => tous || (s.departements || []).includes(departement))
    .map((s) => ({ s, n: charge[s.id] || 0, depts: [...new Set(services.filter((x) => x.creneaux.some((c) => c.star_ids.includes(s.id))).map((x) => x.departement))] }))
    .sort((a, b) => b.n - a.n || nomStar(a.s).localeCompare(nomStar(b.s)));
  const max = Math.max(1, ...liste.map((x) => x.n));
  const jamais = liste.filter((x) => !x.n).length;
  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <p className="text-sm text-slate-600"><Users className="mr-1 inline h-4 w-4" />Services par STAR sur le mois · <span className="text-amber-700">{jamais} sans service</span></p>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={tous} onChange={(e) => setTous(e.target.checked)} />Toutes les STARS de la ville
        </label>
      </div>
      <ul className="divide-y divide-slate-100">
        {liste.map(({ s, n, depts }) => (
          <li key={s.id} className="flex items-center gap-3 px-4 py-2 text-sm">
            <span className="w-44 shrink-0 truncate font-medium text-slate-800">{nomStar(s)}</span>
            <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
              <span className="absolute inset-y-0 left-0 rounded-full bg-indigo-500" style={{ width: `${(n / max) * 100}%` }} />
            </span>
            <span className="w-8 text-right tabular-nums text-slate-700">{n}</span>
            <span className="hidden w-48 truncate text-xs text-slate-500 md:block">{depts.join(', ')}</span>
          </li>
        ))}
        {!liste.length && <li className="p-8 text-center text-sm text-slate-500">Aucune STAR dans ce département.</li>}
      </ul>
    </div>
  );
}
