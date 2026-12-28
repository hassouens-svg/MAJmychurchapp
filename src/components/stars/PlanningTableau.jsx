import React from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

/**
 * Planning de service au format « tableau » : chiffres clés, STARS par département, puis une ligne par personne
 * (département fusionné à gauche, Prénoms / Noms / Rôle / Badge, et le culte ou le moment quand le planning en a).
 * Utilisé dans la gestion et sur le lien public, avec le même PDF en paysage.
 */

const BLEU = [91, 192, 235];        // bandeau « Départements »
const BLEU_PALE = [235, 247, 253];  // sous-titres de colonnes
const ENCRE = [15, 23, 42];
const TRAIT = [100, 116, 139];      // séparation entre départements

export function colonnesPlanning(moments) {
  return ['Prénoms', 'Noms', 'Rôle', 'Badge', ...(moments?.length ? [moments.length > 1 && moments.every((m) => /^culte/i.test(m)) ? 'Culte' : 'Moment'] : [])];
}

const prenomDe = (x) => x.prenom ?? (x.nom || '').split(' ')[0] ?? '';
const nomDe = (x) => x.nom_famille ?? (x.nom || '').split(' ').slice(1).join(' ');
const badgeDe = (x) => (x?.badge === 'oui' ? 'Oui' : x?.badge === 'non' ? 'Non' : '—');
const trier = (l) => [...l].sort((a, b) => `${prenomDe(a)} ${nomDe(a)}`.localeCompare(`${prenomDe(b)} ${nomDe(b)}`, 'fr', { sensitivity: 'base' }));
const cellulesDe = (x, avecMoment) => [x ? prenomDe(x) : '', x ? nomDe(x) : '', x?.role || '', x ? badgeDe(x) : '', ...(avecMoment ? [x ? (x.moments || []).join(', ') : ''] : [])];

/** Chiffres du planning : personnes distinctes, badges, départements, STARS par département. */
export function chiffresPlanning(lignes) {
  const qui = new Map();
  lignes.forEach(({ personnes }) => personnes.forEach((x) => {
    const cle = x.star_id || `${prenomDe(x)} ${nomDe(x)}`.trim().toLowerCase();
    const avant = qui.get(cle);
    qui.set(cle, avant === 'non' || x.badge === 'non' ? 'non' : (avant === 'oui' || x.badge === 'oui' ? 'oui' : ''));
  }));
  const valeurs = [...qui.values()];
  const parDept = lignes.filter((l) => l.personnes.length).map((l) => [l.departement, l.personnes.length]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'));
  return { total: qui.size, avec: valeurs.filter((v) => v === 'oui').length, sans: valeurs.filter((v) => v === 'non').length, departements: parDept.length, parDept };
}

function Kpi({ libelle, valeur, ton = 'text-slate-900' }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-center">
      <p className={`text-2xl font-bold tabular-nums leading-tight ${ton}`}>{valeur}</p>
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{libelle}</p>
    </div>
  );
}

const bord = 'border border-slate-300';

export function PlanningTableau({ titre, sousTitre, lignes, moments, idTest }) {
  const cols = colonnesPlanning(moments);
  const k = chiffresPlanning(lignes);
  return (
    <div className="overflow-hidden rounded-xl border border-slate-300 bg-white" data-testid={idTest}>
      <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
        <img src="/logo-icc.png" alt="" className="h-10 w-10 shrink-0 object-contain" />
        <div className="min-w-0">
          <p className="text-lg font-bold leading-tight text-slate-900">{titre}</p>
          {sousTitre && <p className="text-sm text-slate-500">{sousTitre}</p>}
        </div>
      </div>

      <div className="grid gap-3 border-b border-slate-200 bg-slate-50 p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]" data-testid="planning-kpis">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
          <Kpi libelle="STARS en service" valeur={k.total} />
          <Kpi libelle="Avec badge" valeur={k.avec} ton="text-emerald-700" />
          <Kpi libelle="Sans badge" valeur={k.sans} ton={k.sans ? 'text-amber-700' : 'text-slate-900'} />
          <Kpi libelle="Départements" valeur={k.departements} />
        </div>
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <p className="border-b border-slate-200 px-3 py-1.5 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">STARS par département</p>
          <div className="grid max-h-36 grid-cols-2 overflow-y-auto sm:grid-cols-3">
            {k.parDept.map(([d, n]) => (
              <div key={d} className="flex items-center justify-between gap-2 border-b border-r border-slate-100 px-3 py-1 text-sm">
                <span className="truncate text-slate-700" title={d}>{d}</span><span className="font-semibold tabular-nums text-slate-900">{n}</span>
              </div>
            ))}
            {!k.parDept.length && <p className="col-span-3 px-3 py-2 text-center text-sm text-slate-400">—</p>}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-center text-sm">
          <thead>
            <tr>
              <th rowSpan={2} className={`w-44 ${bord} bg-white`} aria-label="Département" />
              <th colSpan={cols.length} className={`${bord} px-3 py-1.5 font-semibold text-slate-900`} style={{ background: `rgb(${BLEU})` }}>Départements</th>
            </tr>
            <tr className="border-b-2 border-slate-500">
              {cols.map((c) => <th key={c} className={`${bord} px-3 py-1 font-semibold text-slate-800`} style={{ background: `rgb(${BLEU_PALE})` }}>{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {lignes.map(({ departement, personnes }) => (personnes.length ? trier(personnes) : [null]).map((x, i) => (
              <tr key={`${departement}-${i}`} className={i === 0 ? 'border-t-2 border-slate-500' : ''}>
                {i === 0 && <td rowSpan={Math.max(personnes.length, 1)} className={`${bord} px-3 py-1 align-middle font-bold text-slate-900`}>{departement}</td>}
                {cellulesDe(x, cols.length > 4).map((v, j) => (
                  <td key={j} className={`${bord} px-3 py-1 ${j === 3 && v === 'Non' ? 'font-semibold text-amber-700' : j < 2 ? 'text-slate-900' : 'text-slate-700'}`}>{v}</td>
                ))}
              </tr>
            )))}
            {!lignes.length && <tr><td colSpan={cols.length + 1} className={`${bord} px-3 py-6 text-slate-500`}>Personne n&apos;est encore inscrit.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const chargerImage = (src) => new Promise((ok) => {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    try { ok({ data: c.toDataURL('image/png'), l: img.naturalWidth, h: img.naturalHeight }); } catch { ok(null); }
  };
  img.onerror = () => ok(null);
  img.src = src;
});

/** PDF en paysage (A4), prêt à imprimer : en-tête, chiffres clés, STARS par département, puis le planning. */
export async function pdfPlanning({ titre, sousTitre, lignes, moments, fichier }) {
  const doc = new jsPDF({ orientation: 'landscape', format: 'a4', unit: 'mm' });
  const L = doc.internal.pageSize.getWidth();
  const M = 12;
  const logo = await chargerImage('/logo-icc-pdf.png') || await chargerImage('/logo-icc.png');
  let x = M;
  if (logo) { const h = 14; doc.addImage(logo.data, 'PNG', M, 9, (logo.l / logo.h) * h, h); x = M + (logo.l / logo.h) * h + 4; }
  doc.setTextColor(...ENCRE); doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text(titre, x, 15);
  if (sousTitre) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(100, 116, 139); doc.text(sousTitre, x, 20.5); }

  // Chiffres clés (à gauche) et STARS par département (à droite)
  const k = chiffresPlanning(lignes);
  const haut = 27;
  const kpis = [['STARS en service', k.total], ['Avec badge', k.avec], ['Sans badge', k.sans], ['Départements', k.departements]];
  const largK = 26; const hK = 14;
  kpis.forEach(([lib, v], i) => {
    const kx = M + i * (largK + 2);
    doc.setDrawColor(203, 213, 225); doc.setFillColor(248, 250, 252); doc.roundedRect(kx, haut, largK, hK, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...(i === 2 && v ? [180, 83, 9] : ENCRE));
    doc.text(String(v), kx + largK / 2, haut + 6.5, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(100, 116, 139);
    doc.text(lib.toUpperCase(), kx + largK / 2, haut + 11, { align: 'center' });
  });
  const parCol = Math.min(4, Math.max(1, k.parDept.length));
  const lignesDept = [];
  for (let i = 0; i < k.parDept.length; i += parCol) {
    const tranche = k.parDept.slice(i, i + parCol);
    lignesDept.push(Array.from({ length: parCol }, (_, j) => (tranche[j] ? [tranche[j][0], String(tranche[j][1])] : ['', ''])).flat());
  }
  const gaucheDept = M + 4 * (largK + 2) + 4;
  autoTable(doc, {
    startY: haut, theme: 'grid', margin: { left: gaucheDept, right: M },
    head: [[{ content: 'STARS par département', colSpan: parCol * 2, styles: { halign: 'center', fillColor: BLEU_PALE } }]],
    body: lignesDept.length ? lignesDept : [[{ content: '—', colSpan: parCol * 2 }]],
    styles: { fontSize: 7, cellPadding: 0.9, textColor: ENCRE, lineColor: [203, 213, 225], lineWidth: 0.15, halign: 'center' },
    headStyles: { textColor: ENCRE, fontStyle: 'bold', fontSize: 7.5 },
    columnStyles: Object.fromEntries(Array.from({ length: parCol }, (_, j) => [[j * 2 + 1, { fontStyle: 'bold', cellWidth: 9 }]]).flat()),
  });
  const debut = Math.max(doc.lastAutoTable.finalY, haut + hK) + 5;

  // Le planning
  const cols = colonnesPlanning(moments);
  const body = [];
  const debuts = new Set();
  lignes.forEach(({ departement, personnes }) => {
    const l = personnes.length ? trier(personnes) : [null];
    debuts.add(body.length);
    l.forEach((p, i) => {
      const cellules = cellulesDe(p, cols.length > 4);
      body.push(i === 0 ? [{ content: departement, rowSpan: l.length, styles: { fontStyle: 'bold', valign: 'middle' } }, ...cellules] : cellules);
    });
  });
  autoTable(doc, {
    startY: debut, theme: 'grid',
    head: [
      [{ content: '', rowSpan: 2, styles: { fillColor: [255, 255, 255] } }, { content: 'Départements', colSpan: cols.length, styles: { fillColor: BLEU, fontSize: 10.5 } }],
      cols.map((c) => ({ content: c, styles: { fillColor: BLEU_PALE } })),
    ],
    body,
    styles: { fontSize: 8.5, cellPadding: 1.4, textColor: ENCRE, lineColor: [203, 213, 225], lineWidth: 0.15, halign: 'center', valign: 'middle' },
    headStyles: { textColor: ENCRE, fontStyle: 'bold', halign: 'center' },
    columnStyles: { 0: { cellWidth: 48 }, 4: { cellWidth: 18 } },
    margin: { left: M, right: M, bottom: 12 },
    didParseCell: (d) => { if (d.section === 'body' && d.column.index === 4 && d.cell.raw === 'Non') { d.cell.styles.textColor = [180, 83, 9]; d.cell.styles.fontStyle = 'bold'; } },
    didDrawCell: (d) => {
      // Trait épais au-dessus de chaque département
      if (d.section === 'body' && debuts.has(d.row.index)) {
        doc.setDrawColor(...TRAIT); doc.setLineWidth(0.6);
        doc.line(d.cell.x, d.cell.y, d.cell.x + d.cell.width, d.cell.y);
      }
    },
    didDrawPage: () => {
      doc.setFontSize(8); doc.setTextColor(148, 163, 184); doc.setFont('helvetica', 'normal');
      doc.text(`${titre} · page ${doc.internal.getNumberOfPages()}`, L - M, doc.internal.pageSize.getHeight() - 6, { align: 'right' });
    },
  });
  doc.save(`${(fichier || titre).replace(/[^\p{L}\p{N}]+/gu, '_')}.pdf`);
}
