import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, BadgeCheck, CalendarDays, Copy, Download, ExternalLink, LayoutGrid, Link2, Loader2, Lock, Pencil, Plus, RefreshCw, Rows3, Trash2, Unlock, Users,
} from 'lucide-react';
import { toast } from 'sonner';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import AppShell from '../components/AppShell';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { lienPublic } from '../lib/eglise';
import { PlanningTableau, pdfPlanning } from '../components/stars/PlanningTableau';
import { couleurDept, dateCourte, dateLongue, iso, starsApi, useVilleStars } from '../lib/stars';

/** Plannings d'événement à remplir par lien (ex. « Planning de service Nuit de la Traversée »). */

const bouton = 'inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50';
const champ = 'h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15';
const lien = (c) => lienPublic(`/planning-stars/${c.jeton}`);
const TYPES_Q = [['oui_non', 'Oui / Non'], ['choix', 'Choix dans une liste'], ['texte', 'Réponse libre']];

function EditeurQuestions({ questions, onChange }) {
  const maj = (k, v) => onChange(questions.map((q, i) => (i === k ? { ...q, ...v } : q)));
  const deplacer = (k, d) => { const l = [...questions]; [l[k], l[k + d]] = [l[k + d], l[k]]; onChange(l); };
  return (
    <div className="rounded-lg border border-slate-200 p-3" data-testid="questions-editeur">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-semibold text-slate-800">Questions personnalisées <span className="font-normal text-slate-500">(facultatif)</span></p>
        {questions.length < 10 && (
          <button type="button" onClick={() => onChange([...questions, { texte: '', type: 'oui_non', options: '', obligatoire: false }])} className="inline-flex items-center gap-1 text-sm font-medium text-indigo-700 hover:underline" data-testid="question-ajouter">
            <Plus className="h-4 w-4" />Ajouter une question
          </button>
        )}
      </div>
      {!questions.length && <p className="text-xs text-slate-500">Exemple : « Serez-vous à la répétition de samedi ? », « Taille de t-shirt ».</p>}
      <div className="space-y-3">
        {questions.map((q, k) => (
          <div key={q.id || k} className="rounded-md bg-slate-50 p-3">
            <div className="flex gap-2">
              <input className="h-9 flex-1 rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus:border-indigo-500" placeholder={`Question ${k + 1}`} value={q.texte} onChange={(e) => maj(k, { texte: e.target.value })} data-testid={`question-texte-${k}`} />
              <button type="button" disabled={k === 0} onClick={() => deplacer(k, -1)} className="rounded px-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-30" aria-label="Monter">↑</button>
              <button type="button" disabled={k === questions.length - 1} onClick={() => deplacer(k, 1)} className="rounded px-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-30" aria-label="Descendre">↓</button>
              <button type="button" onClick={() => onChange(questions.filter((_, i) => i !== k))} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label="Supprimer la question"><Trash2 className="h-4 w-4" /></button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <select className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm" value={q.type} onChange={(e) => maj(k, { type: e.target.value })} aria-label="Type de réponse" data-testid={`question-type-${k}`}>
                {TYPES_Q.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
              <label className="flex items-center gap-1.5 text-sm text-slate-700"><input type="checkbox" className="h-4 w-4" checked={q.obligatoire} onChange={(e) => maj(k, { obligatoire: e.target.checked })} />Obligatoire</label>
            </div>
            {q.type === 'choix' && (
              <textarea className="mt-2 h-20 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500" placeholder={'Un choix par ligne\nS\nM\nL'} value={q.options} onChange={(e) => maj(k, { options: e.target.value })} data-testid={`question-options-${k}`} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const prochainsDimanches = (n = 6) => {
  const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
  return Array.from({ length: n }, (_, k) => { const x = new Date(d); x.setDate(d.getDate() + k * 7); return iso(x); });
};
const lignes = (t) => (t || '').split('\n').map((x) => x.trim()).filter(Boolean);

function copier(c) {
  navigator.clipboard.writeText(lien(c)).then(() => toast.success('Lien copié : envoyez-le aux STARS.'), () => toast.error('Copie impossible.'));
}

function FormulaireCollecte({ ouvert, onClose, departements, initial, onSave }) {
  const [f, setF] = useState(null);
  const [tous, setTous] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  useEffect(() => {
    if (!ouvert) return;
    const i = initial || {};
    setF({ titre: i.titre || '', date: i.date || '', description: i.description || '', departements: i.departements || [],
      moments: (i.moments || []).join('\n'), roles: (i.roles || []).join('\n'), type: i.type || 'evenement',
      planning_service: i.planning_service !== false, planning_public: i.planning_public !== false, question_badge: i.question_badge !== false,
      questions: (i.questions || []).map((q) => ({ ...q, options: (q.options || []).join('\n') })) });
    setTous(!(i.departements || []).length);
  }, [ouvert, initial]);
  if (!f) return null;
  const choisirType = (type) => setF((x) => ({
    ...x, type,
    moments: type === 'dimanche' && !x.moments.trim() ? 'Culte 1\nCulte 2' : (type === 'evenement' && x.moments === 'Culte 1\nCulte 2' ? '' : x.moments),
  }));
  const majDate = (date) => setF((x) => ({
    ...x, date,
    titre: x.type === 'dimanche' && (!x.titre || x.titre.startsWith('Planning de service du ')) && date ? `Planning de service du ${dateLongue(date)}` : x.titre,
  }));
  const basculer = (d) => setF((x) => ({ ...x, departements: x.departements.includes(d) ? x.departements.filter((y) => y !== d) : [...x.departements, d] }));
  const valider = async (e) => {
    e.preventDefault();
    if (!f.titre.trim()) { toast.error('Donnez un titre au planning.'); return; }
    if (!tous && !f.departements.length) { toast.error('Choisissez au moins un département.'); return; }
    if (f.planning_service && !f.date) { toast.error('Choisissez la date dans le calendrier.'); return; }
    const qChoix = f.questions.find((q) => q.texte.trim() && q.type === 'choix' && lignes(q.options).length < 2);
    if (qChoix) { toast.error(`« ${qChoix.texte} » : proposez au moins deux choix.`); return; }
    setEnvoi(true);
    try {
      await onSave({ titre: f.titre, date: f.date || '', description: f.description, departements: tous ? [] : f.departements, moments: lignes(f.moments), roles: lignes(f.roles),
        type: f.type, planning_service: f.planning_service, planning_public: f.planning_public, question_badge: f.question_badge,
        questions: f.questions.filter((q) => q.texte.trim()).map((q) => ({ ...q, options: q.type === 'choix' ? lignes(q.options) : [] })) });
      onClose();
    } catch (err) { toast.error(err.message); } finally { setEnvoi(false); }
  };
  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{initial ? 'Modifier le planning' : 'Nouveau planning à remplir'}</DialogTitle>
          <DialogDescription>Les STARS reçoivent un lien : elles choisissent leur département, leur nom, leur rôle et laissent un commentaire.</DialogDescription>
        </DialogHeader>
        <form onSubmit={valider} className="space-y-4">
          <div>
            <p className="mb-2 text-xs font-medium text-slate-600">Pour quoi ?</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {[['dimanche', 'Un dimanche (cultes)', 'Les STARS choisissent Culte 1 ou Culte 2'], ['evenement', 'Un événement spécial', 'Nuit de prière, conférence, concert…']].map(([v, t, d]) => (
                <button key={v} type="button" onClick={() => choisirType(v)} aria-pressed={f.type === v} data-testid={`collecte-type-${v}`}
                  className={`rounded-lg border p-3 text-left ${f.type === v ? 'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-600/20' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <span className="block text-sm font-semibold text-slate-900">{t}</span><span className="block text-xs text-slate-500">{d}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium text-slate-600">Date *</p>
            <div className="flex flex-wrap items-center gap-2">
              <input type="date" className={`${champ} w-44`} value={f.date} onChange={(e) => majDate(e.target.value)} data-testid="collecte-date" />
              {f.type === 'dimanche' && prochainsDimanches().map((d) => (
                <button key={d} type="button" onClick={() => majDate(d)} aria-pressed={f.date === d}
                  className={`h-9 rounded-full border px-3 text-sm ${f.date === d ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>{dateCourte(d)}</button>
              ))}
            </div>
          </div>
          <label className="block space-y-1"><span className="text-xs font-medium text-slate-600">Titre affiché *</span>
            <input className={champ} value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} placeholder={f.type === 'dimanche' ? 'Planning de service du dimanche' : 'Planning de service Nuit de la Traversée'} data-testid="collecte-titre" /></label>
          <label className="block space-y-1"><span className="text-xs font-medium text-slate-600">Message aux STARS (facultatif)</span>
            <input className={champ} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Merci de remplir avant vendredi" /></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1"><span className="text-xs font-medium text-slate-600">Rôles proposés (un par ligne, facultatif)</span>
              <textarea className={`${champ} h-24 py-2`} value={f.roles} onChange={(e) => setF({ ...f, roles: e.target.value })} placeholder={'Régie\nCadreur\nAccueil'} /></label>
            <label className="block space-y-1"><span className="text-xs font-medium text-slate-600">{f.type === 'dimanche' ? 'Cultes (un par ligne)' : 'Moments (un par ligne, facultatif)'}</span>
              <textarea className={`${champ} h-24 py-2`} value={f.moments} onChange={(e) => setF({ ...f, moments: e.target.value })} placeholder={'Installation 18h\nNuit 20h – 2h\nRangement'} /></label>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium text-slate-600">Départements concernés</p>
            <div className="flex gap-1 rounded-md bg-slate-100 p-1 text-sm">
              <button type="button" onClick={() => setTous(true)} className={`flex-1 rounded px-3 py-1.5 ${tous ? 'bg-white font-semibold shadow-sm' : 'text-slate-600'}`}>Tous les départements</button>
              <button type="button" onClick={() => setTous(false)} className={`flex-1 rounded px-3 py-1.5 ${!tous ? 'bg-white font-semibold shadow-sm' : 'text-slate-600'}`}>Choisir</button>
            </div>
            {!tous && (
              <div className="mt-3 flex max-h-56 flex-wrap gap-2 overflow-y-auto">
                {departements.map((d) => {
                  const on = f.departements.includes(d);
                  return <button key={d} type="button" onClick={() => basculer(d)} aria-pressed={on}
                    className={`rounded-full border px-3 py-1.5 text-sm ${on ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>{d}</button>;
                })}
              </div>
            )}
          </div>
          <EditeurQuestions questions={f.questions} onChange={(questions) => setF({ ...f, questions })} />
          <div className="space-y-2 rounded-lg bg-slate-50 p-3">
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4" checked={f.planning_service} onChange={(e) => setF({ ...f, planning_service: e.target.checked })} />
              <span><b>Ajouter au planning de service</b> à cette date : chaque inscription apparaît dans le planning de son département. Ce qui y est déjà saisi n&apos;est pas touché.</span></label>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4" checked={f.planning_public} onChange={(e) => setF({ ...f, planning_public: e.target.checked })} />
              <span><b>Bouton « Voir le planning »</b> sur le lien : les STARS voient qui sert, où et quand.</span></label>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4" checked={f.question_badge} onChange={(e) => setF({ ...f, question_badge: e.target.checked })} data-testid="collecte-question-badge" />
              <span><b>Question « Avez-vous votre badge de service ? »</b> : vous obtenez la liste des badges à préparer.</span></label>
          </div>
          <div className="flex justify-end gap-2 border-t pt-4">
            <button type="button" onClick={onClose} className={bouton}>Annuler</button>
            <button type="submit" disabled={envoi} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60" data-testid="collecte-enregistrer">
              {envoi && <Loader2 className="h-4 w-4 animate-spin" />}{initial ? 'Enregistrer' : 'Créer le lien'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Planning complet d'un événement : par département (liste) ou en grille département × moment. */
function ConflitAValider({ r, reps, onDecider }) {
  const star = (r.conflits || []).find((k) => k.type === 'star_existante');
  const doublon = (r.conflits || []).find((k) => k.type === 'doublon');
  const [choix, setChoix] = useState({ star: '', doublon: '' });
  const autres = reps.filter((x) => (doublon?.avec || []).includes(x.id));
  const pret = (!star || choix.star) && (!doublon || choix.doublon);
  const Choix = ({ k, options }) => (
    <div className="mt-2 flex flex-wrap gap-2">
      {options.map(([v, t]) => (
        <button key={v} type="button" onClick={() => setChoix((c) => ({ ...c, [k]: v }))} aria-pressed={choix[k] === v}
          className={`rounded-md border px-3 py-1.5 text-sm font-medium ${choix[k] === v ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>{t}</button>
      ))}
    </div>
  );
  return (
    <li className="rounded-lg border border-rose-200 bg-white p-4" data-testid="conflit">
      <p className="font-semibold text-slate-900">{r.nom} <span className="font-normal text-slate-500">· {r.departement}{(r.moments || []).length ? ` · ${r.moments.join(', ')}` : ''}{r.role ? ` · ${r.role}` : ''}</span></p>
      {star && (
        <div className="mt-3">
          <p className="text-sm text-slate-700">Une STAR <b>{star.star_nom}</b> existe déjà{star.star_departements?.length ? ` (${star.star_departements.join(', ')})` : ''}. Est-ce la même personne ?</p>
          <Choix k="star" options={[['meme', 'Oui, même personne'], ['nouvelle', 'Non, créer une nouvelle STAR']]} />
        </div>
      )}
      {doublon && (
        <div className="mt-3">
          <p className="text-sm text-slate-700">Déjà inscrit(e) : {autres.length ? autres.map((x) => `${x.departement}${(x.moments || []).length ? ` (${x.moments.join(', ')})` : ''}`).join(' ; ') : 'inscription précédente'}.</p>
          <Choix k="doublon" options={[['garder', 'Garder les deux'], ['remplacer', 'Garder seulement la nouvelle']]} />
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
        <button type="button" disabled={!pret} onClick={() => onDecider(r, { action: 'valider', ...choix })} className="h-9 rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white disabled:opacity-40" data-testid="conflit-valider">Valider</button>
        <button type="button" onClick={() => onDecider(r, { action: 'refuser' })} className="h-9 rounded-md border border-slate-200 px-4 text-sm font-medium text-rose-600 hover:bg-rose-50" data-testid="conflit-refuser">Refuser cette inscription</button>
      </div>
    </li>
  );
}

function VueGenerale({ collecte, onRetour, onModifier }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [vue, setVue] = useState('liste');
  const [deptBadges, setDeptBadges] = useState('');
  const [ajout, setAjout] = useState(null);
  const charger = useCallback(() => starsApi(`/collectes/${collecte.id}/reponses`).then(setData).catch((e) => toast.error(e.message)), [collecte.id]);
  useEffect(() => { charger(); }, [charger]);

  const toutes = data?.reponses || [];
  const reps = toutes.filter((r) => r.statut !== 'a_valider');
  const c = data?.collecte || collecte;
  const parDept = useMemo(() => {
    const m = {};
    (c.departements?.length ? c.departements : []).forEach((d) => { m[d] = []; });
    reps.forEach((r) => { (m[r.departement] = m[r.departement] || []).push(r); });
    return Object.entries(m).sort(([a], [b]) => a.localeCompare(b, 'fr'));
  }, [reps, c.departements]);
  const moments = c.moments || [];

  const pdf = () => {
    if (vue === 'grille') {
      pdfPlanning({ titre: c.titre, sousTitre: [`Ministère des STARS · ${c.ville}`, c.date && dateLongue(c.date)].filter(Boolean).join(' · '),
        lignes: parDept.map(([d, l]) => ({ departement: d, personnes: l })), moments });
      return;
    }
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(16); doc.text(c.titre, 14, 16);
    doc.setFontSize(10); doc.setTextColor(100);
    doc.text([c.ville, c.date ? dateLongue(c.date) : '', `${reps.length} inscrit${reps.length > 1 ? 's' : ''}`].filter(Boolean).join(' · '), 14, 23);
    doc.setTextColor(0);
    if (vue === 'grille' && moments.length) {
      autoTable(doc, {
        startY: 29, head: [['Département', ...moments]],
        body: parDept.map(([d, l]) => [d, ...moments.map((m) => l.filter((r) => (r.moments || []).includes(m)).map((r) => `${r.nom}${r.role ? ` (${r.role})` : ''}`).join('\n'))]),
        styles: { fontSize: 8, cellPadding: 2, valign: 'top' }, headStyles: { fillColor: [79, 70, 229] }, columnStyles: { 0: { fontStyle: 'bold', cellWidth: 40 } },
      });
    } else {
      const avecMoments = moments.length > 0;
      const body = [];
      parDept.forEach(([d, l]) => {
        const vide = ['—', ...Array((avecMoments ? 4 : 3) + questions.length).fill('')];
        if (!l.length) { body.push([{ content: d, styles: { fontStyle: 'bold' } }, ...vide]); return; }
        l.forEach((r, i) => {
          const cellules = [r.nom, r.role || '', ...(avecMoments ? [(r.moments || []).join(', ')] : []), r.badge === 'non' ? 'Non' : r.badge === 'oui' ? 'Oui' : '', ...questions.map((q) => valeurQ(r, q)), r.commentaire || ''];
          body.push(i === 0 ? [{ content: d, rowSpan: l.length, styles: { fontStyle: 'bold' } }, ...cellules] : cellules);
        });
      });
      autoTable(doc, {
        startY: 29, head: [['Département', 'Nom', 'Rôle', ...(avecMoments ? ['Moments'] : []), 'Badge', ...questions.map((q) => q.texte), 'Commentaire']], body,
        styles: { fontSize: 9, cellPadding: 2.2, valign: 'top' }, headStyles: { fillColor: [79, 70, 229] },
      });
    }
    doc.save(`${c.titre.replace(/[^\p{L}\p{N}]+/gu, '_')}.pdf`);
  };

  const questions = c.questions || [];
  const resume = questions.map((q) => {
    const vals = reps.map((r) => r.questions?.[q.id]).filter(Boolean);
    const comptes = q.type === 'texte' ? [] : (q.type === 'oui_non' ? ['oui', 'non'] : q.options).map((o) => [o, vals.filter((v) => v === o).length]);
    return { q, vals, comptes };
  });
  const valeurQ = (r, q) => { const v = r.questions?.[q.id] || ''; return q.type === 'oui_non' ? ({ oui: 'Oui', non: 'Non' }[v] || '') : v; };
  const enConflit = toutes.filter((r) => r.statut === 'a_valider');
  const decider = async (r, corps) => {
    if (corps.action === 'refuser' && !window.confirm(`Refuser l'inscription de ${r.nom} (${r.departement}) ?`)) return;
    try {
      await starsApi(`/collectes/${c.id}/reponses/${r.id}/decider`, { method: 'POST', body: corps });
      toast.success(corps.action === 'refuser' ? 'Inscription refusée.' : 'Inscription validée.'); charger();
    } catch (e) { toast.error(e.message); }
  };
  const sansBadgeTous = reps.filter((r) => r.badge === 'non');
  const deptsSansBadge = [...new Set(sansBadgeTous.map((r) => r.departement))].sort((a, b) => a.localeCompare(b, 'fr'));
  const sansBadge = sansBadgeTous.filter((r) => !deptBadges || r.departement === deptBadges).sort((a, b) => a.departement.localeCompare(b.departement, 'fr') || a.nom.localeCompare(b.nom, 'fr'));
  const pdfBadges = () => {
    const doc = new jsPDF();
    doc.setFontSize(16); doc.text(`Badges à préparer · ${c.titre}`, 14, 16);
    doc.setFontSize(10); doc.setTextColor(100);
    doc.text([c.ville, deptBadges, c.date ? dateLongue(c.date) : '', `${sansBadge.length} badge${sansBadge.length > 1 ? 's' : ''}`].filter(Boolean).join(' · '), 14, 23);
    doc.setTextColor(0);
    autoTable(doc, {
      startY: 29, head: [['Fait', 'Nom', 'Département', 'Rôle', ...(moments.length ? ['Moments'] : [])]],
      body: sansBadge.map((r) => ['', r.nom, r.departement, r.role || '', ...(moments.length ? [(r.moments || []).join(', ')] : [])]),
      styles: { fontSize: 10, cellPadding: 2.5 }, headStyles: { fillColor: [180, 83, 9] }, columnStyles: { 0: { cellWidth: 14 } },
    });
    doc.save(`Badges_${deptBadges ? `${deptBadges}_` : ""}${c.titre.replace(/[^\p{L}\p{N}]+/gu, '_')}.pdf`);
  };

  const supprimer = async (r) => {
    if (!window.confirm(`Retirer ${r.nom} (${r.departement}) du planning ?`)) return;
    try { await starsApi(`/collectes/${c.id}/reponses/${r.id}`, { method: 'DELETE' }); toast.success('Inscription retirée.'); charger(); } catch (e) { toast.error(e.message); }
  };
  const sauverAjout = async (e) => {
    e.preventDefault();
    const corps = { departement: ajout.departement, nom: ajout.nom, role: ajout.role, commentaire: ajout.commentaire, moments: ajout.moments || [], badge: ajout.badge || '' };
    try {
      if (ajout.id) {
        await starsApi(`/collectes/${c.id}/reponses/${ajout.id}`, { method: 'PUT', body: { ...corps, star_id: ajout.star_id || null, corriger_fiche: !!ajout.corriger_fiche } });
        toast.success(ajout.departement !== ajout.departementInitial ? `Déplacé vers ${ajout.departement}.` : 'Inscription modifiée.');
      } else {
        await starsApi(`/collectes/${c.id}/reponses`, { method: 'POST', body: corps });
        toast.success('Ajouté au planning.');
      }
      setAjout(null); charger();
    } catch (err) { toast.error(err.message); }
  };
  const modifier = (r) => setAjout({ id: r.id, star_id: r.star_id, departement: r.departement, departementInitial: r.departement, nom: r.nom, role: r.role || '',
    commentaire: r.commentaire || '', moments: r.moments || [], badge: r.badge || '', corriger_fiche: true });
  const [deptsVille, setDeptsVille] = useState([]);
  useEffect(() => { starsApi('/contexte', { params: { ville: collecte.ville } }).then((d) => setDeptsVille((d.departements || []).map((x) => x.nom))).catch(() => {}); }, [collecte.ville]);
  const deptsChoix = c.departements?.length ? c.departements
    : [...new Set([...deptsVille, ...parDept.map(([d]) => d)])].sort((a, b) => a.localeCompare(b, 'fr'));

  return (
    <div>
      <button type="button" onClick={onRetour} className="mb-4 flex items-center gap-1 text-sm font-medium text-indigo-700 hover:underline"><ArrowLeft className="h-4 w-4" />Tous les plannings</button>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 rounded-xl bg-gradient-to-br from-indigo-700 to-violet-600 p-5 text-white">
        <div>
          <h2 className="text-xl font-bold sm:text-2xl">{c.titre}</h2>
          <p className="mt-1 text-sm text-white/85">{[c.date && dateLongue(c.date), `${reps.length} inscrit${reps.length > 1 ? 's' : ''}`, `${parDept.filter(([, l]) => l.length).length} département${parDept.filter(([, l]) => l.length).length > 1 ? 's' : ''}`].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => copier(c)} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-white px-3 text-sm font-semibold text-indigo-700"><Copy className="h-4 w-4" />Copier le lien</button>
          <button type="button" onClick={pdf} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-white/15 px-3 text-sm font-semibold hover:bg-white/25" data-testid="collecte-pdf"><Download className="h-4 w-4" />PDF</button>
          <button type="button" onClick={onModifier} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-white/15 px-3 text-sm font-semibold hover:bg-white/25"><Pencil className="h-4 w-4" />Modifier</button>
        </div>
      </div>
      {c.planning_service !== false && c.date ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          <span><CalendarDays className="mr-1.5 inline h-4 w-4" />Chaque inscription est ajoutée au <b>planning de service</b> du {dateLongue(c.date)}.</span>
          <button type="button" onClick={() => { const [y, m] = c.date.split('-'); navigate(`/ministere-stars/planning?ville=${encodeURIComponent(c.ville)}&annee=${Number(y)}&mois=${Number(m)}&vue=calendrier`); }}
            className="font-semibold underline" data-testid="voir-planning-service">Voir dans le planning de service</button>
        </div>
      ) : (
        <p className="mb-4 rounded-lg bg-slate-100 px-4 py-2.5 text-sm text-slate-600">Ce planning n&apos;est pas relié au planning de service. Modifiez-le pour l&apos;ajouter.</p>
      )}

      {c.question_badge !== false && data && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900" data-testid="badges-a-preparer">
          <span><BadgeCheck className="mr-1.5 inline h-4 w-4" />{sansBadge.length
            ? <><b>{sansBadge.length} badge{sansBadge.length > 1 ? 's' : ''} à préparer</b> : {sansBadge.slice(0, 6).map((r) => r.nom).join(', ')}{sansBadge.length > 6 ? '…' : ''}</>
            : 'Tous les inscrits ont leur badge de service.'}</span>
          {deptsSansBadge.length > 1 && (
            <select value={deptBadges} onChange={(e) => setDeptBadges(e.target.value)} aria-label="Département des badges" data-testid="badges-dept"
              className="h-8 rounded-md border border-amber-300 bg-white px-2 text-sm text-slate-800">
              <option value="">Tous les départements ({sansBadgeTous.length})</option>
              {deptsSansBadge.map((d) => <option key={d} value={d}>{d} ({sansBadgeTous.filter((r) => r.departement === d).length})</option>)}
            </select>
          )}
          {!!sansBadge.length && <button type="button" onClick={() => navigate(`/ministere-stars/badges?ville=${encodeURIComponent(c.ville)}&onglet=evenement&planning=${c.id}${deptBadges ? `&dept=${encodeURIComponent(deptBadges)}` : ''}`)} className="inline-flex items-center gap-1.5 font-semibold underline" data-testid="badges-imprimer"><BadgeCheck className="h-4 w-4" />Imprimer les badges</button>}
          {!!sansBadge.length && <button type="button" onClick={pdfBadges} className="inline-flex items-center gap-1.5 font-semibold underline" data-testid="badges-pdf"><Download className="h-4 w-4" />Liste des badges (PDF)</button>}
        </div>
      )}

      {data && !!enConflit.length && (
        <section className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4" data-testid="conflits">
          <p className="font-semibold text-rose-900">{enConflit.length} inscription{enConflit.length > 1 ? 's' : ''} à décider</p>
          <p className="text-sm text-rose-800">Elles n&apos;apparaissent pas dans le planning tant que vous ne les avez pas validées.</p>
          <ul className="mt-3 space-y-3">{enConflit.map((r) => <ConflitAValider key={r.id} r={r} reps={toutes} onDecider={decider} />)}</ul>
        </section>
      )}

      {data && !!questions.length && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-testid="resume-questions">
          {resume.map(({ q, vals, comptes }) => (
            <div key={q.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-sm font-semibold text-slate-900">{q.texte}</p>
              <p className="text-xs text-slate-500">{vals.length} réponse{vals.length > 1 ? 's' : ''} sur {reps.length}</p>
              {q.type === 'texte' ? (
                <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-sm text-slate-700">
                  {reps.filter((r) => r.questions?.[q.id]).map((r) => <li key={r.id}><span className="font-medium">{r.nom}</span> : {r.questions[q.id]}</li>)}
                  {!vals.length && <li className="text-slate-400">Aucune réponse</li>}
                </ul>
              ) : (
                <div className="mt-2 space-y-1.5">
                  {comptes.map(([o, n]) => (
                    <div key={o} className="flex items-center gap-2 text-sm">
                      <span className="w-20 shrink-0 truncate text-slate-600" title={o}>{q.type === 'oui_non' ? (o === 'oui' ? 'Oui' : 'Non') : o}</span>
                      <span className="relative h-3.5 flex-1"><span className="absolute inset-y-0 left-0 rounded-r-[4px] bg-indigo-500" style={{ width: `${vals.length ? (n / vals.length) * 100 : 0}%`, minWidth: n ? 4 : 0 }} /></span>
                      <span className="w-6 text-right tabular-nums text-slate-700">{n}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-md bg-slate-100 p-1 text-sm">
          <button type="button" onClick={() => setVue('liste')} className={`flex items-center gap-1.5 rounded px-3 py-1.5 ${vue === 'liste' ? 'bg-white font-semibold shadow-sm' : 'text-slate-600'}`}><Rows3 className="h-4 w-4" />Par département</button>
          <button type="button" onClick={() => setVue('grille')} className={`flex items-center gap-1.5 rounded px-3 py-1.5 ${vue === 'grille' ? 'bg-white font-semibold shadow-sm' : 'text-slate-600'}`}><LayoutGrid className="h-4 w-4" />Tableau général</button>
        </div>
        <div className="flex-1" />
        <button type="button" onClick={charger} className={bouton}><RefreshCw className="h-4 w-4" />Actualiser</button>
        <button type="button" onClick={() => setAjout({ departement: deptsChoix[0] || '', nom: '', role: '', commentaire: '', moments: [] })} className={bouton}><Plus className="h-4 w-4" />Ajouter quelqu&apos;un</button>
      </div>

      {!data ? <div className="h-48 animate-pulse rounded-xl bg-white" /> : vue === 'liste' ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-testid="collecte-liste">
          {parDept.map(([d, l]) => {
            const col = couleurDept(d);
            return (
              <div key={d} className="overflow-hidden rounded-xl border border-slate-200 bg-white" style={{ borderTop: `4px solid ${col.fort}` }}>
                <div className="flex items-center justify-between px-4 py-3" style={{ background: col.doux }}>
                  <p className="font-semibold" style={{ color: col.fort }}>{d}</p>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-700">{l.length}</span>
                </div>
                <ul className="divide-y divide-slate-100">
                  {l.map((r) => (
                    <li key={r.id} className="group flex items-start gap-2 px-4 py-2.5 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-900">{r.nom}{r.statut === 'a_valider' && <span className="ml-1.5 rounded bg-rose-100 px-1.5 text-[11px] font-semibold text-rose-700">à décider</span>}{r.badge === 'non' && <span className="ml-1.5 rounded bg-amber-100 px-1.5 text-[11px] font-semibold text-amber-800">sans badge</span>}{r.badge === 'oui' && <span className="ml-1.5 rounded bg-emerald-50 px-1.5 text-[11px] font-medium text-emerald-700">badge</span>}</p>
                        <p className="text-slate-600">{[r.role, (r.moments || []).join(', ')].filter(Boolean).join(' · ') || <span className="text-slate-400">Rôle non précisé</span>}</p>
                        {questions.some((q) => r.questions?.[q.id]) && (
                          <p className="mt-0.5 text-xs text-slate-600">{questions.filter((q) => r.questions?.[q.id]).map((q) => `${q.texte.replace(/[\s?:]+$/, "")} : ${valeurQ(r, q)}`).join(' · ')}</p>
                        )}
                        {r.commentaire && <p className="mt-0.5 text-xs italic text-slate-500">« {r.commentaire} »</p>}
                      </div>
                      <button type="button" onClick={() => modifier(r)} className="rounded p-1 text-slate-400 hover:bg-indigo-50 hover:text-indigo-700" aria-label={`Modifier ${r.nom}`} title="Modifier (département, rôle, badge…)" data-testid="reponse-modifier"><Pencil className="h-4 w-4" /></button>
                      <button type="button" onClick={() => supprimer(r)} className="rounded p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-600" aria-label={`Retirer ${r.nom}`}><Trash2 className="h-4 w-4" /></button>
                    </li>
                  ))}
                  {!l.length && <li className="px-4 py-4 text-sm text-slate-400">Personne pour l&apos;instant</li>}
                </ul>
              </div>
            );
          })}
          {!parDept.length && <p className="rounded-xl bg-white p-10 text-center text-slate-500 md:col-span-2 xl:col-span-3">Aucune inscription pour l&apos;instant. Copiez le lien et envoyez-le aux STARS.</p>}
        </div>
      ) : (
        <PlanningTableau idTest="collecte-grille" titre={c.titre} sousTitre={[`Ministère des STARS · ${c.ville}`, c.date && dateLongue(c.date)].filter(Boolean).join(' · ')}
          lignes={parDept.map(([d, l]) => ({ departement: d, personnes: l }))} moments={moments} />
      )}

      <Dialog open={!!ajout} onOpenChange={(o) => !o && setAjout(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{ajout?.id ? `Modifier l'inscription de ${ajout.nom}` : <>Ajouter quelqu&apos;un au planning</>}</DialogTitle><DialogDescription>{ajout?.id ? 'Changez le département, le rôle, le badge… Le planning de service est mis à jour.' : <>Pour une personne qui n&apos;a pas pu remplir le lien.</>}</DialogDescription></DialogHeader>
          {ajout && (
            <form onSubmit={sauverAjout} className="space-y-3">
              <label className="block space-y-1"><span className="text-xs font-medium text-slate-600">Département</span>
                {deptsChoix.length ? (
                  <select className={champ} value={ajout.departement} onChange={(e) => setAjout({ ...ajout, departement: e.target.value })}>{deptsChoix.map((d) => <option key={d}>{d}</option>)}</select>
                ) : <input className={champ} value={ajout.departement} onChange={(e) => setAjout({ ...ajout, departement: e.target.value })} />}
              </label>
              {ajout.id && ajout.departement !== ajout.departementInitial && ajout.star_id && (
                <label className="flex items-start gap-2 rounded-md bg-indigo-50 p-2.5 text-sm text-indigo-900">
                  <input type="checkbox" className="mt-0.5" checked={!!ajout.corriger_fiche} onChange={(e) => setAjout({ ...ajout, corriger_fiche: e.target.checked })} data-testid="corriger-fiche" />
                  <span>Corriger aussi sa fiche STAR : <b>{ajout.departementInitial}</b> est remplacé par <b>{ajout.departement}</b>.</span>
                </label>
              )}
              {ajout.id ? <p className="text-sm text-slate-700"><span className="text-xs font-medium text-slate-600">Nom :</span> <b>{ajout.nom}</b></p>
                : <label className="block space-y-1"><span className="text-xs font-medium text-slate-600">Nom</span><input className={champ} value={ajout.nom} onChange={(e) => setAjout({ ...ajout, nom: e.target.value })} required /></label>}
              <label className="block space-y-1"><span className="text-xs font-medium text-slate-600">Rôle</span><input className={champ} list="roles-ajout" value={ajout.role} onChange={(e) => setAjout({ ...ajout, role: e.target.value })} /></label>
              <datalist id="roles-ajout">{(c.roles || []).map((r) => <option key={r} value={r} />)}</datalist>
              {!!moments.length && (
                <div className="flex flex-wrap gap-2">{moments.map((m) => {
                  const on = ajout.moments.includes(m);
                  return <button key={m} type="button" onClick={() => setAjout({ ...ajout, moments: on ? ajout.moments.filter((x) => x !== m) : [...ajout.moments, m] })} className={`rounded-full border px-3 py-1 text-sm ${on ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200'}`}>{m}</button>;
                })}</div>
              )}
              {c.question_badge !== false && (
                <label className="block space-y-1"><span className="text-xs font-medium text-slate-600">Badge de service</span>
                  <select className={champ} value={ajout.badge || ''} onChange={(e) => setAjout({ ...ajout, badge: e.target.value })}>
                    <option value="">Non précisé</option><option value="oui">A son badge</option><option value="non">Badge à préparer</option>
                  </select></label>
              )}
              <label className="block space-y-1"><span className="text-xs font-medium text-slate-600">Commentaire</span><input className={champ} value={ajout.commentaire} onChange={(e) => setAjout({ ...ajout, commentaire: e.target.value })} /></label>
              <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setAjout(null)} className={bouton}>Annuler</button><button type="submit" className="h-9 rounded-md bg-indigo-600 px-4 text-sm font-semibold text-white" data-testid="ajout-enregistrer">{ajout.id ? 'Enregistrer' : 'Ajouter'}</button></div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function StarsPlanningsEvenementsPage() {
  const navigate = useNavigate();
  const { ville, setVille, villes, imposee, params, setParams } = useVilleStars();
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null); // { initial }
  const ouverteId = params.get('planning');

  const charger = useCallback(() => {
    if (!ville) return;
    starsApi('/collectes', { params: { ville } }).then(setData).catch((e) => toast.error(e.message));
  }, [ville]);
  useEffect(() => { charger(); }, [charger]);

  const ouvrir = (id) => { const p = new URLSearchParams(params); if (id) p.set('planning', id); else p.delete('planning'); setParams(p); };
  const ouverte = data?.collectes.find((c) => c.id === ouverteId);

  const enregistrer = async (corps) => {
    if (form?.initial) {
      await starsApi(`/collectes/${form.initial.id}`, { method: 'PUT', body: corps });
      toast.success('Planning modifié.');
    } else {
      const c = await starsApi('/collectes', { method: 'POST', body: { ...corps, ville } });
      navigator.clipboard?.writeText(lien(c)).catch(() => {});
      toast.success('Lien créé et copié : envoyez-le aux STARS.');
    }
    charger();
  };
  const basculer = async (c) => {
    try { await starsApi(`/collectes/${c.id}`, { method: 'PUT', body: { actif: !c.actif } }); toast.success(c.actif ? 'Inscriptions fermées.' : 'Inscriptions rouvertes.'); charger(); } catch (e) { toast.error(e.message); }
  };
  const supprimer = async (c) => {
    if (!window.confirm(`Supprimer « ${c.titre} » et ses ${c.inscriptions} inscription(s) ? Le lien ne marchera plus.`)) return;
    try { await starsApi(`/collectes/${c.id}`, { method: 'DELETE' }); toast.success('Planning supprimé.'); charger(); } catch (e) { toast.error(e.message); }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-indigo-600">Ministère des STARS · {ville}</p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Plannings d&apos;événement</h1>
            <p className="text-sm text-slate-500">Créez un lien, envoyez-le : chaque STAR s&apos;inscrit avec son département, son rôle et un commentaire.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => navigate(`/ministere-stars/tableau-de-bord?ville=${encodeURIComponent(ville)}`)} className={bouton}><ArrowLeft className="h-4 w-4" />Tableau de bord STARS</button>
            {!imposee && villes.length > 1 && (
              <select value={ville} onChange={(e) => setVille(e.target.value)} className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm" aria-label="Ville">
                {villes.map((v) => <option key={v}>{v}</option>)}
              </select>
            )}
            {!ouverte && <button type="button" onClick={() => setForm({ initial: null })} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700" data-testid="collecte-nouveau"><Plus className="h-4 w-4" />Nouveau lien</button>}
          </div>
        </div>

        {ouverte ? (
          <VueGenerale key={`${ouverte.id}-${ouverte.maj_le || ''}`} collecte={ouverte} onRetour={() => ouvrir(null)} onModifier={() => setForm({ initial: ouverte })} />
        ) : !data ? <div className="h-40 animate-pulse rounded-xl bg-white" /> : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-testid="collectes">
            {data.collectes.map((c) => (
              <div key={c.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <button type="button" onClick={() => ouvrir(c.id)} className="text-left">
                    <p className="font-semibold text-slate-900 hover:text-indigo-700">{c.titre}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500">{c.date ? <><CalendarDays className="h-3.5 w-3.5" />{dateLongue(c.date)}</> : 'Sans date'}</p>
                  </button>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${c.actif ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{c.actif ? 'Ouvert' : 'Fermé'}</span>
                </div>
                <p className="mt-2 text-xs font-medium text-slate-500">{c.type === 'dimanche' ? 'Dimanche (cultes)' : 'Événement spécial'}{c.planning_service !== false && c.date ? ' · relié au planning de service' : ''}</p>
                <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-700"><Users className="h-4 w-4 text-indigo-500" /><b>{c.inscriptions}</b> inscrit{c.inscriptions > 1 ? 's' : ''} · {c.departements?.length ? `${c.departements.length} département${c.departements.length > 1 ? 's' : ''}` : 'tous les départements'}</p>
                {c.conflits > 0 && <p className="mt-1 text-sm font-semibold text-rose-700">{c.conflits} inscription{c.conflits > 1 ? 's' : ''} à décider</p>}
                {c.question_badge !== false && c.sans_badge > 0 && <p className="mt-1 text-sm font-medium text-amber-700">{c.sans_badge} badge{c.sans_badge > 1 ? 's' : ''} à préparer</p>}
                <div className="mt-3 flex items-center gap-2 rounded-md bg-slate-50 px-2 py-1.5"><Link2 className="h-4 w-4 shrink-0 text-slate-400" /><span className="truncate text-xs text-slate-600">{lien(c)}</span></div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={() => copier(c)} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-700" data-testid="collecte-copier"><Copy className="h-4 w-4" />Copier le lien</button>
                  <button type="button" onClick={() => ouvrir(c.id)} className={bouton}><LayoutGrid className="h-4 w-4" />Voir le planning</button>
                  <a href={lien(c)} target="_blank" rel="noopener noreferrer" className={bouton} aria-label="Ouvrir le lien"><ExternalLink className="h-4 w-4" /></a>
                  <button type="button" onClick={() => basculer(c)} className={bouton} aria-label={c.actif ? 'Fermer les inscriptions' : 'Rouvrir les inscriptions'} title={c.actif ? 'Fermer les inscriptions' : 'Rouvrir les inscriptions'}>{c.actif ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}</button>
                  <button type="button" onClick={() => supprimer(c)} className={`${bouton} text-rose-600`} aria-label="Supprimer"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            ))}
            {!data.collectes.length && (
              <div className="rounded-xl border-2 border-dashed border-slate-200 bg-white p-10 text-center md:col-span-2 xl:col-span-3">
                <Link2 className="mx-auto h-10 w-10 text-indigo-300" />
                <p className="mt-3 font-semibold text-slate-900">Aucun planning d&apos;événement</p>
                <p className="mt-1 text-sm text-slate-500">Exemple : « Planning de service Nuit de la Traversée ».</p>
                <button type="button" onClick={() => setForm({ initial: null })} className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-md bg-indigo-600 px-4 text-sm font-semibold text-white"><Plus className="h-4 w-4" />Créer le premier lien</button>
              </div>
            )}
          </div>
        )}
      </div>
      <FormulaireCollecte ouvert={!!form} onClose={() => setForm(null)} departements={data?.departements || []} initial={form?.initial} onSave={enregistrer} />
    </AppShell>
  );
}
