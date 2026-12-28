import React from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

/**
 * Planning de service au format « tableau » : une ligne par personne, le département fusionné à gauche,
 * puis Prénoms / Noms / Rôle (et le culte ou le moment quand le planning en a).
 * Utilisé dans la gestion et sur le lien public, avec le même PDF imprimable en A3 paysage.
 */

const BLEU = [91, 192, 235];        // bandeau « Départements »
const BLEU_PALE = [235, 247, 253];  // sous-titres de colonnes
const ENCRE = [15, 23, 42];

/** lignes : [{ departement, personnes: [{ prenom, nom_famille, nom, role, moments }] }] */
export function colonnesPlanning(moments) {
  return ['Prénoms', 'Noms', 'Rôle', ...(moments?.length ? [moments.length > 1 && moments.every((m) => /^culte/i.test(m)) ? 'Culte' : 'Moment'] : [])];
}

const prenomDe = (x) => x.prenom ?? (x.nom || '').split(' ')[0] ?? '';
const nomDe = (x) => x.nom_famille ?? (x.nom || '').split(' ').slice(1).join(' ');
const trier = (l) => [...l].sort((a, b) => `${prenomDe(a)} ${nomDe(a)}`.localeCompare(`${prenomDe(b)} ${nomDe(b)}`, 'fr', { sensitivity: 'base' }));

export function PlanningTableau({ titre, sousTitre, lignes, moments, idTest }) {
  const cols = colonnesPlanning(moments);
  return (
    <div className="overflow-hidden rounded-xl border border-slate-300 bg-white" data-testid={idTest}>
      <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
        <img src="/logo-icc.png" alt="" className="h-11 w-11 shrink-0 object-contain" />
        <div className="min-w-0">
          <p className="text-lg font-bold leading-tight text-slate-900">{titre}</p>
          {sousTitre && <p className="text-sm text-slate-500">{sousTitre}</p>}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <thead>
            <tr>
              <th rowSpan={2} className="w-48 border border-slate-300 bg-white" aria-label="Département" />
              <th colSpan={cols.length} className="border border-slate-300 px-3 py-2 text-center font-semibold text-slate-900" style={{ background: `rgb(${BLEU})` }}>Départements</th>
            </tr>
            <tr>
              {cols.map((c) => <th key={c} className="border border-slate-300 px-3 py-1.5 text-left font-semibold text-slate-800" style={{ background: `rgb(${BLEU_PALE})` }}>{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {lignes.map(({ departement, personnes }) => (personnes.length ? trier(personnes) : [null]).map((x, i) => (
              <tr key={`${departement}-${i}`}>
                {i === 0 && <td rowSpan={Math.max(personnes.length, 1)} className="border border-slate-300 px-3 py-1.5 text-center align-middle font-semibold text-slate-900">{departement}</td>}
                <td className="border border-slate-300 px-3 py-1.5 text-slate-900">{x ? prenomDe(x) : ''}</td>
                <td className="border border-slate-300 px-3 py-1.5 text-slate-900">{x ? nomDe(x) : ''}</td>
                <td className="border border-slate-300 px-3 py-1.5 text-slate-700">{x?.role || ''}</td>
                {cols.length > 3 && <td className="border border-slate-300 px-3 py-1.5 text-slate-700">{x ? (x.moments || []).join(', ') : ''}</td>}
              </tr>
            )))}
            {!lignes.length && <tr><td colSpan={cols.length + 1} className="border border-slate-300 px-3 py-6 text-center text-slate-500">Personne n&apos;est encore inscrit.</td></tr>}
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

/** PDF A3 paysage, prêt à imprimer. */
export async function pdfPlanningA3({ titre, sousTitre, lignes, moments, fichier }) {
  const doc = new jsPDF({ orientation: 'landscape', format: 'a3', unit: 'mm' });
  const larg = doc.internal.pageSize.getWidth();
  const logo = await chargerImage('/logo-icc-pdf.png') || await chargerImage('/logo-icc.png');
  let x = 16;
  if (logo) { const h = 20; doc.addImage(logo.data, 'PNG', 16, 12, (logo.l / logo.h) * h, h); x = 16 + (logo.l / logo.h) * h + 6; }
  doc.setTextColor(...ENCRE); doc.setFont('helvetica', 'bold'); doc.setFontSize(22); doc.text(titre, x, 22);
  if (sousTitre) { doc.setFont('helvetica', 'normal'); doc.setFontSize(12); doc.setTextColor(100, 116, 139); doc.text(sousTitre, x, 30); }
  const cols = colonnesPlanning(moments);
  const body = [];
  lignes.forEach(({ departement, personnes }) => {
    const l = personnes.length ? trier(personnes) : [null];
    l.forEach((p, i) => {
      const cellules = [p ? prenomDe(p) : '', p ? nomDe(p) : '', p?.role || '', ...(cols.length > 3 ? [p ? (p.moments || []).join(', ') : ''] : [])];
      body.push(i === 0 ? [{ content: departement, rowSpan: l.length, styles: { fontStyle: 'bold', halign: 'center', valign: 'middle' } }, ...cellules] : cellules);
    });
  });
  autoTable(doc, {
    startY: 40, theme: 'grid',
    head: [
      [{ content: '', rowSpan: 2, styles: { fillColor: [255, 255, 255] } }, { content: 'Départements', colSpan: cols.length, styles: { halign: 'center', fillColor: BLEU, fontSize: 13 } }],
      cols.map((c) => ({ content: c, styles: { fillColor: BLEU_PALE } })),
    ],
    body,
    styles: { fontSize: 11, cellPadding: 2.6, textColor: ENCRE, lineColor: [148, 163, 184], lineWidth: 0.2 },
    headStyles: { textColor: ENCRE, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 70 } },
    margin: { left: 16, right: 16, bottom: 16 },
    didDrawPage: () => {
      doc.setFontSize(9); doc.setTextColor(148, 163, 184);
      doc.text(`${titre} · page ${doc.internal.getNumberOfPages()}`, larg - 16, doc.internal.pageSize.getHeight() - 8, { align: 'right' });
    },
  });
  doc.save(`${(fichier || titre).replace(/[^\p{L}\p{N}]+/gu, '_')}.pdf`);
}
