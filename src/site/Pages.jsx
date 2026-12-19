import React, { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap } from 'react-leaflet';
import { ArrowUpRight, Clock, LocateFixed, MapPin, MessageCircle, Phone, Search, Users } from 'lucide-react';
import { API, BoutonPill, Incline, Reveal, pastille, telLien, waLien } from './commun';

/** Pages intérieures : Familles de disciples, Familles d'Impact, STARS, Formations. */

export function BandeauPage({ sur, titre, accroche, image, noirBlanc }) {
  return (
    <section className="relative isolate flex min-h-[72svh] items-end overflow-hidden bg-[#1d0b1f]">
      {image && (
        <div className="sp-slide sp-actif absolute inset-0 -z-10 overflow-hidden">
          <img src={image} alt="" className={`h-full w-full object-cover ${noirBlanc ? 'grayscale' : ''}`} fetchPriority="high" />
        </div>
      )}
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#1d0b1f] via-[#1d0b1f]/55 to-[#1d0b1f]/25" />
      <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-40 sm:px-6">
        {sur && <p className="sp-monte mb-4 text-sm font-semibold uppercase tracking-[.2em] text-white/70">{sur}</p>}
        <h1 className="sp-monte max-w-4xl text-[44px] font-bold leading-[1.02] tracking-tight text-white sm:text-7xl" style={{ animationDelay: '.1s' }}>{titre}</h1>
        {accroche && <p className="sp-monte mt-6 max-w-2xl text-lg leading-relaxed text-white/85 sm:text-2xl" style={{ animationDelay: '.2s' }}>{accroche}</p>}
      </div>
    </section>
  );
}

function Appel({ p }) {
  if (!p.cta_titre) return null;
  return (
    <section className="px-4 py-24 sm:px-6">
      <Reveal de="zoom" className="mx-auto max-w-7xl">
        <div className="relative overflow-hidden rounded-[32px] bg-[#56195b] px-6 py-14 text-center text-white sm:px-14 sm:py-20">
          <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 -right-16 h-96 w-96 rounded-full bg-black/20 blur-3xl" />
          <div className="relative mx-auto max-w-3xl">
            <h2 className="text-3xl font-bold leading-tight sm:text-5xl">{p.cta_titre}</h2>
            {p.cta_texte && <p className="mx-auto mt-5 max-w-2xl text-lg text-white/85">{p.cta_texte}</p>}
            {p.telephone && (
              <>
                <a href={telLien(p.telephone)} className="mt-10 block text-4xl font-bold tracking-wide transition-opacity hover:opacity-80 sm:text-6xl">{p.telephone}</a>
                <div className="mt-8 flex flex-wrap justify-center gap-3">
                  <BoutonPill href={telLien(p.telephone)} variante="blanc"><Phone className="h-4 w-4" />Appeler</BoutonPill>
                  <BoutonPill href={waLien(p.telephone)} target="_blank" rel="noopener noreferrer" variante="contour"><MessageCircle className="h-4 w-4" />WhatsApp</BoutonPill>
                </div>
              </>
            )}
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function Presentation({ p }) {
  return (
    <section className={`mx-auto grid max-w-7xl gap-12 px-4 py-24 sm:px-6 lg:gap-20 ${p.chiffre ? 'lg:grid-cols-[1.3fr_1fr]' : ''}`}>
      <Reveal><p className={`whitespace-pre-line text-2xl font-medium leading-snug text-[#1d0b1f] sm:text-3xl ${p.chiffre ? '' : 'max-w-4xl'}`}>{p.texte}</p></Reveal>
      {p.chiffre && (
        <Reveal de="droite" className="self-start rounded-[28px] bg-[#fbf8fb] p-10 ring-1 ring-[#56195b]/10">
          <p className="text-[96px] font-bold leading-none text-[#56195b] sm:text-[128px]">{p.chiffre}</p>
          <p className="mt-3 text-lg font-medium text-[#32373c]">{p.chiffre_libelle}</p>
        </Reveal>
      )}
    </section>
  );
}

function Points({ points, sombre }) {
  if (!points?.length) return null;
  return (
    <section className={sombre ? 'bg-[#1d0b1f] py-24 text-white' : 'bg-[#fbf8fb] py-24'}>
      <div className={`mx-auto grid max-w-7xl gap-5 px-4 sm:px-6 ${points.length % 3 === 0 ? 'md:grid-cols-3' : 'md:grid-cols-2 lg:grid-cols-4'}`}>
        {points.map((x, k) => (
          <Reveal key={x.titre || k} delai={k * 100} className="h-full">
            <Incline className={`h-full rounded-[24px] p-8 ${sombre ? 'border border-white/10 bg-white/[.05]' : 'bg-white shadow-sm ring-1 ring-black/5'}`}>
              <span className={`text-sm tabular-nums ${sombre ? 'text-white/40' : 'text-[#56195b]/50'}`}>{String(k + 1).padStart(2, '0')}</span>
              <h3 className={`mt-8 text-2xl font-bold ${sombre ? '' : 'text-[#1d0b1f]'}`}>{x.titre}</h3>
              <p className={`mt-3 leading-relaxed ${sombre ? 'text-white/70' : 'text-slate-600'}`}>{x.texte}</p>
            </Incline>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/** Familles de disciples, STARS : présentation, points, appel à l'action. */
export function PageThematique({ p, sombre }) {
  if (!p) return null;
  return (
    <>
      <BandeauPage sur={p.sur} titre={p.titre} accroche={p.accroche} image={p.image} noirBlanc={p.noir_blanc} />
      <Presentation p={p} />
      <Points points={p.points} sombre={sombre} />
      <Appel p={p} />
    </>
  );
}

// --- Familles d'Impact : carte pour trouver la plus proche ---------------------------------------

const distanceKm = (a, b) => {
  const r = (x) => (x * Math.PI) / 180;
  const dLat = r(b.lat - a.lat); const dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

function Cadrer({ points }) {
  const map = useMap();
  const cle = points.map((p) => p.join(',')).join('|');
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.setView(points[0], 13);
    else map.fitBounds(points, { padding: [40, 40], maxZoom: 14 });
  }, [cle]);  
  return null;
}

function CarteFI({ telephone }) {
  const [fis, setFis] = useState(null);
  const [ville, setVille] = useState('');
  const [moi, setMoi] = useState(null);
  const [adresse, setAdresse] = useState('');
  const [message, setMessage] = useState('');
  const [survol, setSurvol] = useState(null);

  useEffect(() => {
    fetch(`${API}/api/site/fi`).then((r) => (r.ok ? r.json() : { familles: [] })).then((d) => {
      setFis(d.familles || []);
      const villes = [...new Set((d.familles || []).map((f) => f.ville).filter(Boolean))];
      setVille(villes.find((v) => v.toLowerCase() === 'dijon') || '');
    }).catch(() => setFis([]));
  }, []);

  const villes = useMemo(() => [...new Set((fis || []).map((f) => f.ville).filter(Boolean))].sort(), [fis]);
  const liste = useMemo(() => {
    const l = (fis || []).filter((f) => !ville || f.ville === ville).map((f) => ({ ...f, km: moi ? distanceKm(moi, f) : null }));
    if (moi) l.sort((a, b) => a.km - b.km);
    return l;
  }, [fis, ville, moi]);
  const points = (moi ? [[moi.lat, moi.lng], ...liste.slice(0, 3).map((f) => [f.lat, f.lng])] : liste.map((f) => [f.lat, f.lng]));

  const chercher = async (e) => {
    e.preventDefault();
    if (!adresse.trim()) return;
    setMessage('Recherche…');
    try {
      const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(adresse)}&limit=1&lang=fr`);
      const c = (await r.json())?.features?.[0]?.geometry?.coordinates;
      if (!c) { setMessage('Adresse introuvable. Essayez avec le code postal et la ville.'); return; }
      setMoi({ lat: c[1], lng: c[0] }); setVille(''); setMessage('');
    } catch { setMessage('Recherche impossible pour le moment.'); }
  };
  const geoloc = () => {
    if (!navigator.geolocation) { setMessage('La localisation n\'est pas disponible sur cet appareil.'); return; }
    setMessage('Localisation…');
    navigator.geolocation.getCurrentPosition(
      (p) => { setMoi({ lat: p.coords.latitude, lng: p.coords.longitude }); setVille(''); setMessage(''); },
      () => setMessage('Localisation refusée. Saisissez votre adresse.'),
      { timeout: 10000 },
    );
  };

  return (
    <section id="carte" className="scroll-mt-24 mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <Reveal className="mb-10 max-w-3xl">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[.18em] text-[#56195b]/70">Trouver ma FI</p>
        <h2 className="text-3xl font-bold leading-[1.1] text-[#1d0b1f] sm:text-5xl">La Famille d'Impact la plus proche de chez vous</h2>
      </Reveal>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div>
          <form onSubmit={chercher} className="flex gap-2">
            <label className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={adresse} onChange={(e) => setAdresse(e.target.value)} placeholder="Votre adresse ou votre ville" aria-label="Votre adresse"
                className="h-12 w-full rounded-full border border-slate-200 pl-11 pr-4 text-[15px] outline-none focus:border-[#56195b] focus:ring-4 focus:ring-[#56195b]/15" />
            </label>
            <BoutonPill className="min-h-[48px] px-5" onClick={chercher}>Chercher</BoutonPill>
          </form>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" onClick={geoloc} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#56195b]/5 px-4 text-sm font-medium text-[#56195b] hover:bg-[#56195b]/10"><LocateFixed className="h-4 w-4" />Me localiser</button>
            {villes.length > 1 && (
              <select value={ville} onChange={(e) => { setVille(e.target.value); setMoi(null); }} aria-label="Ville"
                className="h-10 rounded-full border border-slate-200 bg-white px-4 text-sm outline-none focus:border-[#56195b]">
                <option value="">Toutes les villes</option>
                {villes.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            )}
          </div>
          {message && <p className="mt-3 text-sm text-slate-600" role="status">{message}</p>}
          <div className="mt-6 max-h-[460px] space-y-3 overflow-y-auto pr-1">
            {fis === null && <div className="h-40 animate-pulse rounded-[20px] bg-[#fbf8fb]" />}
            {fis && !liste.length && <p className="rounded-[20px] bg-[#fbf8fb] p-6 text-slate-600">Aucune Famille d'Impact n'est encore indiquée sur la carte. Appelez-nous, nous vous orientons.</p>}
            {liste.map((f, k) => (
              <div key={f.id || k} onMouseEnter={() => setSurvol(f.id)} onMouseLeave={() => setSurvol(null)}
                className={`rounded-[20px] p-4 ring-1 transition-shadow ${survol === f.id ? 'bg-white shadow-lg ring-[#56195b]/30' : 'bg-[#fbf8fb] ring-black/5'}`}>
                <div className="flex items-start justify-between gap-3">
                  <p className="font-bold text-[#1d0b1f]">{f.nom}</p>
                  {f.km != null && <span className="shrink-0 rounded-full bg-[#56195b] px-2.5 py-0.5 text-xs font-semibold text-white">{f.km < 1 ? '< 1' : Math.round(f.km)} km</span>}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
                  {f.ville && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{f.ville}</span>}
                  {f.horaires && <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{f.horaires}</span>}
                  {f.tranche_age && <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{f.tranche_age}</span>}
                </div>
              </div>
            ))}
          </div>
          {telephone && <p className="mt-4 text-sm text-slate-600">L'adresse exacte vous est donnée par téléphone : <a href={telLien(telephone)} className="font-semibold text-[#56195b]">{telephone}</a></p>}
        </div>
        <div className="h-[60vh] min-h-[380px] overflow-hidden rounded-[28px] shadow-sm ring-1 ring-black/5 lg:sticky lg:top-28">
          <MapContainer center={[47.32, 5.04]} zoom={12} scrollWheelZoom={false} className="h-full w-full">
            <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <Cadrer points={points} />
            {moi && <Marker position={[moi.lat, moi.lng]} icon={pastille(true, 'Vous')} />}
            {liste.map((f, k) => <Marker key={f.id || k} position={[f.lat, f.lng]} icon={pastille(survol === f.id, 'FI')} title={f.nom} zIndexOffset={survol === f.id ? 1000 : 0} />)}
          </MapContainer>
        </div>
      </div>
    </section>
  );
}

export function PageFamillesImpact({ p }) {
  if (!p) return null;
  return (
    <>
      <BandeauPage sur={p.sur} titre={p.titre} accroche={p.accroche} image={p.image} noirBlanc={p.noir_blanc} />
      <Presentation p={p} />
      <Points points={p.points} />
      <CarteFI telephone={p.telephone} />
      <Appel p={p} />
    </>
  );
}

// --- Formations -----------------------------------------------------------------------------------

export function PageFormations({ f, image }) {
  if (!f) return null;
  return (
    <>
      <BandeauPage sur="Grandir" titre={f.titre} accroche={f.texte} image={image} />
      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
        <div className="grid gap-6 md:grid-cols-2">
          {(f.liste || []).map((x, k) => {
            const dispo = x.statut !== 'bientot' && x.lien;
            const contenu = (
              <Incline className={`group flex h-full flex-col rounded-[28px] p-8 sm:p-10 ${k % 2 === 0 ? 'bg-[#56195b] text-white' : 'bg-[#fbf8fb] text-[#1d0b1f] ring-1 ring-[#56195b]/10'}`}>
                <div className="flex items-start justify-between gap-4">
                  {x.logo ? (
                    <img src={x.logo} alt={x.sigle} className="h-20 w-20 rounded-2xl bg-white object-contain p-2" />
                  ) : (
                    <span className={`flex h-20 w-20 items-center justify-center rounded-2xl text-xl font-bold tracking-wider ${k % 2 === 0 ? 'bg-white text-[#56195b]' : 'bg-[#56195b] text-white'}`}>{x.sigle}</span>
                  )}
                  {x.statut === 'bientot'
                    ? <span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${k % 2 === 0 ? 'bg-white/15' : 'bg-[#56195b]/10 text-[#56195b]'}`}>À venir</span>
                    : dispo && <ArrowUpRight className="h-7 w-7 transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1" />}
                </div>
                <h3 className="mt-10 text-2xl font-bold leading-tight sm:text-3xl">{x.nom}</h3>
                {x.description && <p className={`mt-4 text-lg leading-relaxed ${k % 2 === 0 ? 'text-white/80' : 'text-slate-600'}`}>{x.description}</p>}
                {x.statut !== 'bientot' && !x.lien && <p className={`mt-6 text-sm ${k % 2 === 0 ? 'text-white/60' : 'text-slate-500'}`}>Inscriptions bientôt en ligne.</p>}
              </Incline>
            );
            return (
              <Reveal key={x.id || k} delai={k * 120} className="h-full">
                {dispo ? <a href={x.lien} target="_blank" rel="noopener noreferrer" className="block h-full rounded-[28px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#56195b]/30">{contenu}</a> : contenu}
              </Reveal>
            );
          })}
        </div>
      </section>
    </>
  );
}
