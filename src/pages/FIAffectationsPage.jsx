import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2, MapPin, MessageCircle, Phone, RefreshCw, UserCheck, UserMinus, Users } from 'lucide-react';
import { toast } from 'sonner';
import AppShell from '../components/AppShell';
import CarteFI from '../components/CarteFI';
import { useCities } from '../contexts/CitiesContext';

const API = `${import.meta.env.VITE_BACKEND_URL || ''}/api`;
const headers = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token') || ''}` });

async function api(path, options = {}) {
  const r = await fetch(`${API}${path}`, { ...options, headers: headers() });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.detail || `Erreur ${r.status}`);
  return d;
}

const VIOLET = '#6a4ce2';
const ORANGE = '#f08c2e';
const VERT = '#1f9d63';

/** Numéro au format international pour WhatsApp (France par défaut, Italie si 3xx). */
export function numeroInternational(tel) {
  let n = String(tel || '').replace(/[^\d+]/g, '');
  if (!n) return '';
  if (n.startsWith('+')) return n.slice(1);
  if (n.startsWith('00')) return n.slice(2);
  if (n.startsWith('0')) return `33${n.slice(1)}`;
  if (n.length === 10 && n.startsWith('3')) return `39${n}`;
  return n;
}

const messagePilote = (pilote, fi, p) => `Bonjour ${pilote.prenom || ''}, une nouvelle personne a été orientée vers votre Famille d'Impact ${fi.nom} : ${p.prenom} ${p.nom}${p.telephone ? `, ${p.telephone}` : ''}${p.adresse ? `, ${p.adresse}` : ''}. Merci de prendre contact avec elle. ICC BFC-Italie`;

function ContactPilote({ pilote, fi, personne }) {
  const texte = encodeURIComponent(messagePilote(pilote, fi, personne));
  const wa = numeroInternational(pilote.telephone);
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-medium text-gray-800">{pilote.prenom} {pilote.nom}</span>
      {pilote.telephone ? (
        <>
          <a className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-gray-700 hover:bg-gray-50" href={`tel:${pilote.telephone}`}><Phone className="h-3.5 w-3.5" />Appeler</a>
          <a className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-gray-700 hover:bg-gray-50" href={`sms:${pilote.telephone}?body=${texte}`}><MessageCircle className="h-3.5 w-3.5" />SMS</a>
          {wa && <a className="inline-flex items-center gap-1 rounded-md border border-green-200 bg-green-50 px-2 py-1 text-green-700 hover:bg-green-100" href={`https://wa.me/${wa}?text=${texte}`} target="_blank" rel="noreferrer">WhatsApp</a>}
        </>
      ) : <span className="text-gray-400">pas de numéro</span>}
    </div>
  );
}

function CartePersonne({ p, familles, onAffecter, onRetirer, occupe }) {
  const [autre, setAutre] = useState('');
  const fiAffectee = p.affectation && familles.find((f) => f.id === p.affectation.fi_id);
  return (
    <div className="rounded-lg border bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-gray-900">{p.prenom} {p.nom}</p>
          <p className="text-sm text-gray-600">{p.adresse}</p>
          <p className="text-xs text-gray-500">
            {p.telephone || 'pas de téléphone'}
            {p.date_arrivee ? ` · arrivé(e) le ${new Date(p.date_arrivee).toLocaleDateString('fr-FR')}` : ''}
          </p>
        </div>
        {p.introuvable && <span className="rounded bg-red-50 px-2 py-0.5 text-xs text-red-700">adresse introuvable</span>}
        {p.lat == null && !p.introuvable && <span className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-600">pas encore localisée</span>}
      </div>

      {fiAffectee ? (
        <div className="mt-3 rounded-md bg-green-50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-green-800"><UserCheck className="mr-1 inline h-4 w-4" />Affecté(e) à <strong>{fiAffectee.nom}</strong></p>
            <button type="button" disabled={occupe} onClick={() => onRetirer(p)} className="inline-flex items-center gap-1 text-xs text-gray-600 hover:text-red-600"><UserMinus className="h-3.5 w-3.5" />Retirer</button>
          </div>
          <div className="mt-2 space-y-1.5">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Contacter le pilote</p>
            {fiAffectee.pilotes.length ? fiAffectee.pilotes.map((pl, i) => <ContactPilote key={i} pilote={pl} fi={fiAffectee} personne={p} />) : <p className="text-sm text-gray-500">Aucun pilote enregistré pour cette FI.</p>}
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          {p.suggestions.length > 0 && <p className="text-xs font-medium uppercase tracking-wide text-gray-500">FI les plus proches</p>}
          {p.suggestions.map((s, i) => {
            const fi = familles.find((f) => f.id === s.fi_id);
            return (
              <div key={s.fi_id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2">
                <div className="text-sm">
                  <span className="font-medium text-gray-900">{s.nom}</span>
                  <span className="ml-2 text-gray-500">{s.distance_km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km</span>
                  {i === 0 && <span className="ml-2 rounded bg-indigo-50 px-1.5 py-0.5 text-xs text-indigo-700">recommandée</span>}
                  {fi?.pilotes?.length > 0 && <span className="block text-xs text-gray-500">Pilote : {fi.pilotes.map((pl) => `${pl.prenom} ${pl.nom}`).join(', ')}</span>}
                </div>
                <button type="button" disabled={occupe} onClick={() => onAffecter(p, s.fi_id)} className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">Affecter</button>
              </div>
            );
          })}
          <div className="flex gap-2">
            <select value={autre} onChange={(e) => setAutre(e.target.value)} className="min-w-0 flex-1 rounded-md border px-2 py-1.5 text-sm">
              <option value="">Choisir une autre FI…</option>
              {familles.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
            </select>
            <button type="button" disabled={!autre || occupe} onClick={() => onAffecter(p, autre)} className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-50">Affecter</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function FIAffectationsPage() {
  const [params, setParams] = useSearchParams();
  const { cities } = useCities();
  const ville = params.get('ville') || '';
  const [donnees, setDonnees] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [localisation, setLocalisation] = useState(null); // {traites, restants}
  const [onglet, setOnglet] = useState('a_affecter');
  const [occupe, setOccupe] = useState(false);

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      setDonnees(await api(`/fi-module/propositions${ville ? `?ville=${encodeURIComponent(ville)}` : ''}`));
    } catch (e) {
      toast.error(e.message);
    } finally {
      setChargement(false);
    }
  }, [ville]);
  useEffect(() => { charger(); }, [charger]);

  const localiser = async () => {
    let total = 0;
    setLocalisation({ traites: 0, restants: donnees?.a_localiser || 0 });
    try {
      for (let tour = 0; tour < 100; tour += 1) {
        const r = await api('/fi-module/propositions/localiser', { method: 'POST', body: JSON.stringify({ ville, max: 12 }) });
        total += r.traites;
        setLocalisation({ traites: total, restants: r.restants });
        if (!r.restants || !r.traites) break;
      }
      toast.success(`${total} adresse(s) traitée(s)`);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setLocalisation(null);
      charger();
    }
  };

  const affecter = async (p, fiId) => {
    setOccupe(true);
    try {
      await api('/fi-module/propositions/affecter', { method: 'POST', body: JSON.stringify({ visitor_id: p.id, fi_id: fiId }) });
      toast.success(`${p.prenom} ${p.nom} affecté(e). Pensez à prévenir le pilote.`);
      await charger();
    } catch (e) { toast.error(e.message); } finally { setOccupe(false); }
  };

  const retirer = async (p) => {
    setOccupe(true);
    try {
      await api('/fi-module/propositions/retirer', { method: 'POST', body: JSON.stringify({ visitor_id: p.id }) });
      await charger();
    } catch (e) { toast.error(e.message); } finally { setOccupe(false); }
  };

  const personnes = donnees?.personnes || [];
  const familles = donnees?.familles || [];
  const liste = useMemo(() => personnes.filter((p) => (onglet === 'a_affecter' ? !p.affectation : onglet === 'affectes' ? p.affectation : true)), [personnes, onglet]);
  const nbAffectes = personnes.filter((p) => p.affectation).length;

  const marqueurs = useMemo(() => [
    ...familles.filter((f) => f.lat != null).map((f) => ({
      id: `fi-${f.id}`, lat: f.lat, lng: f.lng, color: VIOLET, size: 22, label: 'FI',
      popup: (
        <div className="text-sm">
          <p className="font-semibold">{f.nom}</p>
          {f.adresse && <p>{f.adresse}</p>}
          {f.horaires && <p className="text-gray-500">{f.horaires}</p>}
          {f.pilotes.map((pl, i) => <p key={i}>Pilote : {pl.prenom} {pl.nom}{pl.telephone ? ` · ${pl.telephone}` : ''}</p>)}
        </div>
      ),
    })),
    ...personnes.filter((p) => p.lat != null).map((p) => ({
      id: `p-${p.id}`, lat: p.lat, lng: p.lng, color: p.affectation ? VERT : ORANGE, size: 14,
      popup: (
        <div className="text-sm">
          <p className="font-semibold">{p.prenom} {p.nom}</p>
          <p>{p.adresse}</p>
          <p className="text-gray-500">{p.affectation ? `Affecté(e) : ${p.affectation.fi_nom}` : p.suggestions[0] ? `FI proche : ${p.suggestions[0].nom} (${p.suggestions[0].distance_km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km)` : ''}</p>
        </div>
      ),
    })),
  ], [familles, personnes]);

  const liens = useMemo(() => personnes.filter((p) => p.lat != null && !p.affectation && p.suggestions[0]).map((p) => {
    const f = familles.find((x) => x.id === p.suggestions[0].fi_id);
    return f && f.lat != null ? [[p.lat, p.lng], [f.lat, f.lng]] : null;
  }).filter(Boolean), [familles, personnes]);

  const fiSansPosition = familles.filter((f) => f.lat == null).length;

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Orienter les nouveaux vers une FI</h1>
            <p className="text-sm text-gray-600">Les personnes qui ont donné leur adresse, avec les Familles d'Impact les plus proches de chez elles.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={ville} onChange={(e) => setParams(e.target.value ? { ville: e.target.value } : {})} className="rounded-md border bg-white px-3 py-2 text-sm">
              <option value="">Toutes les villes</option>
              {cities.map((c) => <option key={c.id || c.name} value={c.name}>{c.name}</option>)}
            </select>
            <button type="button" onClick={charger} disabled={chargement} className="inline-flex items-center gap-1 rounded-md border bg-white px-3 py-2 text-sm"><RefreshCw className={`h-4 w-4 ${chargement ? 'animate-spin' : ''}`} />Actualiser</button>
          </div>
        </div>

        {(donnees?.a_localiser > 0 || localisation) && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm text-amber-900">
              {localisation
                ? `Localisation en cours… ${localisation.traites} faite(s), ${localisation.restants} restante(s). Gardez la page ouverte.`
                : `${donnees.a_localiser} adresse(s) pas encore placée(s) sur la carte.`}
            </p>
            <button type="button" onClick={localiser} disabled={!!localisation} className="inline-flex items-center gap-2 rounded-md bg-amber-600 px-3 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-60">
              {localisation ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}Localiser les adresses
            </button>
          </div>
        )}

        <div className="mb-4 grid grid-cols-3 gap-3">
          <div className="rounded-lg border bg-white p-3"><p className="text-xs text-gray-500">Avec adresse</p><p className="text-2xl font-semibold">{personnes.length}</p></div>
          <div className="rounded-lg border bg-white p-3"><p className="text-xs text-gray-500">À affecter</p><p className="text-2xl font-semibold text-orange-600">{personnes.length - nbAffectes}</p></div>
          <div className="rounded-lg border bg-white p-3"><p className="text-xs text-gray-500">Affectés</p><p className="text-2xl font-semibold text-green-700">{nbAffectes}</p></div>
        </div>

        <div className="mb-2 flex flex-wrap gap-4 text-xs text-gray-600">
          <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full" style={{ background: VIOLET }} />Famille d'Impact</span>
          <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full" style={{ background: ORANGE }} />À affecter</span>
          <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full" style={{ background: VERT }} />Affecté(e)</span>
          {fiSansPosition > 0 && <span className="text-amber-700">{fiSansPosition} FI sans position (adresse à compléter ou à localiser)</span>}
        </div>
        <CarteFI marqueurs={marqueurs} liens={liens} hauteur={420} />

        <div className="mt-6 mb-3 flex gap-1 rounded-lg bg-gray-100 p-1 text-sm">
          {[['a_affecter', `À affecter (${personnes.length - nbAffectes})`], ['affectes', `Affectés (${nbAffectes})`], ['tous', `Tous (${personnes.length})`]].map(([k, l]) => (
            <button key={k} type="button" onClick={() => setOnglet(k)} className={`flex-1 rounded-md px-3 py-1.5 ${onglet === k ? 'bg-white font-medium shadow-sm' : 'text-gray-600'}`}>{l}</button>
          ))}
        </div>

        {chargement && !donnees ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
        ) : liste.length === 0 ? (
          <div className="rounded-lg border bg-white p-8 text-center text-gray-500"><Users className="mx-auto mb-2 h-8 w-8 text-gray-300" />Personne dans cette liste.</div>
        ) : (
          <div className="grid items-start gap-3 md:grid-cols-2">
            {liste.map((p) => <CartePersonne key={p.id} p={p} familles={familles} onAffecter={affecter} onRetirer={retirer} occupe={occupe} />)}
          </div>
        )}
      </div>
    </AppShell>
  );
}
