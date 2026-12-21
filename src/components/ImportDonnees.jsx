import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, FileJson, Loader2, ShieldCheck, Upload } from 'lucide-react';
import { Button } from './ui/button';

/**
 * Hyper Admin · Import sûr d'un fichier JSON de données.
 * Ajoute les fiches nouvelles et complète les champs vides des fiches existantes ; n'efface et n'écrase rien.
 * Étapes : choisir l'église et le fichier → analyser (aucune écriture) → appliquer (après une sauvegarde téléchargée).
 */

const PAQUET = 300;
const NOM = /^[a-z][a-z0-9_]{1,60}$/;
const INTERNES = new Set(['journal', 'usage', 'mail_parametres', 'mail_envois', 'imports_fichiers']);

/** Collections du fichier : objet { nom: [fiches] }, éventuellement rangé sous « data » ou « collections ». */
function collectionsDu(json) {
  const racine = json && typeof json === 'object' && !Array.isArray(json)
    ? (json.collections && typeof json.collections === 'object' ? json.collections : json.data && typeof json.data === 'object' && !Array.isArray(json.data) ? json.data : json)
    : {};
  return Object.entries(racine)
    .filter(([nom, v]) => Array.isArray(v) && v.some((d) => d && typeof d === 'object') && NOM.test(nom) && !nom.startsWith('hyper') && !nom.startsWith('e_') && !INTERNES.has(nom))
    .map(([nom, v]) => ({ nom, documents: v.filter((d) => d && typeof d === 'object' && !Array.isArray(d)) }));
}

const somme = (a, b) => Object.fromEntries(Object.keys(b).map((k) => [k, (a?.[k] || 0) + b[k]]));

export default function ImportDonnees({ appel, eglises }) {
  const [eglise, setEglise] = useState('principal');
  const [fichier, setFichier] = useState(null);
  const [colls, setColls] = useState([]);
  const [choix, setChoix] = useState({});
  const [analyse, setAnalyse] = useState(null);
  const [resultat, setResultat] = useState(null);
  const [enCours, setEnCours] = useState('');
  const [progres, setProgres] = useState(0);

  const choisies = useMemo(() => colls.filter((c) => choix[c.nom]), [colls, choix]);
  const nomEglise = (eglises || []).find((e) => e.id === eglise)?.nom || 'ICC BFC-Italie';

  const lire = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setAnalyse(null); setResultat(null);
    try {
      const c = collectionsDu(JSON.parse(await f.text()));
      if (!c.length) { toast.error('Aucune donnée reconnue dans ce fichier.'); return; }
      setFichier(f.name); setColls(c); setChoix(Object.fromEntries(c.map((x) => [x.nom, true])));
    } catch { toast.error("Ce fichier n'est pas un JSON lisible."); }
  };

  /** Envoie chaque collection choisie par paquets ; additionne les bilans. */
  const parcourir = async (action) => {
    const total = choisies.reduce((n, c) => n + Math.ceil(c.documents.length / PAQUET), 0) || 1;
    let fait = 0;
    const bilans = {};
    for (const c of choisies) {
      for (let i = 0; i < c.documents.length; i += PAQUET) {
        const b = await appel(`/import/${action}`, { method: 'POST', body: JSON.stringify({ eglise, collection: c.nom, documents: c.documents.slice(i, i + PAQUET) }) });
        bilans[c.nom] = somme(bilans[c.nom], b);
        fait += 1; setProgres(Math.round((fait / total) * 100));
      }
    }
    return bilans;
  };

  const analyser = async () => {
    setEnCours('analyse'); setProgres(0); setResultat(null);
    try { setAnalyse(await parcourir('analyser')); } catch (e) { toast.error(e.message); } finally { setEnCours(''); }
  };

  const appliquer = async () => {
    const nouveaux = Object.values(analyse || {}).reduce((n, b) => n + b.nouveaux + b.a_completer, 0);
    if (!window.confirm(`Mettre à jour « ${nomEglise} » : ${nouveaux} fiche(s) ajoutée(s) ou complétée(s). Rien ne sera effacé ni écrasé. Une sauvegarde va d'abord être téléchargée. Continuer ?`)) return;
    setEnCours('application'); setProgres(0);
    try {
      // 1. Sauvegarde des collections touchées, téléchargée sur cet ordinateur
      const s = await appel('/import/sauvegarde', { method: 'POST', body: JSON.stringify({ eglise, collections: choisies.map((c) => c.nom) }) });
      const url = URL.createObjectURL(new Blob([JSON.stringify(s)], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = `sauvegarde-avant-import-${eglise}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      // 2. Application
      setResultat(await parcourir('appliquer'));
      setAnalyse(null);
      toast.success('Données mises à jour.');
    } catch (e) { toast.error(e.message); } finally { setEnCours(''); }
  };

  const tableau = (bilans, titre) => (
    <div className="overflow-x-auto">
      <p className="mb-2 text-sm font-semibold text-slate-800">{titre}</p>
      <table className="w-full min-w-[560px] text-sm">
        <thead><tr className="border-b text-left text-xs text-slate-500">
          <th className="py-2 pr-3 font-medium">Données</th><th className="py-2 pr-3 font-medium">Nouvelles fiches</th>
          <th className="py-2 pr-3 font-medium">Fiches complétées</th><th className="py-2 pr-3 font-medium">Déjà à jour</th>
          <th className="py-2 font-medium" title="Champs déjà remplis dans l'application avec une autre valeur : on garde la valeur de l'application.">Différences gardées</th>
        </tr></thead>
        <tbody>
          {Object.entries(bilans).map(([nom, b]) => (
            <tr key={nom} className="border-b border-slate-100">
              <td className="py-2 pr-3 font-medium text-slate-900">{nom}</td>
              <td className="py-2 pr-3 tabular-nums text-emerald-700">{b.nouveaux ? `+${b.nouveaux}` : '—'}</td>
              <td className="py-2 pr-3 tabular-nums text-indigo-700">{b.a_completer ? `${b.a_completer} (${b.champs_completes} champs)` : '—'}</td>
              <td className="py-2 pr-3 tabular-nums text-slate-500">{b.identiques || '—'}</td>
              <td className="py-2 tabular-nums text-slate-500">{b.differences_gardees || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const rien = analyse && Object.values(analyse).every((b) => !b.nouveaux && !b.a_completer);

  return (
    <section className="space-y-5 rounded-2xl border bg-white p-5 shadow-sm" data-testid="hyper-import">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><ShieldCheck className="h-5 w-5" /></span>
        <div>
          <h2 className="font-semibold text-slate-900">Import de données (sans risque)</h2>
          <p className="mt-1 text-sm text-slate-600">
            Ajoute les nouvelles fiches d'un fichier JSON et complète les champs vides des fiches existantes.
            <b> Rien n'est effacé, et une valeur déjà remplie dans l'application n'est jamais remplacée.</b> Une sauvegarde est téléchargée juste avant.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-slate-700">Église à mettre à jour</span>
          <select className="h-10 w-full rounded-md border border-slate-200 bg-white px-3" value={eglise} onChange={(e) => { setEglise(e.target.value); setAnalyse(null); setResultat(null); }} data-testid="import-eglise">
            {(eglises?.length ? eglises : [{ id: 'principal', nom: 'ICC BFC-Italie' }]).map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-slate-700">Fichier JSON</span>
          <span className="flex h-10 cursor-pointer items-center gap-2 rounded-md border border-dashed border-slate-300 px-3 text-slate-600 hover:bg-slate-50">
            <FileJson className="h-4 w-4" />{fichier || 'Choisir le fichier…'}
            <input type="file" accept=".json,application/json" className="hidden" onChange={lire} data-testid="import-fichier" />
          </span>
        </label>
      </div>

      {!!colls.length && (
        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">Données trouvées dans le fichier</p>
          <div className="flex flex-wrap gap-2">
            {colls.map((c) => (
              <label key={c.nom} className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${choix[c.nom] ? 'border-indigo-300 bg-indigo-50 text-indigo-900' : 'border-slate-200 text-slate-500'}`}>
                <input type="checkbox" className="accent-indigo-600" checked={!!choix[c.nom]} onChange={(e) => { setChoix({ ...choix, [c.nom]: e.target.checked }); setAnalyse(null); }} />
                {c.nom} <span className="tabular-nums text-xs opacity-70">{c.documents.length}</span>
              </label>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" disabled={!choisies.length || !!enCours} onClick={analyser} data-testid="import-analyser">
              {enCours === 'analyse' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}1. Analyser (ne modifie rien)
            </Button>
            <Button type="button" disabled={!analyse || rien || !!enCours} onClick={appliquer} data-testid="import-appliquer">
              {enCours === 'application' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}2. Mettre à jour
            </Button>
            {enCours && <span className="text-sm tabular-nums text-slate-500">{progres} %</span>}
          </div>
        </div>
      )}

      {analyse && tableau(analyse, `Ce qui changera dans « ${nomEglise} »`)}
      {rien && <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">Tout est déjà à jour : aucune nouvelle information dans ce fichier.</p>}
      {resultat && (
        <div className="space-y-3 rounded-xl bg-emerald-50/60 p-4" data-testid="import-resultat">
          <p className="flex items-center gap-2 font-semibold text-emerald-800"><CheckCircle2 className="h-5 w-5" />Mise à jour terminée</p>
          {tableau(resultat, 'Bilan')}
        </div>
      )}
    </section>
  );
}
