import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MapContainer, Marker, TileLayer, useMap } from 'react-leaflet';
import { Clock, List, Map as MapIcon, MapPin, Navigation, Phone, X } from 'lucide-react';
import { BoutonPill, itineraire, pastille, telLien } from './commun';

/** Page « Nos extensions » : liste des églises et carte, à la manière d'Airbnb. */

export function CarteExtension({ e, actif, onSurvol, onOuvrir, lien }) {
  const contenu = (
    <>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-[#2a0c2d]">
        {e.affiche && <img src={e.affiche} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 sp-zoom-img" />}
        <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#56195b] shadow">{e.ville}</span>
      </div>
      <div className="px-1 pt-3">
        <h3 className="text-[17px] font-bold leading-snug text-[#1d0b1f]">{e.nom}</h3>
        {e.adresse && <p className="mt-1 text-sm text-slate-600">{e.adresse}</p>}
        {e.horaires && <p className="mt-1 text-sm text-slate-600">{e.horaires}</p>}
        {e.telephone && <p className="mt-1.5 text-[15px] font-semibold text-[#56195b]">{e.telephone}</p>}
      </div>
    </>
  );
  if (lien) return <Link to={`/site/extensions?e=${e.id}`} className="group block">{contenu}</Link>;
  return (
    <button type="button" onClick={() => onOuvrir(e)} onMouseEnter={() => onSurvol(e.id)} onMouseLeave={() => onSurvol(null)} onFocus={() => onSurvol(e.id)}
      className={`group block w-full rounded-[24px] p-2 text-left transition-shadow ${actif ? 'bg-white shadow-lg ring-2 ring-[#56195b]/30' : 'hover:bg-white'}`}>
      {contenu}
    </button>
  );
}

function Recadrer({ points }) {
  const map = useMap();
  const cle = points.map((p) => p.join(',')).join('|');
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.setView(points[0], 12);
    else map.fitBounds(points, { padding: [40, 40] });
  }, [cle]);
  return null;
}

function DetailExpansion({ e, onClose }) {
  useEffect(() => {
    const k = (ev) => ev.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="sp-fondu fixed inset-0 z-[3000] flex items-end justify-center bg-black/60 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={e.nom} onClick={onClose}>
      <div className="sp-zoom max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-[24px] bg-white sm:rounded-[24px]" onClick={(ev) => ev.stopPropagation()}>
        <div className="grid md:grid-cols-2">
          <div className="relative bg-[#2a0c2d]">
            {e.affiche && <img src={e.affiche} alt={`Affiche ${e.nom}`} className="h-full max-h-[70vh] w-full object-contain md:max-h-none md:object-cover" />}
            <button type="button" onClick={onClose} aria-label="Fermer" className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-[#1d0b1f] shadow hover:bg-white"><X className="h-5 w-5" /></button>
          </div>
          <div className="space-y-4 p-6 sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[.14em] text-[#56195b]/70">{e.ville}</p>
            <h2 className="text-2xl font-bold leading-tight text-[#1d0b1f] sm:text-3xl">{e.nom}</h2>
            {e.description && <p className="whitespace-pre-line leading-relaxed text-[#32373c]">{e.description}</p>}
            <div className="space-y-2.5 text-[15px] text-[#32373c]">
              {e.adresse && <p className="flex gap-2.5"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#56195b]" />{e.adresse}</p>}
              {e.horaires && <p className="flex gap-2.5"><Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#56195b]" />{e.horaires}</p>}
              {e.responsable && <p className="flex gap-2.5"><span className="w-5 text-center text-[#56195b]">•</span>Responsable : {e.responsable}</p>}
            </div>
            {e.telephone && (
              <a href={telLien(e.telephone)} className="block rounded-[20px] bg-[#f7f2f7] p-5 text-center hover:bg-[#efe4ef]">
                <span className="block text-sm text-slate-600">Contact</span>
                <span className="mt-1 block text-2xl font-bold tracking-wide text-[#56195b] sm:text-3xl">{e.telephone}</span>
              </a>
            )}
            <div className="flex flex-wrap gap-3 pt-1">
              {e.telephone && <BoutonPill href={telLien(e.telephone)}><Phone className="h-4 w-4" />Appeler</BoutonPill>}
              <BoutonPill href={itineraire(e)} target="_blank" rel="noopener noreferrer" variante="contourPrune"><Navigation className="h-4 w-4" />Itinéraire</BoutonPill>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Extensions({ site }) {
  const { search } = useLocation();
  const liste = site.expansions || [];
  const [survol, setSurvol] = useState(null);
  const [detail, setDetail] = useState(null);
  const [vueMobile, setVueMobile] = useState('liste');
  const [q, setQ] = useState('');
  const dejaOuvert = useRef(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (dejaOuvert.current) return;
    const id = new URLSearchParams(search).get('e');
    const e = id && liste.find((x) => x.id === id);
    if (e) { setDetail(e); dejaOuvert.current = true; }
  }, [search, liste]);

  const filtres = useMemo(() => {
    const t = q.trim().toLowerCase();
    return liste.filter((e) => !t || `${e.nom} ${e.ville} ${e.adresse}`.toLowerCase().includes(t));
  }, [liste, q]);
  const points = filtres.filter((e) => e.lat && e.lng).map((e) => [Number(e.lat), Number(e.lng)]);

  return (
    <>
      <section className="border-b border-black/5 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <p className="mb-2 text-sm font-semibold uppercase tracking-[.14em] text-[#56195b]/70">Une famille, plusieurs adresses</p>
          <h1 className="text-3xl font-bold text-[#1d0b1f] sm:text-4xl">{site.expansions_titre}</h1>
          {site.expansions_texte && <p className="mt-3 max-w-2xl text-lg text-[#32373c]">{site.expansions_texte}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une ville…" aria-label="Rechercher une ville"
              className="h-12 w-full max-w-sm rounded-full border border-slate-200 px-5 text-[15px] outline-none focus:border-[#56195b] focus:ring-4 focus:ring-[#56195b]/15" />
            <div className="flex rounded-full bg-[#f7f2f7] p-1 lg:hidden" role="group" aria-label="Affichage">
              {[['liste', List, 'Liste'], ['carte', MapIcon, 'Carte']].map(([v, I, l]) => (
                <button key={v} type="button" onClick={() => setVueMobile(v)} aria-pressed={vueMobile === v}
                  className={`flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium ${vueMobile === v ? 'bg-white text-[#56195b] shadow' : 'text-slate-600'}`}><I className="h-4 w-4" />{l}</button>
              ))}
            </div>
          </div>
        </div>
      </section>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className={`${vueMobile === 'carte' ? 'hidden lg:block' : ''}`}>
          <p className="mb-4 text-sm text-slate-600">{filtres.length} église{filtres.length > 1 ? 's' : ''}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {filtres.map((e) => <CarteExtension key={e.id} e={e} actif={survol === e.id} onSurvol={setSurvol} onOuvrir={setDetail} />)}
          </div>
          {!filtres.length && <p className="rounded-[20px] bg-[#f7f2f7] p-8 text-center text-slate-600">Aucune église ne correspond à votre recherche.</p>}
        </div>
        <div className={`${vueMobile === 'liste' ? 'hidden lg:block' : ''}`}>
          <div className="sticky top-20 h-[70vh] overflow-hidden rounded-[20px] shadow-sm ring-1 ring-black/5 lg:h-[calc(100vh-7rem)]">
            <MapContainer center={[47.0, 5.0]} zoom={7} scrollWheelZoom className="h-full w-full">
              <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <Recadrer points={points} />
              {filtres.filter((e) => e.lat && e.lng).map((e) => (
                <Marker key={e.id} position={[Number(e.lat), Number(e.lng)]} icon={pastille(survol === e.id)}
                  zIndexOffset={survol === e.id ? 1000 : 0} eventHandlers={{ click: () => setDetail(e) }} title={e.nom} />
              ))}
            </MapContainer>
          </div>
        </div>
      </div>
      {detail && <DetailExpansion e={detail} onClose={() => setDetail(null)} />}
    </>
  );
}

