import React, { useEffect, useMemo, useState } from 'react';
import {
  Download, Mail, MapPin, Phone, RefreshCw, Search, Users, X,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { Button } from '../components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '../components/ui/sheet';
import { getUser } from '../utils/api';
import { useSelectedCity } from '../contexts/SelectedCityContext';

const API = import.meta.env.VITE_BACKEND_URL || '';
const SOURCES = [
  { id: 'Accueil', classe: 'bg-blue-50 text-blue-700 ring-blue-200' },
  { id: 'Discipolat', classe: 'bg-violet-50 text-violet-700 ring-violet-200' },
  { id: "Famille d'Impact", classe: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  { id: 'STAR', classe: 'bg-amber-50 text-amber-800 ring-amber-200' },
  { id: 'Matrice de compétence', classe: 'bg-teal-50 text-teal-700 ring-teal-200' },
];
const classeSource = (s) => SOURCES.find((x) => x.id === s)?.classe || 'bg-slate-50 text-slate-600 ring-slate-200';
const sansAccent = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const date = (d) => { if (!d) return ''; const x = new Date(d); return Number.isNaN(x.getTime()) ? d : x.toLocaleDateString('fr-FR'); };
const PAGE = 60;

const CHAMPS_DETAIL = [
  ['Téléphone', 'telephone'], ['E-mail', 'email'], ['Adresse', 'adresse'], ['Ville', 'ville'],
  ['Première venue', (f) => date(f.arrivee)], ['Promotion (mois)', 'promo'], ['Canal d\'arrivée', 'canal'], ['Tranche d\'âge', 'tranche_age'],
  ['Statut à l\'accueil', 'statut_accueil'], ['Niveau de discipolat', 'niveau_discipolat'], ['Disciple', (f) => (f.est_disciple ? 'Oui' : '')],
  ['Groupes', (f) => (f.groupes || []).join(', ')], ['Profession / études', 'profession'], ['Domaine', 'domaine'], ['Situation', 'situation'],
  ['Départements STAR', (f) => (f.departements || []).join(', ')], ['Anniversaire', 'anniversaire'], ['Commentaires', 'commentaires'],
];
const valeur = (f, c) => (typeof c === 'function' ? c(f) : f[c]);

function Pastilles({ sources }) {
  return (
    <div className="flex flex-wrap gap-1">
      {sources.map((s) => <span key={s} className={`rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${classeSource(s)}`}>{s}</span>)}
    </div>
  );
}

function Initiales({ f, grand }) {
  const taille = grand ? 'h-16 w-16 text-lg' : 'h-9 w-9 text-xs';
  if (f.photo_url) return <img src={f.photo_url} alt="" loading="lazy" className={`${taille} shrink-0 rounded-full object-cover`} />;
  return <span className={`${taille} flex shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary`}>{`${(f.prenom || '')[0] || ''}${(f.nom || '')[0] || ''}`.toUpperCase()}</span>;
}

function exporterCsv(fiches, ville) {
  const cols = [['Prénom', 'prenom'], ['Nom', 'nom'], ['Sources', (f) => f.sources.join(' / ')], ...CHAMPS_DETAIL];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lignes = [cols.map((c) => esc(c[0])).join(';'), ...fiches.map((f) => cols.map((c) => esc(valeur(f, c[1]))).join(';'))];
  const blob = new Blob([`﻿${lignes.join('\n')}`], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `fideles-${(ville || 'toutes-villes').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click(); URL.revokeObjectURL(a.href);
}

/** Base de données des fidèles : toutes les personnes connues des modules, avec recherche et filtres. */
export default function FidelesPage() {
  const user = getUser();
  const isGlobal = ['super_admin', 'pasteur'].includes(user?.role);
  const { selectedCity } = useSelectedCity();
  const ville = isGlobal ? (selectedCity || 'all') : (user?.city || 'all');
  const [data, setData] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(false);
  const [recharge, setRecharge] = useState(0);
  const [q, setQ] = useState('');
  const [source, setSource] = useState('');
  const [contact, setContact] = useState('');
  const [nombre, setNombre] = useState(PAGE);
  const [choisi, setChoisi] = useState(null);

  useEffect(() => {
    setChargement(true); setErreur(false);
    fetch(`${API}/api/fideles?ville=${encodeURIComponent(ville)}`, { headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` } })
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then(setData).catch(() => setErreur(true)).finally(() => setChargement(false));
  }, [ville, recharge]);
  useEffect(() => { setNombre(PAGE); }, [q, source, contact, ville]);

  const fiches = data?.fiches || [];
  const index = useMemo(() => fiches.map((f) => sansAccent([f.prenom, f.nom, f.telephone, f.email, f.adresse, f.ville, f.profession,
    f.domaine, ...(f.groupes || []), ...(f.departements || [])].join(' '))), [fiches]);
  const filtres = useMemo(() => {
    const t = sansAccent(q.trim());
    const chiffres = q.replace(/\D/g, '');
    return fiches.filter((f, i) => (!source || f.sources.includes(source))
      && (contact !== 'tel' || f.telephone) && (contact !== 'email' || f.email)
      && (!t || index[i].includes(t) || (chiffres.length >= 4 && (f.telephone || '').replace(/\D/g, '').includes(chiffres))));
  }, [fiches, index, q, source, contact]);
  const stats = useMemo(() => ({
    total: fiches.length, tel: fiches.filter((f) => f.telephone).length, email: fiches.filter((f) => f.email).length,
    disciples: fiches.filter((f) => f.est_disciple || /disciple/i.test(f.niveau_discipolat || '')).length,
  }), [fiches]);

  const select = 'h-10 rounded-md border bg-card px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30';

  return (
    <AppShell>
      <div className="space-y-5 animate-fade-in">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Base des fidèles</h1>
            <p className="text-sm text-muted-foreground">
              {data?.ville ? `Église de ${data.ville}` : 'Toutes les églises'} · nouveaux arrivants, discipolat, Familles d'Impact, STARS et Matrice de compétence
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => exporterCsv(filtres, data?.ville)} disabled={!filtres.length}><Download className="mr-2 h-4 w-4" />Exporter ({filtres.length})</Button>
            <Button variant="outline" size="icon" aria-label="Actualiser" onClick={() => setRecharge((x) => x + 1)}><RefreshCw className={`h-4 w-4 ${chargement ? 'animate-spin' : ''}`} /></Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[['Fidèles', stats.total, Users], ['Avec téléphone', stats.tel, Phone], ['Avec e-mail', stats.email, Mail], ['Disciples', stats.disciples, Users]].map(([l, n, Icone]) => (
            <div key={l} className="rounded-xl border bg-card p-4">
              <div className="flex items-center justify-between text-sm text-muted-foreground"><span>{l}</span><Icone className="h-4 w-4" /></div>
              <p className="mt-1 text-2xl font-bold tabular-nums">{data ? n.toLocaleString('fr-FR') : '–'}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2 lg:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">Rechercher un fidèle</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher : nom, prénom, téléphone, e-mail, groupe, métier…" data-testid="fideles-recherche"
              className="h-10 w-full rounded-md border bg-card pl-9 pr-9 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
            {q && <button type="button" onClick={() => setQ('')} aria-label="Effacer" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>}
          </label>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <select value={source} onChange={(e) => setSource(e.target.value)} className={select} aria-label="Module">
              <option value="">Tous les modules</option>
              {SOURCES.map((s) => <option key={s.id} value={s.id}>{s.id}</option>)}
            </select>
            <select value={contact} onChange={(e) => setContact(e.target.value)} className={select} aria-label="Coordonnées">
              <option value="">Toutes les fiches</option>
              <option value="tel">Avec téléphone</option>
              <option value="email">Avec e-mail</option>
            </select>
          </div>
        </div>

        {erreur && !data && (
          <div className="rounded-xl border bg-card p-10 text-center">
            <p className="text-muted-foreground">La base n'a pas pu être chargée.</p>
            <Button className="mt-4" onClick={() => setRecharge((x) => x + 1)}>Réessayer</Button>
          </div>
        )}
        {!data && !erreur && <div className="h-96 animate-pulse rounded-xl bg-muted" />}

        {data && (
          <div className={`overflow-hidden rounded-xl border bg-card ${chargement ? 'opacity-60' : ''}`}>
            <p className="border-b px-4 py-2.5 text-sm text-muted-foreground" data-testid="fideles-compte">
              {filtres.length.toLocaleString('fr-FR')} fiche{filtres.length > 1 ? 's' : ''}{filtres.length !== fiches.length ? ` sur ${fiches.length.toLocaleString('fr-FR')}` : ''}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr><th className="px-4 py-2.5">Fidèle</th><th className="px-4 py-2.5">Coordonnées</th><th className="px-4 py-2.5">Parcours</th><th className="px-4 py-2.5">Modules</th></tr>
                </thead>
                <tbody>
                  {filtres.slice(0, nombre).map((f) => (
                    <tr key={f.id} onClick={() => setChoisi(f)} className="cursor-pointer border-t transition hover:bg-muted/40" data-testid="fidele-ligne">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-3">
                          <Initiales f={f} />
                          <div className="min-w-0"><p className="truncate font-medium">{f.prenom} {f.nom}</p><p className="flex items-center gap-1 text-xs text-muted-foreground">{f.ville && <><MapPin className="h-3 w-3" />{f.ville}</>}</p></div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        {f.telephone ? <p className="font-medium">{f.telephone}</p> : <p className="text-muted-foreground">—</p>}
                        {f.email && <p className="max-w-[220px] truncate text-muted-foreground">{f.email}</p>}
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        <p>{f.niveau_discipolat || f.statut_accueil || (f.profession ? f.profession : '—')}</p>
                        <p className="max-w-[260px] truncate text-muted-foreground">{[f.arrivee && `Venu(e) le ${date(f.arrivee)}`, ...(f.groupes || [])].filter(Boolean).join(' · ')}</p>
                      </td>
                      <td className="px-4 py-2.5"><Pastilles sources={f.sources} /></td>
                    </tr>
                  ))}
                  {!filtres.length && <tr><td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">Aucun fidèle ne correspond à cette recherche.</td></tr>}
                </tbody>
              </table>
            </div>
            {filtres.length > nombre && (
              <div className="border-t p-3 text-center">
                <Button variant="ghost" onClick={() => setNombre((n) => n + PAGE * 2)}>Afficher plus ({(filtres.length - nombre).toLocaleString('fr-FR')} restantes)</Button>
              </div>
            )}
          </div>
        )}
      </div>

      <Sheet open={!!choisi} onOpenChange={(o) => !o && setChoisi(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {choisi && (
            <div className="space-y-5" data-testid="fidele-detail">
              <div className="flex items-center gap-4 pt-2">
                <Initiales f={choisi} grand />
                <div>
                  <SheetTitle className="text-xl">{choisi.prenom} {choisi.nom}</SheetTitle>
                  <div className="mt-1.5"><Pastilles sources={choisi.sources} /></div>
                </div>
              </div>
              {(choisi.telephone || choisi.email) && (
                <div className="flex flex-wrap gap-2">
                  {choisi.telephone && <Button asChild size="sm" variant="outline"><a href={`tel:${choisi.telephone.replace(/\s/g, '')}`}><Phone className="mr-1.5 h-4 w-4" />Appeler</a></Button>}
                  {choisi.email && <Button asChild size="sm" variant="outline"><a href={`mailto:${choisi.email}`}><Mail className="mr-1.5 h-4 w-4" />Écrire</a></Button>}
                </div>
              )}
              <dl className="divide-y rounded-lg border">
                {CHAMPS_DETAIL.map(([l, c]) => {
                  const v = valeur(choisi, c);
                  return v ? (
                    <div key={l} className="grid grid-cols-[130px_1fr] gap-3 px-3 py-2.5 text-sm">
                      <dt className="text-muted-foreground">{l}</dt><dd className="whitespace-pre-line break-words">{v}</dd>
                    </div>
                  ) : null;
                })}
              </dl>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </AppShell>
  );
}
