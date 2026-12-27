import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, Copy, FileDown, LayoutGrid, Loader2, Pencil, Plus,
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

const initiales = (s) => (s ? `${(s.prenom || '?')[0] || ''}${(s.nom || '')[0] || ''}`.toUpperCase() : '?');
const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
/** Couverture d'un service : postes du département (réglage) plus postes ajoutés ce jour-là. */
const couverture = (svc, reglage) => {
  const cles = new Set();
  (reglage?.cultes || []).forEach((cu) => (reglage?.postes || []).forEach((po) => cles.add(`${cu}|${po}`)));
  (svc?.creneaux || []).forEach((c) => cles.add(`${c.culte}|${c.poste}`));
  const pourvus = [...cles].filter((k) => (svc?.creneaux || []).some((c) => `${c.culte}|${c.poste}` === k && c.star_ids.length)).length;
  return { total: cles.size, pourvus, taux: cles.size ? pourvus / cles.size : 0 };
};

export default function StarsPlanningPage() {
  const navigate = useNavigate();
  const { ville, setVille, villes, imposee, params, setParams } = useVilleStars();
  const { ctx, erreur, recharger } = useContexteStars(ville);
  const now = new Date();
  const [mois, setMois] = useState({ y: Number(params.get('annee')) || now.getFullYear(), m: Number(params.get('mois')) || now.getMonth() + 1 });
  const [services, setServices] = useState(null);
  const [vue, setVue] = useState(params.get('vue') || 'grille'); // grille | calendrier | charge
  const [edition, setEdition] = useState(null); // date : éditeur complet
  const [cellule, setCellule] = useState(null); // { date, culte, poste } : affectation d'un poste
  const [reglages, setReglages] = useState(false);
  const [jourVue, setJourVue] = useState(null); // détail d'un jour (tous départements)
  const [ajoutDate, setAjoutDate] = useState('');

  const departements = ctx?.departements || [];
  const departement = params.get('departement') || departements.find((d) => d.effectif > 0)?.nom || departements[0]?.nom || '';
  const setDepartement = (d) => { const p = new URLSearchParams(params); p.set('departement', d); setParams(p, { replace: true }); };
  const starsParId = useMemo(() => Object.fromEntries((ctx?.stars || []).map((x) => [x.id, x])), [ctx]);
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

  const servicesDept = useMemo(() => (services || []).filter((x) => x.departement === departement), [services, departement]);
  const dates = useMemo(() => [...new Set([...dimanchesDuMois(mois.y, mois.m), ...servicesDept.map((x) => x.date)])].sort(), [mois, servicesDept]);

  // Où chaque STAR sert-elle ce jour-là ? (conflits entre départements)
  const affectations = useMemo(() => {
    const map = {};
    (services || []).forEach((x) => x.creneaux.forEach((c) => c.star_ids.forEach((id) => {
      const k = `${x.date}|${id}`;
      (map[k] = map[k] || new Set()).add(x.departement);
    })));
    return map;
  }, [services]);
  const autresDepts = (date, id) => [...(affectations[`${date}|${id}`] || [])].filter((d) => d !== departement);

  const charge = useMemo(() => {
    const c = {};
    (services || []).forEach((x) => x.creneaux.forEach((cr) => cr.star_ids.forEach((id) => { c[id] = (c[id] || 0) + 1; })));
    return c;
  }, [services]);

  const deptStars = useMemo(() => (ctx?.stars || []).filter((x) => (x.departements || []).includes(departement)), [ctx, departement]);

  // Lignes de la grille : postes du département par culte, plus les postes ajoutés ponctuellement
  const lignes = useMemo(() => {
    const out = [];
    const vu = new Set();
    const add = (culte, poste) => { const k = `${culte}|${poste}`; if (!vu.has(k)) { vu.add(k); out.push({ culte, poste }); } };
    reglage.cultes.forEach((cu) => reglage.postes.forEach((po) => add(cu, po)));
    servicesDept.forEach((x) => x.creneaux.forEach((c) => add(c.culte, c.poste)));
    const ordre = [...reglage.cultes, ...out.map((l) => l.culte)].filter((c, i, a) => a.indexOf(c) === i);
    return out.sort((a, b) => ordre.indexOf(a.culte) - ordre.indexOf(b.culte));
  }, [reglage, servicesDept]);
  const groupes = useMemo(() => lignes.reduce((acc, l) => { (acc[l.culte] = acc[l.culte] || []).push(l); return acc; }, {}), [lignes]);

  // Couverture d'une date sur les lignes de la grille (postes du département, plus les postes ajoutés ce jour-là)
  const couvertureDate = (d) => {
    const svc = servicesDept.find((x) => x.date === d);
    const total = lignes.length;
    const pourvus = lignes.filter((l) => svc?.creneaux.some((c) => c.culte === l.culte && c.poste === l.poste && c.star_ids.length)).length;
    return { svc, total, pourvus, taux: total ? pourvus / total : 0 };
  };

  // Indicateurs du mois pour le département
  const kpi = useMemo(() => {
    let total = 0; let pourvus = 0; let conflits = 0;
    const mobilises = new Set();
    dates.forEach((d) => {
      const cv = couvertureDate(d);
      total += cv.total; pourvus += cv.pourvus;
      (cv.svc?.creneaux || []).forEach((c) => c.star_ids.forEach((id) => { mobilises.add(id); if (autresDepts(d, id).length) conflits += 1; }));
    });
    const duDept = new Set(deptStars.map((x) => x.id));
    const internes = [...mobilises].filter((id) => duDept.has(id)).length;
    return { total, pourvus, aPourvoir: total - pourvus, conflits, internes, renforts: mobilises.size - internes, effectif: deptStars.length };
  }, [dates, servicesDept, lignes, deptStars, affectations]);

  const sauverService = async (date, creneaux, message = 'Planning enregistré') => {
    try {
      await starsApi('/services', { method: 'PUT', body: { ville, departement, date, creneaux } });
      toast.success(creneaux.length ? message : 'Service supprimé');
      charger();
      return true;
    } catch (e) { toast.error(e.message); return false; }
  };

  const copierPrecedent = async (date) => {
    let source = [...servicesDept].filter((x) => x.date < date).sort((a, b) => b.date.localeCompare(a.date))[0];
    if (!source) {
      const d = depuisIso(date); d.setDate(d.getDate() - 35);
      const prec = await starsApi('/services', { params: { ville, debut: iso(d), fin: date, departement } }).catch(() => []);
      source = prec.filter((x) => x.date < date).sort((a, b) => b.date.localeCompare(a.date))[0];
    }
    if (!source) { toast.info('Aucun service précédent à copier.'); return; }
    sauverService(date, source.creneaux, `Repris du ${dateCourte(source.date)}`);
  };

  const exporterPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(15); doc.text(`Planning de service · ${departement}`, 14, 16);
    doc.setFontSize(10); doc.setTextColor(100); doc.text(`${ville} · ${moisLabel(mois.y, mois.m)}`, 14, 22);
    const head = [['Culte', 'Poste', ...dates.map((d) => dateCourte(d))]];
    const body = lignes.map((l) => [l.culte, l.poste, ...dates.map((d) => {
      const c = servicesDept.find((x) => x.date === d)?.creneaux.find((x) => x.culte === l.culte && x.poste === l.poste);
      return c ? (c.star_ids.map((id) => nomStar(starsParId[id])).join('\n') || 'à pourvoir') : '';
    })]);
    autoTable(doc, {
      startY: 28, head, body: body.length ? body : [['Aucun poste défini', '', ...dates.map(() => '')]],
      styles: { fontSize: 8.5, cellPadding: 2, valign: 'top' }, headStyles: { fillColor: [79, 70, 229] },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 24 }, 1: { cellWidth: 34 } },
    });
    doc.save(`Planning_${departement}_${ville}_${mois.y}-${String(mois.m).padStart(2, '0')}.pdf`);
  };

  const { fort, doux } = couleurDept(departement);
  const tauxMois = kpi.total ? Math.round((kpi.pourvus / kpi.total) * 100) : 0;

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-6">
        {/* En-tête */}
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-indigo-600">Ministère des STARS · {ville}</p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Planning de service</h1>
            <p className="text-sm text-slate-500">Qui sert, à quel poste et à quel culte — tout le mois d'un coup d'œil.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => navigate(`/ministere-stars/agenda?ville=${encodeURIComponent(ville)}`)} className={bouton}>
              <CalendarDays className="h-4 w-4" />Agenda annuel
            </button>
            {!imposee && villes.length > 1 && (
              <select value={ville} onChange={(e) => setVille(e.target.value)} className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm" aria-label="Ville">
                {villes.map((v) => <option key={v}>{v}</option>)}
              </select>
            )}
          </div>
        </div>

        {erreur && <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erreur}</p>}

        {/* Barre d'outils */}
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
          <div className="flex items-center rounded-md border border-slate-200">
            <button type="button" onClick={() => changerMois(-1)} className="flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-50" aria-label="Mois précédent"><ChevronLeft className="h-4 w-4" /></button>
            <span className="min-w-[140px] text-center text-sm font-semibold text-slate-800">{moisLabel(mois.y, mois.m)}</span>
            <button type="button" onClick={() => changerMois(1)} className="flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-50" aria-label="Mois suivant"><ChevronRight className="h-4 w-4" /></button>
          </div>
          <button type="button" onClick={() => setMois({ y: now.getFullYear(), m: now.getMonth() + 1 })} className={bouton}>Aujourd'hui</button>
          {vue !== 'calendrier' && (
            <select value={departement} onChange={(e) => setDepartement(e.target.value)} className="h-9 min-w-[190px] flex-1 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium sm:flex-none" aria-label="Département">
              {departements.map((d) => <option key={d.nom} value={d.nom}>{d.nom}{d.effectif ? ` (${d.effectif})` : ''}</option>)}
            </select>
          )}
          <div className="flex-1" />
          <div className="flex gap-1 rounded-md bg-slate-100 p-1 text-sm" role="tablist">
            {[['grille', 'Grille', LayoutGrid], ['calendrier', 'Calendrier', CalendarDays], ['charge', 'Charge', Users]].map(([k, l, Icone]) => (
              <button key={k} type="button" role="tab" aria-selected={vue === k} onClick={() => setVue(k)}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1 ${vue === k ? 'bg-white font-medium text-slate-900 shadow-sm' : 'text-slate-600'}`}>
                <Icone className="h-3.5 w-3.5" />{l}
              </button>
            ))}
          </div>
        </div>

        {!ctx || !services ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
        ) : vue === 'grille' ? (
          <>
            {/* Indicateurs */}
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Indicateur titre="Couverture du mois" valeur={`${tauxMois} %`} detail={`${kpi.pourvus}/${kpi.total} postes pourvus`} barre={tauxMois} />
              <Indicateur titre="Postes à pourvoir" valeur={kpi.aPourvoir} detail={`sur ${dates.length} date${dates.length > 1 ? 's' : ''}`} ton={kpi.aPourvoir ? 'amber' : 'ok'} />
              <Indicateur titre="Conflits" valeur={kpi.conflits} detail="STAR déjà en service ailleurs" ton={kpi.conflits ? 'rose' : 'ok'} />
              <Indicateur titre="STARS mobilisées" valeur={`${kpi.internes}/${kpi.effectif}`} detail={kpi.renforts ? `+ ${kpi.renforts} renfort${kpi.renforts > 1 ? 's' : ''} d'autres départements` : `du département ${departement}`} />
            </div>

            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-sm font-semibold" style={{ background: doux, color: fort }}>
                <span className="h-2 w-2 rounded-full" style={{ background: fort }} />{departement}
              </span>
              <span className="text-sm text-slate-500">{reglage.postes.length || 'aucun'} poste{reglage.postes.length > 1 ? 's' : ''} · {reglage.cultes.length} culte{reglage.cultes.length > 1 ? 's' : ''}</span>
              <div className="flex-1" />
              <button type="button" onClick={() => setReglages(true)} className={bouton}><Settings2 className="h-4 w-4" />Postes et cultes</button>
              <button type="button" onClick={exporterPdf} className={bouton}><FileDown className="h-4 w-4" />PDF du mois</button>
            </div>

            {!lignes.length ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="font-medium text-slate-800">Aucun poste défini pour {departement}.</p>
                <p className="mt-1 text-sm text-slate-500">Définissez les postes (ex. Responsable, Porte, Salle) et les cultes : la grille se construit toute seule.</p>
                <button type="button" onClick={() => setReglages(true)} className={`${boutonPrincipal} mt-4`}><Settings2 className="h-4 w-4" />Définir les postes</button>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm" data-testid="grille-planning">
                <table className="w-full border-separate border-spacing-0 text-sm">
                  <thead>
                    <tr>
                      <th className="sticky left-0 z-20 min-w-[150px] border-b border-r border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Poste</th>
                      {dates.map((d) => {
                        const { svc, pourvus, total, taux } = couvertureDate(d);
                        const passe = d < aujourdhui();
                        const dd = depuisIso(d);
                        return (
                          <th key={d} className={`min-w-[170px] border-b border-r border-slate-200 px-2 py-2 text-left align-top font-normal last:border-r-0 ${passe ? 'bg-slate-50' : 'bg-white'}`}>
                            <div className="flex items-start justify-between gap-1">
                              <div className="flex items-center gap-2">
                                <span className={`flex h-9 w-9 flex-col items-center justify-center rounded-md leading-none ${d === aujourdhui() ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-800'}`}>
                                  <span className="text-[9px] uppercase">{JOURS[(dd.getDay() + 6) % 7]}</span>
                                  <span className="text-sm font-bold">{dd.getDate()}</span>
                                </span>
                                <div>
                                  <p className="text-xs font-semibold capitalize text-slate-800">{dd.toLocaleDateString('fr-FR', { month: 'short' })}</p>
                                  <p className="text-[11px] text-slate-500">{svc ? `${pourvus}/${total} pourvus` : 'non planifié'}</p>
                                </div>
                              </div>
                              <div className="flex">
                                {!svc && <button type="button" onClick={() => copierPrecedent(d)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Reprendre le service précédent"><Copy className="h-3.5 w-3.5" /></button>}
                                <button type="button" onClick={() => setEdition(d)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600" title="Modifier toute la date"><Pencil className="h-3.5 w-3.5" /></button>
                              </div>
                            </div>
                            <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-100">
                              <div className={`h-full rounded-full ${taux === 1 ? 'bg-emerald-500' : 'bg-indigo-500'}`} style={{ width: `${taux * 100}%` }} />
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(groupes).map(([culte, rangs]) => (
                      <React.Fragment key={culte}>
                        <tr>
                          <td colSpan={dates.length + 1} className="sticky left-0 border-b border-slate-200 bg-indigo-50/60 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-700">{culte || 'Service'}</td>
                        </tr>
                        {rangs.map((l) => (
                          <tr key={`${l.culte}|${l.poste}`} className="group">
                            <th scope="row" className="sticky left-0 z-10 border-b border-r border-slate-200 bg-white px-3 py-2 text-left font-medium text-slate-700 group-hover:bg-slate-50">{l.poste || '—'}</th>
                            {dates.map((d) => {
                              const svc = servicesDept.find((x) => x.date === d);
                              // Plusieurs créneaux identiques (saisi à la main + rempli par un lien) : on réunit les STARS
                              const memes = (svc?.creneaux || []).filter((x) => x.culte === l.culte && x.poste === l.poste);
                              const c = memes.length ? { ...memes[0], star_ids: [...new Set(memes.flatMap((x) => x.star_ids))], source: memes.find((x) => x.source)?.source } : null;
                              const vide = !c || !c.star_ids.length;
                              return (
                                <td key={d} className="border-b border-r border-slate-200 p-1.5 align-top last:border-r-0">
                                  <button type="button" onClick={() => setCellule({ date: d, culte: l.culte, poste: l.poste })} data-testid={`cellule-${d}-${l.culte}-${l.poste}`}
                                    className={`flex min-h-[44px] w-full flex-col items-stretch gap-1 rounded-md p-1 text-left transition ${vide ? (svc ? 'border border-dashed border-amber-300 bg-amber-50/50 hover:bg-amber-50' : 'border border-dashed border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40') : 'hover:bg-slate-50'}`}>
                                    {vide ? (
                                      <span className={`flex flex-1 items-center justify-center gap-1 text-xs ${svc ? 'text-amber-700' : 'text-slate-400'}`}><Plus className="h-3 w-3" />{svc ? 'À pourvoir' : 'Affecter'}</span>
                                    ) : c.star_ids.map((id) => {
                                      const st = starsParId[id];
                                      const ailleurs = autresDepts(d, id);
                                      return (
                                        <span key={id} title={ailleurs.length ? `Aussi en service : ${ailleurs.join(', ')}` : nomStar(st)}
                                          className={`flex items-center gap-1.5 rounded px-1.5 py-1 text-xs ${ailleurs.length ? 'bg-rose-50 text-rose-800 ring-1 ring-rose-200' : 'bg-white text-slate-800 ring-1 ring-slate-200'}`}>
                                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-white" style={{ background: ailleurs.length ? '#e11d48' : fort }}>{initiales(st)}</span>
                                          <span className="truncate">{nomStar(st)}</span>
                                          {ailleurs.length > 0 && <AlertTriangle className="ml-auto h-3 w-3 shrink-0" />}
                                        </span>
                                      );
                                    })}
                                    {c?.note && <span className="truncate px-1 text-[11px] text-slate-500">{c.note}</span>}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-slate-300 p-3 text-sm">
              <CalendarPlus className="h-4 w-4 text-slate-400" />
              <span className="text-slate-600">Ajouter une date hors dimanche (événement, veillée…) :</span>
              <input type="date" value={ajoutDate} min={debut} max={fin} onChange={(e) => setAjoutDate(e.target.value)} className="h-9 rounded-md border border-slate-200 px-2" />
              <button type="button" disabled={!ajoutDate} onClick={() => { setEdition(ajoutDate); setAjoutDate(''); }} className={bouton}>Planifier cette date</button>
            </div>
            <Legende fort={fort} />
          </>
        ) : vue === 'calendrier' ? (
          <CalendrierMois mois={mois} services={services} affectations={affectations} parametres={ctx.parametres} onJour={setJourVue}
            onDept={(dep) => { setDepartement(dep); setVue('grille'); }} />
        ) : (
          <VueCharge services={services} stars={ctx.stars} charge={charge} departement={departement} />
        )}
      </div>

      {cellule && (
        <AffectationPoste
          {...cellule} ville={ville} departement={departement} reglage={reglage}
          service={servicesDept.find((x) => x.date === cellule.date)} deptStars={deptStars} tousStars={ctx.stars}
          autresDepts={(id) => autresDepts(cellule.date, id)} charge={charge}
          onClose={() => setCellule(null)}
          onSave={async (creneaux) => { if (await sauverService(cellule.date, creneaux)) setCellule(null); }}
        />
      )}
      {edition && (
        <EditeurService
          date={edition} ville={ville} departement={departement} reglage={reglage}
          service={servicesDept.find((x) => x.date === edition)} deptStars={deptStars} tousStars={ctx.stars}
          autresDepts={(id) => autresDepts(edition, id)} charge={charge}
          onClose={() => setEdition(null)} onSaved={() => { setEdition(null); charger(); }}
        />
      )}
      {reglages && (
        <ReglagesDepartement ville={ville} departement={departement} reglage={reglage}
          onClose={() => setReglages(false)} onSaved={() => { setReglages(false); recharger(); }} />
      )}
      {jourVue && (
        <Dialog open onOpenChange={(o) => !o && setJourVue(null)}>
          <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="capitalize">{dateLongue(jourVue)}</DialogTitle>
              <DialogDescription>Tous les départements · {ville}</DialogDescription>
            </DialogHeader>
            <DetailJour services={services.filter((x) => x.date === jourVue)} starsParId={starsParId} affectations={affectations}
              onDept={(dep) => { setJourVue(null); setDepartement(dep); setVue('grille'); }} />
          </DialogContent>
        </Dialog>
      )}
    </AppShell>
  );
}

/* ------------------------------------------------------------------ petits éléments */
function Indicateur({ titre, valeur, detail, ton, barre }) {
  const couleur = ton === 'amber' ? 'text-amber-600' : ton === 'rose' ? 'text-rose-600' : ton === 'ok' ? 'text-emerald-600' : 'text-slate-900';
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <p className="text-xs font-medium text-slate-500">{titre}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${couleur}`}>{valeur}</p>
      <p className="text-xs text-slate-500">{detail}</p>
      {barre !== undefined && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-500" style={{ width: `${barre}%` }} /></div>}
    </div>
  );
}

function Legende({ fort }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500">
      <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full" style={{ background: fort }} />STAR affectée</span>
      <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-dashed border-amber-400 bg-amber-50" />Poste à pourvoir</span>
      <span className="inline-flex items-center gap-1.5"><AlertTriangle className="h-3 w-3 text-rose-600" />Conflit : déjà en service dans un autre département</span>
      <span>Cliquez sur une case pour affecter, sur <Pencil className="inline h-3 w-3" /> pour toute la date.</span>
    </div>
  );
}

/* ------------------------------------------------------------------ calendrier du mois (tous départements) */
function CalendrierMois({ mois, services, affectations, parametres, onJour, onDept }) {
  const premier = new Date(mois.y, mois.m - 1, 1);
  const decalage = (premier.getDay() + 6) % 7;
  const nbJours = new Date(mois.y, mois.m, 0).getDate();
  const cases = [...Array(decalage).fill(null), ...Array.from({ length: nbJours }, (_, i) => iso(new Date(mois.y, mois.m - 1, i + 1)))];
  while (cases.length % 7) cases.push(null);
  const parJour = services.reduce((acc, x) => { (acc[x.date] = acc[x.date] || []).push(x); return acc; }, {});
  const pastille = (x, d, large) => {
    const { fort, doux } = couleurDept(x.departement);
    const { pourvus, total } = couverture(x, parametres?.[x.departement]);
    const conflit = x.creneaux.some((c) => c.star_ids.some((id) => (affectations[`${d}|${id}`]?.size || 0) > 1));
    return (
      <button key={x.id} type="button" onClick={() => onDept(x.departement)} title={`${x.departement} · ${pourvus}/${total} postes pourvus`}
        className={`flex w-full items-center gap-1 truncate rounded text-left font-medium ${large ? 'px-2.5 py-1.5 text-sm' : 'px-1.5 py-0.5 text-[11px]'}`} style={{ background: doux, color: fort, borderLeft: `3px solid ${fort}` }}>
        <span className="truncate">{x.departement}</span>
        <span className="ml-auto shrink-0 tabular-nums opacity-80">{pourvus}/{total}{large ? ' pourvus' : ''}</span>
        {conflit && <AlertTriangle className="h-3 w-3 shrink-0 text-rose-600" />}
      </button>
    );
  };
  // Téléphone : liste des jours (dimanches et dates planifiées) plutôt qu'une grille illisible
  const joursListe = cases.filter((d) => d && (depuisIso(d).getDay() === 0 || parJour[d]));
  return (
    <>
    <div className="space-y-2 sm:hidden" data-testid="calendrier-liste">
      {joursListe.map((d) => {
        const liste = (parJour[d] || []).sort((a, b) => a.departement.localeCompare(b.departement));
        const dd = depuisIso(d);
        return (
          <div key={d} className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
            <button type="button" onClick={() => onJour(d)} className="mb-2 flex w-full items-center gap-3 text-left">
              <span className={`flex h-10 w-10 flex-col items-center justify-center rounded-md leading-none ${d === aujourdhui() ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-800'}`}>
                <span className="text-[9px] uppercase">{JOURS[(dd.getDay() + 6) % 7]}</span><span className="text-base font-bold">{dd.getDate()}</span>
              </span>
              <span className="flex-1 text-sm font-semibold capitalize text-slate-900">{dateLongue(d)}</span>
              <span className="text-xs text-slate-500">{liste.length} dép.</span>
            </button>
            <div className="space-y-1.5">{liste.length ? liste.map((x) => pastille(x, d, true)) : <p className="text-sm text-slate-400">Rien de planifié</p>}</div>
          </div>
        );
      })}
    </div>
    <div className="hidden overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm sm:block" data-testid="calendrier-planning">
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">
        {JOURS.map((j) => <div key={j} className="py-2">{j}</div>)}
      </div>
      <div className="grid grid-cols-7">
        {cases.map((d, i) => {
          const liste = d ? (parJour[d] || []).sort((a, b) => a.departement.localeCompare(b.departement)) : [];
          const dim = d && depuisIso(d).getDay() === 0;
          return (
            <div key={d || `v${i}`} className={`min-h-[118px] border-b border-r border-slate-100 p-1.5 ${!d ? 'bg-slate-50/60' : dim ? 'bg-indigo-50/30' : ''} ${(i + 1) % 7 === 0 ? 'border-r-0' : ''}`}>
              {d && (
                <>
                  <button type="button" onClick={() => onJour(d)} className={`mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${d === aujourdhui() ? 'bg-indigo-600 text-white' : 'text-slate-700 hover:bg-slate-100'}`}>{depuisIso(d).getDate()}</button>
                  <div className="space-y-1">
                    {liste.slice(0, 4).map((x) => pastille(x, d, false))}
                    {liste.length > 4 && <button type="button" onClick={() => onJour(d)} className="px-1 text-[11px] font-medium text-slate-500 hover:text-slate-800">+{liste.length - 4} autres</button>}
                    {dim && !liste.length && <p className="px-1 text-[11px] text-slate-400">Rien de planifié</p>}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
    </>
  );
}

function DetailJour({ services, starsParId, affectations, onDept }) {
  if (!services.length) return <p className="py-8 text-center text-sm text-slate-500">Aucun département n'a encore planifié cette date.</p>;
  const total = new Set(services.flatMap((x) => x.creneaux.flatMap((c) => c.star_ids))).size;
  return (
    <div>
      <p className="mb-3 text-sm text-slate-600">{services.length} département{services.length > 1 ? 's' : ''} · {total} STAR{total > 1 ? 'S' : ''} en service</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {[...services].sort((a, b) => a.departement.localeCompare(b.departement)).map((x) => {
          const { fort, doux } = couleurDept(x.departement);
          return (
            <div key={x.id} className="rounded-lg border border-slate-200">
              <button type="button" onClick={() => onDept(x.departement)} className="flex w-full items-center gap-2 rounded-t-lg px-3 py-2 text-left text-sm font-semibold" style={{ background: doux, color: fort }}>
                <span className="h-2 w-2 rounded-full" style={{ background: fort }} />{x.departement}<span className="ml-auto text-xs font-normal">Ouvrir la grille →</span>
              </button>
              <ul className="space-y-1 p-3 text-sm">
                {x.creneaux.map((c, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="w-32 shrink-0 text-slate-500">{[c.culte, c.poste].filter(Boolean).join(' · ') || '—'}</span>
                    <span className="text-slate-800">{c.star_ids.length ? c.star_ids.map((id, k) => {
                      const n = affectations[`${x.date}|${id}`]?.size || 0;
                      return <span key={id} className={n > 1 ? 'font-medium text-rose-700' : ''}>{k > 0 && ', '}{nomStar(starsParId[id])}{n > 1 ? ' ⚠' : ''}</span>;
                    }) : <i className="text-amber-700">à pourvoir</i>}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ affectation d'un poste (case de la grille) */
function AffectationPoste({ date, culte, poste, departement, reglage, service, deptStars, tousStars, autresDepts, charge, onClose, onSave }) {
  const base = service?.creneaux?.length
    ? service.creneaux.map((c) => ({ ...c }))
    : reglage.cultes.flatMap((cu) => reglage.postes.map((po) => ({ culte: cu, poste: po, star_ids: [], note: '' })));
  let idx = base.findIndex((c) => c.culte === culte && c.poste === poste);
  if (idx < 0) { base.push({ culte, poste, star_ids: [], note: '' }); idx = base.length - 1; }
  const [choisis, setChoisis] = useState(base[idx].star_ids);
  const [note, setNote] = useState(base[idx].note || '');
  const [recherche, setRecherche] = useState('');
  const [renfort, setRenfort] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const autresPostes = new Set(base.filter((_, k) => k !== idx).flatMap((c) => c.star_ids));
  const q = recherche.trim().toLowerCase();
  const source = renfort ? tousStars : deptStars;
  const liste = source
    .filter((x) => !q || nomStar(x).toLowerCase().includes(q))
    .sort((a, b) => (choisis.includes(b.id) - choisis.includes(a.id)) || (charge[a.id] || 0) - (charge[b.id] || 0) || nomStar(a).localeCompare(nomStar(b)));
  const basculer = (id) => setChoisis((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const valider = async () => {
    setOccupe(true);
    const creneaux = base.map((c, k) => (k === idx ? { ...c, star_ids: choisis, note } : c));
    await onSave(creneaux);
    setOccupe(false);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{poste || 'Poste'} <span className="font-normal text-slate-500">· {culte}</span></DialogTitle>
          <DialogDescription className="capitalize">{dateLongue(date)} · {departement}</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2">
          <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher une STAR…" className={champ} autoFocus />
          <label className="flex shrink-0 items-center gap-1.5 text-xs text-slate-600"><input type="checkbox" checked={renfort} onChange={(e) => setRenfort(e.target.checked)} />Renforts</label>
        </div>
        <ul className="max-h-[46vh] divide-y divide-slate-100 overflow-y-auto rounded-md border border-slate-200" data-testid="liste-affectation">
          {liste.map((x) => {
            const ailleurs = autresDepts(x.id);
            const ici = autresPostes.has(x.id);
            const n = charge[x.id] || 0;
            const coche = choisis.includes(x.id);
            return (
              <li key={x.id}>
                <label className={`flex cursor-pointer items-center gap-3 px-3 py-2 text-sm ${coche ? 'bg-indigo-50/60' : 'hover:bg-slate-50'}`}>
                  <input type="checkbox" checked={coche} onChange={() => basculer(x.id)} className="h-4 w-4 accent-indigo-600" />
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700">{initiales(x)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-slate-800">{nomStar(x)}</span>
                    <span className="block truncate text-xs text-slate-500">{(x.departements || []).join(', ')}</span>
                  </span>
                  {ailleurs.length > 0 && <span className="shrink-0 rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-medium text-rose-700" title={`Déjà en service : ${ailleurs.join(', ')}`}>⚠ {ailleurs[0]}</span>}
                  {ici && <span className="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700">autre poste</span>}
                  <span className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] tabular-nums ${n ? 'bg-slate-100 text-slate-600' : 'bg-emerald-50 text-emerald-700'}`}>{n ? `${n} ce mois` : 'libre'}</span>
                </label>
              </li>
            );
          })}
          {!liste.length && <li className="p-6 text-center text-sm text-slate-500">{renfort ? 'Aucune STAR trouvée.' : 'Aucune STAR dans ce département. Cochez « Renforts » pour voir toute la ville.'}</li>}
        </ul>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (ex. arriver à 9 h)" className={champ} />
        <div className="flex items-center gap-2 pt-1">
          <span className="text-sm text-slate-500">{choisis.length} sélectionnée{choisis.length > 1 ? 's' : ''}</span>
          <div className="flex-1" />
          <button type="button" onClick={onClose} className={bouton}>Annuler</button>
          <button type="button" disabled={occupe} onClick={valider} className={boutonPrincipal} data-testid="valider-affectation">{occupe && <Loader2 className="h-4 w-4 animate-spin" />}Valider</button>
        </div>
      </DialogContent>
    </Dialog>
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
