/**
 * Agrégations du tableau de bord — fonctions pures, sans appel réseau.
 * Elles consomment la réponse de GET /api/dashboard/data (ou, demain, les mêmes
 * données lues dans Supabase) et produisent les séries affichées par les graphiques.
 */
import { LEVELS, MOIS, emptyLevels, normalizeLevel } from '../discipolat';

export const MPI_OBJECTIF_TOUR = 6.25; // h par week-end (vendredi 23h → samedi 5h15)
export const MPI_OBJECTIF_CHAINE = 24; // h par week-end
export const WEEKENDS_PAR_MOIS = 4.33;

const pad = (n) => String(n).padStart(2, '0');
const ym = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const MOIS_COURT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const monthLabel = (key) => {
  const [y, m] = key.split('-');
  return `${MOIS_COURT[Number(m) - 1]} ${y.slice(2)}`;
};
export const dayLabel = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
export const fmt = (n, d = 0) => (Number.isFinite(n) ? n.toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 }) : '—');
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + (Number(f(x)) || 0), 0);
const avg = (arr, f) => (arr.length ? sum(arr, f) / arr.length : 0);

/* ------------------------------------------------------------------ période */
export const PERIODES = [
  { id: '3m', label: '3 derniers mois' },
  { id: '6m', label: '6 derniers mois' },
  { id: '12m', label: '12 derniers mois' },
  { id: 'annee', label: 'Cette année' },
  { id: 'annee-1', label: "L'année dernière" },
  { id: 'tout', label: 'Depuis le début' },
];

/** { from: 'AAAA-MM-JJ'|null, to: 'AAAA-MM-JJ'|null, months: ['AAAA-MM', …] } */
export function periodRange(id, now = new Date(), allDates = []) {
  const y = now.getFullYear();
  let from; let to = new Date(y, now.getMonth() + 1, 0);
  if (id === '3m' || id === '6m' || id === '12m') from = new Date(y, now.getMonth() - (parseInt(id, 10) - 1), 1);
  else if (id === 'annee') { from = new Date(y, 0, 1); to = new Date(y, 11, 31); }
  else if (id === 'annee-1') { from = new Date(y - 1, 0, 1); to = new Date(y - 1, 11, 31); }
  else {
    const min = allDates.filter(Boolean).sort()[0];
    from = min ? new Date(`${min.slice(0, 7)}-01T00:00:00`) : new Date(y, now.getMonth() - 11, 1);
  }
  const months = [];
  for (let d = new Date(from.getFullYear(), from.getMonth(), 1); d <= to; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push(ym(d));
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return { from: iso(from), to: iso(to), months: months.slice(-60) };
}

/** Même durée, juste avant : sert aux comparaisons « vs période précédente ». */
export function previousRange(range) {
  const n = range.months.length;
  const [y, m] = range.months[0].split('-').map(Number);
  const start = new Date(y, m - 1 - n, 1);
  const end = new Date(y, m - 1, 0);
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return { from: iso(start), to: iso(end), months: [] };
}

export const inRange = (date, r) => !!date && date >= r.from && date <= r.to;
const byVille = (ville) => (x) => !ville || x.ville === ville;

/* ---------------------------------------------------------------- accueil */
export function accueilStats(data, range, ville) {
  const all = (data.accueil?.visiteurs || []).filter(byVille(ville));
  const v = all.filter((x) => inRange(x.date, range));
  const prev = previousRange(range);
  const vPrev = all.filter((x) => inRange(x.date, prev));
  const has = (t) => (x) => (x.types || []).some((y) => y.toLowerCase().includes(t));

  const byMonth = range.months.map((m) => {
    const list = v.filter((x) => x.date.startsWith(m));
    return { key: m, label: monthLabel(m), arrivants: list.filter(has('arrivant')).length, convertis: list.filter(has('converti')).length, passage: list.filter(has('passage')).length, total: list.length };
  });
  const count = (key, order) => {
    const map = {};
    v.forEach((x) => { const k = x[key] || 'Non renseigné'; map[k] = (map[k] || 0) + 1; });
    const rows = Object.entries(map).map(([name, value]) => ({ name, value }));
    return order ? rows.sort((a, b) => ((order.indexOf(a.name) + 1) || 99) - ((order.indexOf(b.name) + 1) || 99) || a.name.localeCompare(b.name)) : rows.sort((a, b) => b.value - a.value);
  };

  const cultesAll = (data.accueil?.cultes || []).filter(byVille(ville));
  const cultes = cultesAll.filter((c) => inRange(c.date, range));
  const cultesPrev = cultesAll.filter((c) => inRange(c.date, prev));
  // Un « dimanche » = somme de tous les cultes de la date (Culte 1 + Culte 2 + …), toutes villes du filtre
  const groupByDate = (list) => {
    const map = {};
    list.forEach((c) => {
      const d = map[c.date] || (map[c.date] = { date: c.date, label: dayLabel(c.date), fideles: 0, enfants: 0, stars: 0, adultes: 0, cultes: 0 });
      d.fideles += c.fideles; d.enfants += c.enfants; d.stars += c.stars; d.adultes += c.adultes; d.cultes += 1;
    });
    return Object.values(map).sort((a, b) => a.date.localeCompare(b.date));
  };
  const dimanches = groupByDate(cultes);
  const dimanchesPrev = groupByDate(cultesPrev);
  const record = dimanches.reduce((best, d) => (!best || d.fideles > best.fideles ? d : best), null);
  const parType = Object.values(cultes.reduce((acc, c) => {
    const t = acc[c.type] || (acc[c.type] = { name: c.type, fideles: 0, n: 0, enfants: 0, stars: 0 });
    t.fideles += c.fideles; t.enfants += c.enfants; t.stars += c.stars; t.n += 1; return acc;
  }, {})).map((t) => ({ ...t, moyenne: Math.round(t.fideles / t.n) })).sort((a, b) => b.moyenne - a.moyenne);
  const cultesParMois = range.months.map((m) => {
    const list = dimanches.filter((d) => d.date.startsWith(m));
    return { key: m, label: monthLabel(m), moyenne: list.length ? Math.round(avg(list, (d) => d.fideles)) : null, dimanches: list.length };
  });

  return {
    total: v.length, totalPrev: vPrev.length,
    arrivants: v.filter(has('arrivant')).length, convertis: v.filter(has('converti')).length, passage: v.filter(has('passage')).length,
    convertisPrev: vPrev.filter(has('converti')).length,
    byMonth, canaux: count('canal'), ages: count('age', ['13-18 ans', '18-25 ans', '25-35 ans', '35-50 ans', '+50 ans', 'Non renseigné']),
    dimanches, cultesParMois, parType, record,
    moyenneFideles: Math.round(avg(dimanches, (d) => d.fideles)), moyenneFidelesPrev: Math.round(avg(dimanchesPrev, (d) => d.fideles)),
    moyenneEnfants: Math.round(avg(dimanches, (d) => d.enfants)), moyenneStars: Math.round(avg(dimanches, (d) => d.stars)),
    nbDimanches: dimanches.length,
  };
}

/* ------------------------------------------------------------- promotions */
export function promotionsStats(data, ville) {
  const v = (data.accueil?.visiteurs || []).filter(byVille(ville)).filter((x) => x.actif);
  const promos = MOIS.map((nom, i) => ({ mois: pad(i + 1), nom, label: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'][i], total: 0, ...emptyLevels() }));
  const totals = emptyLevels();
  v.forEach((x) => {
    const p = promos[Number((x.promo || '').slice(5, 7)) - 1];
    const l = normalizeLevel(x.niveau);
    totals[l] += 1;
    if (p) { p[l] += 1; p.total += 1; }
  });
  promos.forEach((p) => { p.tauxConfirmes = pct(p['Confirmé'], p.total); });
  const classes = v.length - totals['Non classé'];
  const best = [...promos].filter((p) => p.total >= 3).sort((a, b) => b.tauxConfirmes - a.tauxConfirmes)[0];
  return { total: v.length, totals, promos, classes, tauxClasses: pct(classes, v.length), tauxConfirmes: pct(totals['Confirmé'], v.length), best };
}

/* ------------------------------------------------------------- discipolat */
export function discipolatStats(data, range, ville) {
  const d = data.discipolat || {};
  const familles = (d.familles || []).filter(byVille(ville));
  const groupes = (d.groupes || []).filter(byVille(ville));
  const presences = (d.presences || []).filter((p) => inRange(p.date, range));
  const objectifs = d.objectifs || [];
  const totals = emptyLevels();
  groupes.forEach((g) => LEVELS.forEach((l) => { totals[l] += g.niveaux[l] || 0; }));
  const effectif = sum(groupes, (g) => g.effectif);

  const objectifFor = (fid, gid, date) => {
    const o = objectifs.find((x) => x.groupe_id === gid && x.date === date) || objectifs.find((x) => x.groupe_id === gid && !x.date)
      || (!gid && (objectifs.find((x) => x.famille_id === fid && !x.groupe_id && x.date === date) || objectifs.find((x) => x.famille_id === fid && !x.groupe_id && !x.date)));
    return o ? Number(o.objectif) || 0 : 0;
  };

  const familleRows = familles.map((f) => {
    const gs = groupes.filter((g) => g.famille_id === f.id);
    const niveaux = emptyLevels();
    gs.forEach((g) => LEVELS.forEach((l) => { niveaux[l] += g.niveaux[l] || 0; }));
    const eff = sum(gs, (g) => g.effectif);
    const pres = presences.filter((p) => p.famille_id === f.id);
    const dates = [...new Set(pres.map((p) => p.date))].sort();
    const parDate = dates.map((date) => {
      const presents = sum(pres.filter((p) => p.date === date), (p) => p.presents);
      const objectif = sum(gs, (g) => objectifFor(f.id, g.id, date)) || objectifFor(f.id, null, date);
      return { date, presents, objectif };
    });
    const moyenne = avg(parDate, (x) => x.presents);
    const objMoyen = avg(parDate.filter((x) => x.objectif), (x) => x.objectif);
    return {
      id: f.id, nom: f.nom, responsable: f.responsable, ville: f.ville,
      groupes: gs.filter((g) => g.type === 'groupe').length, promos: gs.filter((g) => g.type === 'promotion').length,
      effectif: eff, niveaux, confirmes: niveaux['Confirmé'], tauxConfirmes: pct(niveaux['Confirmé'], eff),
      cultes: dates.length, moyennePresence: Math.round(moyenne * 10) / 10, objectifMoyen: Math.round(objMoyen),
      tauxPresence: pct(moyenne, eff), tauxObjectif: objMoyen ? pct(moyenne, objMoyen) : null,
    };
  }).sort((a, b) => b.effectif - a.effectif);

  const dates = [...new Set(presences.filter((p) => familles.some((f) => f.id === p.famille_id)).map((p) => p.date))].sort();
  const serie = dates.map((date) => ({
    date, label: dayLabel(date),
    presents: sum(presences.filter((p) => p.date === date && familles.some((f) => f.id === p.famille_id)), (p) => p.presents),
  }));
  return {
    familles: familleRows, nbFamilles: familles.length, nbGroupes: groupes.filter((g) => g.type === 'groupe').length,
    nbPromos: groupes.filter((g) => g.type === 'promotion').length, effectif, totals,
    confirmes: totals['Confirmé'], tauxConfirmes: pct(totals['Confirmé'], effectif),
    serie, moyennePresence: Math.round(avg(serie, (s) => s.presents)), tauxPresence: pct(avg(serie, (s) => s.presents), effectif),
  };
}

/* ---------------------------------------------------------------------- FI */
export function fiStats(data, range, ville) {
  const fi = data.fi || {};
  const familles = (fi.familles || []).filter(byVille(ville));
  const ids = new Set(familles.map((f) => f.id));
  const reunions = (fi.reunions || []).filter((r) => ids.has(r.fi_id) && inRange(r.date, range));
  const secteurs = (fi.secteurs || []).filter(byVille(ville));
  const rows = familles.map((f) => {
    const rs = reunions.filter((r) => r.fi_id === f.id);
    const moyenne = avg(rs, (r) => r.presents);
    return { ...f, secteur: secteurs.find((s) => s.id === f.secteur_id)?.nom || 'Sans secteur', reunions: rs.length, moyenne: Math.round(moyenne * 10) / 10, taux: pct(moyenne, f.membres) };
  }).sort((a, b) => b.moyenne - a.moyenne || b.membres - a.membres);
  const parSecteur = Object.values(rows.reduce((acc, r) => {
    const s = acc[r.secteur] || (acc[r.secteur] = { name: r.secteur, fi: 0, membres: 0, reunions: 0, presents: 0 });
    s.fi += 1; s.membres += r.membres; s.reunions += r.reunions; s.presents += r.moyenne; return acc;
  }, {})).map((s) => ({ ...s, moyenne: Math.round(s.presents / Math.max(s.fi, 1)) })).sort((a, b) => b.membres - a.membres);
  const parMois = range.months.map((m) => {
    const list = reunions.filter((r) => r.date.startsWith(m));
    return { key: m, label: monthLabel(m), reunions: list.length, presents: sum(list, (r) => r.presents), moyenne: list.length ? Math.round(avg(list, (r) => r.presents) * 10) / 10 : null };
  });
  const actives = rows.filter((r) => r.reunions > 0).length;
  return {
    nbFi: familles.length, nbSecteurs: secteurs.length, membres: sum(familles, (f) => f.membres), pilotes: sum(familles, (f) => f.pilotes),
    reunions: reunions.length, moyenne: Math.round(avg(reunions, (r) => r.presents) * 10) / 10, actives, tauxActives: pct(actives, familles.length),
    rows, parSecteur, parMois,
  };
}

/* --------------------------------------------------------- évangélisation */
export function evangelisationStats(data, range, ville) {
  const all = (data.evangelisation || []).filter(byVille(ville));
  const e = all.filter((x) => inRange(x.date, range));
  const prev = all.filter((x) => inRange(x.date, previousRange(range)));
  const parMois = range.months.map((m) => {
    const list = e.filter((x) => x.date.startsWith(m));
    return { key: m, label: monthLabel(m), sorties: list.length, evangelises: sum(list, (x) => x.evangelises), naissances: sum(list, (x) => x.naissances), gagneurs: sum(list, (x) => x.gagneurs) };
  });
  const group = (key) => Object.values(e.reduce((acc, x) => {
    const g = acc[x[key]] || (acc[x[key]] = { name: x[key], sorties: 0, evangelises: 0, naissances: 0, gagneurs: 0 });
    g.sorties += 1; g.evangelises += x.evangelises; g.naissances += x.naissances; g.gagneurs += x.gagneurs; return acc;
  }, {})).sort((a, b) => b.evangelises - a.evangelises);
  const evangelises = sum(e, (x) => x.evangelises);
  const naissances = sum(e, (x) => x.naissances);
  return {
    sorties: e.length, sortiesPrev: prev.length, evangelises, evangelisesPrev: sum(prev, (x) => x.evangelises), naissances,
    naissancesPrev: sum(prev, (x) => x.naissances), gagneurs: sum(e, (x) => x.gagneurs), tauxConversion: pct(naissances, evangelises),
    parMois, parType: group('type'), parGroupe: group('groupe'),
  };
}

/* ------------------------------------------------------------------- MPI */
export function mpiStats(data, range, ville) {
  const rows = (data.mpi || []).filter(byVille(ville)).map((s) => ({ ...s, key: `${s.annee}-${pad(parseInt(s.mois, 10))}` }))
    .filter((s) => range.months.includes(s.key));
  const nVilles = ville ? 1 : Math.max(new Set((data.mpi || []).map((s) => s.ville)).size, 1);
  const objTour = MPI_OBJECTIF_TOUR * WEEKENDS_PAR_MOIS;
  const objChaine = MPI_OBJECTIF_CHAINE * WEEKENDS_PAR_MOIS;
  const parMois = range.months.map((m) => {
    const list = rows.filter((r) => r.key === m);
    return { key: m, label: monthLabel(m), tour: Math.round(sum(list, (r) => r.tour) * 10) / 10, chaine: Math.round(sum(list, (r) => r.chaine) * 10) / 10, saisi: list.length > 0 };
  });
  const saisis = parMois.filter((m) => m.saisi);
  const tour = sum(saisis, (m) => m.tour);
  const chaine = sum(saisis, (m) => m.chaine);
  const objectif = saisis.length * (objTour + objChaine) * nVilles;
  return {
    tour, chaine, total: tour + chaine, moisSaisis: saisis.length, objectif, tauxObjectif: pct(tour + chaine, objectif),
    objTourMois: objTour * nVilles, objChaineMois: objChaine * nVilles,
    tauxTour: pct(tour, saisis.length * objTour * nVilles), tauxChaine: pct(chaine, saisis.length * objChaine * nVilles), parMois,
  };
}

/* ----------------------------------------------------------------- Stars */
export function starsStats(data, ville, now = new Date()) {
  const s = (data.stars || []).filter(byVille(ville));
  const actifs = s.filter((x) => x.actif);
  const dep = {};
  actifs.forEach((x) => (x.departements || []).forEach((d) => { dep[d] = (dep[d] || 0) + 1; }));
  const multi = actifs.filter((x) => (x.departements || []).length > 1).length;
  const mois = now.getMonth() + 1;
  return {
    total: s.length, actifs: actifs.length, inactifs: s.length - actifs.length, multi,
    parDepartement: Object.entries(dep).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
    anniversairesMois: actifs.filter((x) => Number(x.mois_naissance) === mois).length,
    parMoisNaissance: MOIS.map((m, i) => ({ name: m.slice(0, 3), value: actifs.filter((x) => Number(x.mois_naissance) === i + 1).length })),
  };
}

/* ------------------------------------------------- comparaison des villes */
export function compareVilles(data, range) {
  const villes = [...new Set([
    ...(data.villes || []),
    ...(data.accueil?.visiteurs || []).map((v) => v.ville),
  ].filter(Boolean))].sort();
  return villes.map((ville) => {
    const a = accueilStats(data, range, ville);
    const p = promotionsStats(data, ville);
    const d = discipolatStats(data, range, ville);
    const f = fiStats(data, range, ville);
    const e = evangelisationStats(data, range, ville);
    return {
      ville, arrivees: a.total, convertis: a.convertis, moyenneFideles: a.moyenneFideles,
      confirmes: p.totals['Confirmé'] + d.confirmes, disciples: p.total + d.effectif,
      fi: f.nbFi, membresFi: f.membres, evangelises: e.evangelises, naissances: e.naissances,
    };
  }).filter((r) => r.arrivees || r.moyenneFideles || r.disciples || r.fi || r.evangelises);
}

export const delta = (cur, prev) => (prev ? Math.round(((cur - prev) / prev) * 100) : null);
