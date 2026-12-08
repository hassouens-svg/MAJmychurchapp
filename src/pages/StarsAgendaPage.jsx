import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, ChevronLeft, ChevronRight, ClipboardList, FileDown, Loader2, MapPin, Pencil, Plus, Repeat, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import AppShell from '../components/AppShell';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../components/ui/dialog';
import {
  aujourdhui, couleurDept, depuisIso, MOIS, STATUTS, starsApi, statutEffectif, useContexteStars, useVilleStars,
} from '../lib/stars';

const champ = 'h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10';
const bouton = 'inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50';
const boutonPrincipal = 'inline-flex h-9 items-center gap-1.5 rounded-md bg-indigo-600 px-3 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50';
const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const FREQ = { hebdomadaire: 'Chaque semaine', bimensuel: 'Toutes les 2 semaines', mensuel: 'Chaque mois' };

function Pastille({ nom }) {
  const { fort, doux } = couleurDept(nom);
  return <span className="inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-xs font-medium" style={{ background: doux, color: fort }}><span className="h-1.5 w-1.5 rounded-full" style={{ background: fort }} />{nom}</span>;
}

export default function StarsAgendaPage() {
  const navigate = useNavigate();
  const { ville, setVille, villes, imposee, params, setParams } = useVilleStars();
  const { ctx } = useContexteStars(ville);
  const annee = Number(params.get('annee')) || new Date().getFullYear();
  const setAnnee = (a) => { const p = new URLSearchParams(params); p.set('annee', a); setParams(p, { replace: true }); };
  const [donnees, setDonnees] = useState(null);
  const [filtreDept, setFiltreDept] = useState(params.get('departement') || '');
  const [filtreStatut, setFiltreStatut] = useState('');
  const [activite, setActivite] = useState(null); // objet en cours d'édition
  const [rdv, setRdv] = useState(null);
  const moisRefs = useRef({});

  const charger = useCallback(async () => {
    if (!ville) return;
    try { setDonnees(await starsApi('/agenda', { params: { ville, annee } })); } catch (e) { toast.error(e.message); setDonnees({ activites: [], rendez_vous: [] }); }
  }, [ville, annee]);
  useEffect(() => { setDonnees(null); charger(); }, [charger]);

  const activites = useMemo(() => (donnees?.activites || []).map((a) => ({ ...a, effectif: statutEffectif(a) })), [donnees]);
  const filtrees = activites.filter((a) => (!filtreDept || a.departement === filtreDept) && (!filtreStatut || a.effectif === filtreStatut));
  const parMois = useMemo(() => {
    const m = Array.from({ length: 12 }, () => []);
    filtrees.forEach((a) => m[Number(a.date.slice(5, 7)) - 1].push(a));
    return m;
  }, [filtrees]);

  const base = activites.filter((a) => !filtreDept || a.departement === filtreDept);
  const kpi = {
    total: base.length,
    faites: base.filter((a) => a.effectif === 'fait').length,
    avenir: base.filter((a) => a.effectif === 'planifie').length,
    retard: base.filter((a) => a.effectif === 'en_retard').length,
  };
  const echues = base.filter((a) => ['fait', 'pas_fait', 'en_retard'].includes(a.effectif)).length;
  const taux = echues ? Math.round((kpi.faites / echues) * 100) : null;

  const depts = useMemo(() => {
    const avecActivite = new Set(activites.map((a) => a.departement));
    return (ctx?.departements || []).map((d) => d.nom).sort((a, b) => (avecActivite.has(b) - avecActivite.has(a)) || a.localeCompare(b));
  }, [ctx, activites]);

  const moisCourant = new Date().getFullYear() === annee ? new Date().getMonth() : -1;
  useEffect(() => {
    if (donnees && moisCourant >= 0) moisRefs.current[moisCourant]?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [donnees, moisCourant]);

  const changerStatut = async (a, statut) => {
    try {
      await starsApi(`/agenda/${a.id}/statut`, { method: 'PUT', params: { ville }, body: { statut } });
      setDonnees((d) => ({ ...d, activites: d.activites.map((x) => (x.id === a.id ? { ...x, statut } : x)) }));
    } catch (e) { toast.error(e.message); }
  };

  const supprimer = async (a) => {
    if (!window.confirm(`Supprimer « ${a.titre} » ?`)) return;
    try { await starsApi(`/agenda/${a.id}`, { method: 'DELETE', params: { ville } }); charger(); } catch (e) { toast.error(e.message); }
  };

  const exporterPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(15); doc.text(`Agenda annuel des départements · ${annee}`, 14, 16);
    doc.setFontSize(10); doc.setTextColor(100); doc.text(`${ville}${filtreDept ? ` · ${filtreDept}` : ''}`, 14, 22);
    autoTable(doc, {
      startY: 28,
      head: [['Date', 'Département', 'Activité', 'Lieu', 'Statut']],
      body: filtrees.map((a) => [depuisIso(a.date).toLocaleDateString('fr-FR') + (a.heure ? ` ${a.heure}` : ''), a.departement, a.titre, a.lieu || '', STATUTS[a.effectif]?.label || '']),
      styles: { fontSize: 9, cellPadding: 2.2 }, headStyles: { fillColor: [79, 70, 229] },
    });
    doc.save(`Agenda_STARS_${ville}_${annee}${filtreDept ? `_${filtreDept}` : ''}.pdf`);
  };

  const rdvVisibles = (donnees?.rendez_vous || []).filter((r) => !filtreDept || r.departement === filtreDept);

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-indigo-600">Ministère des STARS</p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Agenda annuel des départements</h1>
            <p className="text-sm text-slate-500">Les activités de l'année et les rendez-vous réguliers, département par département.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => navigate(`/ministere-stars/planning?ville=${encodeURIComponent(ville)}`)} className={bouton}><ClipboardList className="h-4 w-4" />Planning de service</button>
            {!imposee && villes.length > 1 && (
              <select value={ville} onChange={(e) => setVille(e.target.value)} className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm">{villes.map((v) => <option key={v}>{v}</option>)}</select>
            )}
          </div>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-2">
          <div className="flex items-center rounded-md border border-slate-200">
            <button type="button" onClick={() => setAnnee(annee - 1)} className="flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-50" aria-label="Année précédente"><ChevronLeft className="h-4 w-4" /></button>
            <span className="w-16 text-center text-sm font-semibold">{annee}</span>
            <button type="button" onClick={() => setAnnee(annee + 1)} className="flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-50" aria-label="Année suivante"><ChevronRight className="h-4 w-4" /></button>
          </div>
          <select value={filtreDept} onChange={(e) => setFiltreDept(e.target.value)} className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm" aria-label="Département">
            <option value="">Tous les départements</option>
            {depts.map((d) => <option key={d}>{d}</option>)}
          </select>
          <select value={filtreStatut} onChange={(e) => setFiltreStatut(e.target.value)} className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm" aria-label="Statut">
            <option value="">Tous les statuts</option>
            {Object.entries(STATUTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
          </select>
          <div className="flex-1" />
          <button type="button" onClick={exporterPdf} className={bouton}><FileDown className="h-4 w-4" />PDF</button>
          <button type="button" onClick={() => setActivite({ departement: filtreDept || depts[0] || '', titre: '', date: `${annee}-${String((moisCourant >= 0 ? moisCourant : 0) + 1).padStart(2, '0')}-01`, heure: '', lieu: '', description: '', statut: 'planifie' })} className={boutonPrincipal}>
            <Plus className="h-4 w-4" />Nouvelle activité
          </button>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
          {[['Activités', kpi.total, 'text-slate-900'], ['Réalisées', kpi.faites, 'text-emerald-700'], ['À venir', kpi.avenir, 'text-sky-700'], ['En retard', kpi.retard, kpi.retard ? 'text-amber-700' : 'text-slate-900'], ['Taux de réalisation', taux == null ? '—' : `${taux} %`, 'text-indigo-700']].map(([l, v, c]) => (
            <div key={l} className="rounded-lg border border-slate-200 bg-white p-3"><p className="text-xs text-slate-500">{l}</p><p className={`text-2xl font-semibold tabular-nums ${c}`}>{v}</p></div>
          ))}
        </div>

        {!donnees ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
            <div className="space-y-4">
              {parMois.map((liste, i) => (
                <section key={i} ref={(el) => { moisRefs.current[i] = el; }} className="scroll-mt-20 rounded-lg border border-slate-200 bg-white">
                  <header className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                    <h2 className="text-[15px] font-semibold capitalize text-slate-900">{MOIS[i]} <span className="font-normal text-slate-400">{annee}</span></h2>
                    <div className="flex items-center gap-2">
                      {i === moisCourant && <span className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">Ce mois-ci</span>}
                      <span className="text-xs text-slate-500">{liste.length} activité{liste.length > 1 ? 's' : ''}</span>
                    </div>
                  </header>
                  {liste.length === 0 ? (
                    <p className="px-4 py-3 text-sm text-slate-400">Aucune activité.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {liste.map((a) => {
                        const d = depuisIso(a.date);
                        const s = STATUTS[a.effectif] || STATUTS.planifie;
                        return (
                          <li key={a.id} className="flex items-start gap-3 px-4 py-3">
                            <div className={`flex w-12 shrink-0 flex-col items-center rounded-md border py-1 ${a.date === aujourdhui() ? 'border-indigo-300 bg-indigo-50' : 'border-slate-200'}`}>
                              <span className="text-[10px] font-medium uppercase text-slate-500">{d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}</span>
                              <span className="text-lg font-semibold leading-tight tabular-nums text-slate-900">{d.getDate()}</span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-slate-900">{a.titre}</p>
                              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                                <Pastille nom={a.departement} />
                                {a.heure && <span className="inline-flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" />{a.heure}</span>}
                                {a.lieu && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{a.lieu}</span>}
                              </div>
                              {a.description && <p className="mt-1 line-clamp-2 text-sm text-slate-600">{a.description}</p>}
                            </div>
                            <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center">
                              <select value={a.statut} onChange={(e) => changerStatut(a, e.target.value)} aria-label="Statut"
                                className={`h-7 rounded-md px-2 text-xs font-medium ring-1 ${s.classe}`}>
                                {['planifie', 'fait', 'pas_fait', 'annule'].map((k) => <option key={k} value={k}>{k === 'planifie' && a.effectif === 'en_retard' ? 'En retard' : STATUTS[k].label}</option>)}
                              </select>
                              <div className="flex">
                                <button type="button" onClick={() => setActivite(a)} className="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Modifier"><Pencil className="h-3.5 w-3.5" /></button>
                                <button type="button" onClick={() => supprimer(a)} className="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label="Supprimer"><Trash2 className="h-3.5 w-3.5" /></button>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              ))}
            </div>

            <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
              <div className="rounded-lg border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                  <h2 className="flex items-center gap-1.5 text-[15px] font-semibold text-slate-900"><Repeat className="h-4 w-4 text-slate-400" />Rendez-vous réguliers</h2>
                  <button type="button" onClick={() => setRdv({ departement: filtreDept || depts[0] || '', titre: 'Temps de prière', jour: 'mardi', heure: '19:00', frequence: 'hebdomadaire', lieu: '' })} className="flex h-7 w-7 items-center justify-center rounded text-indigo-600 hover:bg-indigo-50" aria-label="Ajouter un rendez-vous"><Plus className="h-4 w-4" /></button>
                </div>
                <ul className="divide-y divide-slate-100">
                  {rdvVisibles.map((r) => (
                    <li key={r.id} className="group px-4 py-2.5 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-slate-800">{r.titre}</p>
                          <p className="text-xs capitalize text-slate-500">{r.jour}{r.heure ? ` · ${r.heure}` : ''} · {FREQ[r.frequence] || r.frequence}</p>
                          <div className="mt-1"><Pastille nom={r.departement} /></div>
                        </div>
                        <button type="button" onClick={() => setRdv(r)} className="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-slate-100" aria-label="Modifier"><Pencil className="h-3.5 w-3.5" /></button>
                      </div>
                    </li>
                  ))}
                  {!rdvVisibles.length && <li className="px-4 py-3 text-sm text-slate-400">Aucun rendez-vous régulier.</li>}
                </ul>
              </div>

              <ResumeDepartements activites={activites} onChoisir={setFiltreDept} actif={filtreDept} />
            </aside>
          </div>
        )}
      </div>

      {activite && <EditeurActivite activite={activite} depts={depts} ville={ville} onClose={() => setActivite(null)} onSaved={() => { setActivite(null); charger(); }} />}
      {rdv && <EditeurRdv rdv={rdv} depts={depts} ville={ville} onClose={() => setRdv(null)} onSaved={() => { setRdv(null); charger(); }} />}
    </AppShell>
  );
}

function ResumeDepartements({ activites, onChoisir, actif }) {
  const lignes = Object.entries(activites.reduce((m, a) => {
    const x = (m[a.departement] = m[a.departement] || { total: 0, faites: 0, retard: 0 });
    x.total += 1; if (a.effectif === 'fait') x.faites += 1; if (a.effectif === 'en_retard') x.retard += 1;
    return m;
  }, {})).sort((a, b) => b[1].total - a[1].total);
  if (!lignes.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <h2 className="border-b border-slate-100 px-4 py-2.5 text-[15px] font-semibold text-slate-900">Par département</h2>
      <ul className="p-2">
        {lignes.map(([nom, x]) => (
          <li key={nom}>
            <button type="button" onClick={() => onChoisir(actif === nom ? '' : nom)} className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-slate-50 ${actif === nom ? 'bg-indigo-50' : ''}`}>
              <span className="min-w-0 flex-1 truncate text-slate-700">{nom}</span>
              {x.retard > 0 && <span className="text-xs text-amber-700">{x.retard} en retard</span>}
              <span className="tabular-nums text-xs text-slate-500">{x.faites}/{x.total}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EditeurActivite({ activite, depts, ville, onClose, onSaved }) {
  const [f, setF] = useState({ ...activite });
  const [occupe, setOccupe] = useState(false);
  const maj = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const enregistrer = async (e) => {
    e.preventDefault();
    setOccupe(true);
    try {
      await starsApi('/agenda', { method: 'POST', body: { ...f, ville } });
      toast.success(activite.id ? 'Activité modifiée' : 'Activité ajoutée');
      onSaved();
    } catch (err) { toast.error(err.message); } finally { setOccupe(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{activite.id ? "Modifier l'activité" : 'Nouvelle activité'}</DialogTitle>
          <DialogDescription>{ville}</DialogDescription>
        </DialogHeader>
        <form onSubmit={enregistrer} className="space-y-3">
          <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Titre</span><input required value={f.titre} onChange={maj('titre')} placeholder="Ex. Formation des nouveaux, sortie, réunion…" className={champ} /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Département</span>
            <select value={f.departement} onChange={maj('departement')} className={champ}>{depts.map((d) => <option key={d}>{d}</option>)}</select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Date</span><input type="date" required value={f.date} onChange={maj('date')} className={champ} /></label>
            <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Heure</span><input type="time" value={f.heure} onChange={maj('heure')} className={champ} /></label>
          </div>
          <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Lieu</span><input value={f.lieu} onChange={maj('lieu')} placeholder="Facultatif" className={champ} /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Description</span><textarea value={f.description} onChange={maj('description')} rows={3} className="w-full rounded-md border border-slate-200 p-2.5 text-sm outline-none focus:border-indigo-500" /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Statut</span>
            <select value={f.statut} onChange={maj('statut')} className={champ}>{['planifie', 'fait', 'pas_fait', 'annule'].map((k) => <option key={k} value={k}>{STATUTS[k].label}</option>)}</select>
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className={bouton}>Annuler</button>
            <button type="submit" disabled={occupe} className={boutonPrincipal}>{occupe && <Loader2 className="h-4 w-4 animate-spin" />}Enregistrer</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditeurRdv({ rdv, depts, ville, onClose, onSaved }) {
  const [f, setF] = useState({ ...rdv });
  const [occupe, setOccupe] = useState(false);
  const maj = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const enregistrer = async (e) => {
    e.preventDefault();
    setOccupe(true);
    try { await starsApi('/rendez-vous', { method: 'POST', body: { ...f, ville } }); toast.success('Rendez-vous enregistré'); onSaved(); } catch (err) { toast.error(err.message); } finally { setOccupe(false); }
  };
  const supprimer = async () => {
    if (!window.confirm('Supprimer ce rendez-vous régulier ?')) return;
    try { await starsApi(`/rendez-vous/${rdv.id}`, { method: 'DELETE', params: { ville } }); onSaved(); } catch (err) { toast.error(err.message); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{rdv.id ? 'Rendez-vous régulier' : 'Nouveau rendez-vous régulier'}</DialogTitle>
          <DialogDescription>Temps de prière, réunion d'équipe… qui revient à date fixe.</DialogDescription>
        </DialogHeader>
        <form onSubmit={enregistrer} className="space-y-3">
          <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Intitulé</span><input required value={f.titre} onChange={maj('titre')} className={champ} /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Département</span>
            <select value={f.departement} onChange={maj('departement')} className={champ}>{depts.map((d) => <option key={d}>{d}</option>)}</select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Jour</span>
              <select value={f.jour} onChange={maj('jour')} className={`${champ} capitalize`}>{JOURS.map((j) => <option key={j} value={j}>{j}</option>)}</select>
            </label>
            <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Heure</span><input type="time" value={f.heure} onChange={maj('heure')} className={champ} /></label>
          </div>
          <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">Fréquence</span>
            <select value={f.frequence} onChange={maj('frequence')} className={champ}>{Object.entries(FREQ).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </label>
          <div className="flex items-center gap-2 pt-1">
            {rdv.id && <button type="button" onClick={supprimer} className="inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" />Supprimer</button>}
            <div className="flex-1" />
            <button type="button" onClick={onClose} className={bouton}>Annuler</button>
            <button type="submit" disabled={occupe} className={boutonPrincipal}>Enregistrer</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
