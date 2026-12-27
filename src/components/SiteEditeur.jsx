import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ArrowDown, ArrowUp, Download, ExternalLink, ImagePlus, LocateFixed, Play, Plus, RotateCcw, Save, Trash2, Youtube } from 'lucide-react';
import { miniatureYoutube, youtubeId } from '../site/commun';
import { QRCodeCanvas } from 'qrcode.react';
import { Button } from './ui/button';
import { Switch } from './ui/switch';

/** Éditeur du site public (onglet « Site public » de l'espace Hyper Admin). */

const champ = 'h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15';
const zone = 'min-h-[88px] w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15';

/** Réduit l'image dans le navigateur (1800 px max, WebP) avant l'envoi. */
async function preparerImage(fichier) {
  const url = URL.createObjectURL(fichier);
  try {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const k = Math.min(1, 1800 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    let data = c.toDataURL('image/webp', 0.84);
    let type = 'image/webp';
    if (!data.startsWith('data:image/webp')) { data = c.toDataURL('image/jpeg', 0.85); type = 'image/jpeg'; }
    return { type, donnees: data.split(',')[1], nom: fichier.name };
  } finally { URL.revokeObjectURL(url); }
}

function Champ({ label, children, aide, className = '' }) {
  return (
    <label className={`block space-y-1 ${className}`}>
      <span className="text-xs font-medium text-slate-600">{label}</span>
      {children}
      {aide && <span className="block text-xs text-slate-500">{aide}</span>}
    </label>
  );
}

function ChampImage({ label, valeur, onChange, appel, format = 'aspect-video' }) {
  const ref = useRef(null);
  const [envoi, setEnvoi] = useState(false);
  const choisir = async (ev) => {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) { toast.error('Choisissez une image.'); return; }
    setEnvoi(true);
    try {
      const d = await appel('/site/images', { method: 'POST', body: JSON.stringify(await preparerImage(f)) });
      onChange(d.url);
      toast.success('Image envoyée. Pensez à enregistrer.');
    } catch (e) { toast.error(e.message || 'Envoi impossible.'); } finally { setEnvoi(false); }
  };
  return (
    <div className="space-y-1">
      <span className="text-xs font-medium text-slate-600">{label}</span>
      <div className={`relative overflow-hidden rounded-lg border bg-slate-100 ${format}`}>
        {valeur ? <img src={valeur} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-xs text-slate-500">Aucune image</span>}
      </div>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={choisir} />
      <Button type="button" variant="outline" size="sm" className="w-full" disabled={envoi} onClick={() => ref.current?.click()}>
        <ImagePlus className="mr-1.5 h-4 w-4" />{envoi ? 'Envoi…' : 'Changer l\'image'}
      </Button>
    </div>
  );
}

function Bloc({ titre, description, children }) {
  return (
    <section className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5">
      <h3 className="font-semibold text-slate-900">{titre}</h3>
      {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function Ordre({ i, n, onMove, onSuppr }) {
  return (
    <div className="flex gap-1">
      <Button type="button" variant="ghost" size="icon" disabled={i === 0} onClick={() => onMove(i, -1)} aria-label="Monter"><ArrowUp className="h-4 w-4" /></Button>
      <Button type="button" variant="ghost" size="icon" disabled={i === n - 1} onClick={() => onMove(i, 1)} aria-label="Descendre"><ArrowDown className="h-4 w-4" /></Button>
      <Button type="button" variant="ghost" size="icon" onClick={() => onSuppr(i)} aria-label="Supprimer" className="text-red-600 hover:text-red-700"><Trash2 className="h-4 w-4" /></Button>
    </div>
  );
}

async function geocoder(adresse) {
  const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(adresse)}&limit=1&lang=fr`);
  const d = await r.json();
  const c = d?.features?.[0]?.geometry?.coordinates;
  if (!c) throw new Error('Adresse introuvable. Saisissez la latitude et la longitude.');
  return { lat: Number(c[1].toFixed(5)), lng: Number(c[0].toFixed(5)) };
}

/** Liste d'éléments modifiables (ajout, suppression, ordre). */
function ListeEditeur({ items, onChange, champs, nouveau, ajouter, appel, image }) {
  const l = items || [];
  const maj = (i, k, v) => onChange(l.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const deplacer = (i, d) => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; onChange(n); };
  const suppr = (i) => { if (window.confirm('Supprimer cet élément ?')) onChange(l.filter((_, j) => j !== i)); };
  return (
    <div className="space-y-3">
      {l.map((x, i) => (
        <div key={x.id || i} className={`grid gap-4 rounded-xl border bg-slate-50 p-3 ${image ? 'md:grid-cols-[1fr_200px]' : ''}`}>
          <div className="space-y-3">
            <div className="flex items-start gap-2">
              <div className="grid flex-1 gap-3 sm:grid-cols-2">
                {champs.filter((f) => f.type !== 'zone').map((f) => (
                  <Champ key={f.k} label={f.label} className={f.large ? 'sm:col-span-2' : ''}>
                    {f.options ? (
                      <select className={champ} value={x[f.k] ?? ''} onChange={(e) => maj(i, f.k, e.target.value)}>
                        {f.options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                      </select>
                    ) : <input className={champ} type={f.type || 'text'} value={x[f.k] ?? ''} placeholder={f.placeholder} onChange={(e) => maj(i, f.k, e.target.value)} />}
                  </Champ>
                ))}
              </div>
              <Ordre i={i} n={l.length} onMove={deplacer} onSuppr={suppr} />
            </div>
            {champs.filter((f) => f.type === 'zone').map((f) => (
              <Champ key={f.k} label={f.label}><textarea className={`${zone} ${f.haut ? 'min-h-[140px]' : ''}`} value={x[f.k] ?? ''} onChange={(e) => maj(i, f.k, e.target.value)} /></Champ>
            ))}
          </div>
          {image && <ChampImage label={image.label} format={image.format || 'aspect-[4/5]'} valeur={x[image.k]} onChange={(v) => maj(i, image.k, v)} appel={appel} />}
        </div>
      ))}
      <Button type="button" variant="outline" onClick={() => onChange([...l, { id: crypto.randomUUID().replace(/-/g, '').slice(0, 12), ...nouveau }])}><Plus className="mr-1.5 h-4 w-4" />{ajouter}</Button>
    </div>
  );
}

/** Aperçu de la miniature d'un lien YouTube (ou de l'image choisie). */
function ApercuVideo({ lien, image }) {
  const id = youtubeId(lien);
  const src = miniatureYoutube(id, image);
  return (
    <div className="relative aspect-video overflow-hidden rounded-lg border bg-slate-100">
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center px-2 text-center text-xs text-slate-500">Collez un lien YouTube ou choisissez une photo</span>}
      {id && <span className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-indigo-700 shadow"><Play className="h-4 w-4 translate-x-px fill-current" /></span>}
      {lien && !id && <span className="absolute inset-x-0 bottom-0 bg-red-600/90 px-2 py-1 text-center text-[11px] font-medium text-white">Lien YouTube non reconnu</span>}
    </div>
  );
}

function ElementsVie({ items, onChange, appel }) {
  const l = items || [];
  const majI = (i, k, v) => onChange(l.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const deplacer = (i, d) => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; onChange(n); };
  const suppr = (i) => { if (window.confirm('Retirer cet élément ?')) onChange(l.filter((_, j) => j !== i)); };
  const ajouter = (video) => onChange([...l, { id: crypto.randomUUID().replace(/-/g, '').slice(0, 12), titre: '', lien: video ? '' : undefined, texte: '', image: '' }]);
  return (
    <div className="space-y-3">
      {l.map((x, i) => (
        <div key={x.id || i} className="grid gap-4 rounded-xl border bg-slate-50 p-3 md:grid-cols-[1fr_240px]">
          <div className="space-y-3">
            <div className="flex items-start gap-2">
              <div className="grid flex-1 gap-3">
                <Champ label="Lien YouTube (vide pour une photo)"><input className={champ} value={x.lien || ''} placeholder="https://youtu.be/…" onChange={(e) => majI(i, 'lien', e.target.value.trim())} /></Champ>
                <Champ label="Titre affiché"><input className={champ} value={x.titre || ''} placeholder="ex. La puissance de la prière" onChange={(e) => majI(i, 'titre', e.target.value)} /></Champ>
              </div>
              <Ordre i={i} n={l.length} onMove={deplacer} onSuppr={suppr} />
            </div>
            <Champ label="Petit texte (facultatif)"><input className={champ} value={x.texte || ''} onChange={(e) => majI(i, 'texte', e.target.value)} /></Champ>
          </div>
          <div className="space-y-2">
            <ApercuVideo lien={x.lien} image={x.image} />
            <ChampImageCompacte valeur={x.image} onChange={(v) => majI(i, 'image', v)} appel={appel} libelle={youtubeId(x.lien) ? 'Autre miniature' : 'Choisir la photo'} />
            {x.image && youtubeId(x.lien) && <button type="button" className="w-full text-xs text-slate-500 underline" onClick={() => majI(i, 'image', '')}>Reprendre la miniature YouTube</button>}
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => ajouter(true)}><Youtube className="mr-1.5 h-4 w-4" />Ajouter un enseignement YouTube</Button>
        <Button type="button" variant="outline" onClick={() => ajouter(false)}><ImagePlus className="mr-1.5 h-4 w-4" />Ajouter une photo</Button>
      </div>
    </div>
  );
}

function ChampImageCompacte({ valeur, onChange, appel, libelle }) {
  const ref = useRef(null);
  const [envoi, setEnvoi] = useState(false);
  const choisir = async (ev) => {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) { toast.error('Choisissez une image.'); return; }
    setEnvoi(true);
    try {
      const d = await appel('/site/images', { method: 'POST', body: JSON.stringify(await preparerImage(f)) });
      onChange(d.url);
      toast.success('Image envoyée. Pensez à enregistrer.');
    } catch (e) { toast.error(e.message || 'Envoi impossible.'); } finally { setEnvoi(false); }
  };
  return (
    <>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={choisir} />
      <Button type="button" variant="outline" size="sm" className="w-full" disabled={envoi} onClick={() => ref.current?.click()} data-valeur={valeur || ''}>
        <ImagePlus className="mr-1.5 h-4 w-4" />{envoi ? 'Envoi…' : libelle}
      </Button>
    </>
  );
}

/** Section « Servir » de la page STARS : vidéo YouTube et conditions. */
function EditeurServir({ s, onChange, appel }) {
  return (
    <div className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3">
      <label className="flex items-center gap-2 text-sm font-medium"><Switch checked={s.actif !== false} onCheckedChange={(v) => onChange('actif', v)} />Section « Servir » avec la vidéo (après la présentation)</label>
      <div className="grid gap-4 md:grid-cols-[1fr_240px]">
        <div className="grid gap-3 sm:grid-cols-2">
          <Champ label="Petit titre"><input className={champ} value={s.sur || ''} onChange={(e) => onChange('sur', e.target.value)} /></Champ>
          <Champ label="Titre"><input className={champ} value={s.titre || ''} onChange={(e) => onChange('titre', e.target.value)} /></Champ>
          <Champ label="Lien de la vidéo YouTube" className="sm:col-span-2"><input className={champ} value={s.video || ''} placeholder="https://youtu.be/…" onChange={(e) => onChange('video', e.target.value.trim())} /></Champ>
          <Champ label="Phrase de conclusion" className="sm:col-span-2"><textarea className={zone} value={s.conclusion || ''} onChange={(e) => onChange('conclusion', e.target.value)} /></Champ>
          <Champ label="Texte du bouton"><input className={champ} value={s.bouton || ''} onChange={(e) => onChange('bouton', e.target.value)} /></Champ>
          <Champ label="Lien du bouton" aide="Vide : appelle le numéro de la page."><input className={champ} value={s.lien || ''} placeholder="https://…" onChange={(e) => onChange('lien', e.target.value.trim())} /></Champ>
        </div>
        <div className="space-y-2">
          <ApercuVideo lien={s.video} image={s.image} />
          <ChampImageCompacte valeur={s.image} onChange={(v) => onChange('image', v)} appel={appel} libelle="Autre miniature" />
          {s.image && <button type="button" className="w-full text-xs text-slate-500 underline" onClick={() => onChange('image', '')}>Reprendre la miniature YouTube</button>}
        </div>
      </div>
      <p className="text-xs font-medium text-slate-600">Conditions affichées à côté de la vidéo</p>
      <ListeEditeur items={s.points} onChange={(v) => onChange('points', v)} ajouter="Ajouter une condition" nouveau={{ titre: '', texte: '' }}
        champs={[{ k: 'titre', label: 'En gras' }, { k: 'texte', label: 'Suite' }]} />
    </div>
  );
}

function CodeQR({ chemin, nom }) {
  const url = `${window.location.origin}${chemin}`;
  const id = `qr-${nom}`;
  const telecharger = () => {
    const c = document.getElementById(id);
    if (!c) return;
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `qr-${nom}.png`;
    a.click();
  };
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border bg-white p-3">
      <QRCodeCanvas id={id} value={url} size={512} marginSize={2} fgColor="#1d0b1f" style={{ width: 96, height: 96 }} />
      <div className="min-w-0 space-y-2">
        <p className="text-sm font-medium text-slate-900">QR code de la page</p>
        <p className="break-all text-xs text-slate-500">{url}</p>
        <Button type="button" variant="outline" size="sm" onClick={telecharger}><Download className="mr-1.5 h-4 w-4" />Télécharger le QR code</Button>
      </div>
    </div>
  );
}

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'].map((j) => [j, j[0].toUpperCase() + j.slice(1)]);

/** Liste de textes courts (badges, avantages). */
function ListeTextes({ items, onChange, ajouter }) {
  const l = items || [];
  return (
    <div className="space-y-2">
      {l.map((t, i) => (
        <div key={i} className="flex items-center gap-2">
          <input className={champ} value={t} onChange={(e) => onChange(l.map((x, j) => (j === i ? e.target.value : x)))} />
          <Ordre i={i} n={l.length} onMove={(a, d) => { const n = [...l]; [n[a], n[a + d]] = [n[a + d], n[a]]; onChange(n); }} onSuppr={(a) => onChange(l.filter((_, j) => j !== a))} />
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...l, ''])}><Plus className="mr-1.5 h-4 w-4" />{ajouter}</Button>
    </div>
  );
}

/** Abonnés et envois de la lettre d'encouragement. */
function LettreAbonnes({ appel }) {
  const [etat, setEtat] = useState(null);
  const [apercu, setApercu] = useState(null);
  const [test, setTest] = useState('');
  const [enCours, setEnCours] = useState(false);
  const charger = () => appel('/site/lettre').then(setEtat).catch((e) => toast.error(e.message));
  useEffect(() => { charger(); }, []);
  const action = async (fn) => { setEnCours(true); try { await fn(); } catch (e) { toast.error(e.message); } finally { setEnCours(false); } };
  const supprimer = (a) => window.confirm(`Supprimer l'abonné ${a.email} ?`) && action(async () => { await appel(`/site/lettre/abonnes/${a.id}`, { method: 'DELETE' }); await charger(); });
  if (!etat) return <p className="text-sm text-slate-500">Chargement des abonnés…</p>;
  return (
    <div className="space-y-4 rounded-xl border border-slate-200 p-4" data-testid="hyper-lettre">
      {!etat.envoi_configure && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">L'envoi des e-mails n'est pas encore branché (clé Resend et adresse d'expédition dans Vercel). Les inscriptions sont bien enregistrées.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => action(async () => setApercu(await appel('/site/lettre/apercu')))}>Aperçu du message</Button>
        <input className={`${champ} max-w-[240px]`} type="email" placeholder="adresse pour un test" value={test} onChange={(e) => setTest(e.target.value)} />
        <Button type="button" variant="outline" size="sm" disabled={enCours || !test} onClick={() => action(async () => { await appel('/site/lettre/test', { method: 'POST', body: JSON.stringify({ email: test }) }); toast.success('Test envoyé.'); })}>Envoyer un test</Button>
        <Button type="button" size="sm" disabled={enCours || !etat.abonnes.length} onClick={() => window.confirm(`Envoyer la lettre maintenant à ${etat.abonnes.length} abonné(s) ?`) && action(async () => { const r = await appel('/site/lettre/envoyer', { method: 'POST' }); toast.success(`${r.envoyes} message(s) envoyé(s).`); await charger(); })}>Envoyer maintenant</Button>
      </div>
      {apercu && (
        <div>
          <div className="mb-1 flex items-center justify-between text-xs text-slate-500"><span>Sujet : {apercu.sujet}</span><button type="button" className="underline" onClick={() => setApercu(null)}>Fermer</button></div>
          <iframe title="Aperçu de la lettre" srcDoc={apercu.html} sandbox="" className="h-[520px] w-full rounded-lg border" />
        </div>
      )}
      <div>
        <p className="text-sm font-semibold text-slate-800">Abonnés <span className="font-normal text-slate-500">({etat.abonnes.length})</span></p>
        {!etat.abonnes.length ? <p className="mt-2 text-sm text-slate-500">Aucun abonné pour l'instant.</p> : (
          <ul className="mt-2 max-h-[320px] divide-y divide-slate-100 overflow-y-auto">
            {etat.abonnes.map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-2 text-sm">
                <div className="min-w-0 flex-1"><p className="font-medium text-slate-900">{a.prenom} · {a.email}</p><p className="text-xs text-slate-500">{[a.telephone, a.cree && new Date(a.cree).toLocaleDateString('fr-FR')].filter(Boolean).join(' · ')}</p></div>
                <Button type="button" variant="ghost" size="sm" className="text-red-600" onClick={() => supprimer(a)} aria-label="Supprimer"><Trash2 className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {!!etat.envois.length && (
        <div>
          <p className="text-sm font-semibold text-slate-800">Derniers envois</p>
          <ul className="mt-1 text-xs text-slate-600">{etat.envois.map((e) => <li key={e.id}>{new Date(e.le).toLocaleString('fr-FR')} · {e.envoyes} envoyé(s){e.erreurs ? `, ${e.erreurs} échec(s)` : ''}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

/** Fiches de la Matrice de compétence affichées sur « Nos compétences » : masquer ou supprimer. */
function FichesCompetences({ appel }) {
  const [fiches, setFiches] = useState(null);
  const [q, setQ] = useState('');
  const charger = () => appel('/site/competences').then(setFiches).catch((e) => toast.error(e.message));
  useEffect(() => { charger(); }, []);
  const visibilite = async (f) => {
    try { await appel(`/site/competences/${f.id}/visibilite`, { method: 'PUT', body: JSON.stringify({ visible: !f.visible }) }); setFiches((l) => l.map((x) => (x.id === f.id ? { ...x, visible: !f.visible } : x))); } catch (e) { toast.error(e.message); }
  };
  const supprimer = async (f) => {
    if (!window.confirm(`Supprimer définitivement la fiche de ${f.prenom} ${f.nom} ?`)) return;
    try { await appel(`/site/competences/${f.id}`, { method: 'DELETE' }); setFiches((l) => l.filter((x) => x.id !== f.id)); toast.success('Fiche supprimée.'); } catch (e) { toast.error(e.message); }
  };
  const t = q.trim().toLowerCase();
  const liste = (fiches || []).filter((f) => !t || `${f.prenom} ${f.nom} ${f.metier} ${f.ville}`.toLowerCase().includes(t));
  return (
    <div className="rounded-xl border border-slate-200 p-4" data-testid="hyper-fiches-competences">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-800">Fiches de l'annuaire {fiches && <span className="font-normal text-slate-500">({fiches.length})</span>}</p>
        <input className={`${champ} max-w-xs`} placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {!fiches ? <p className="mt-3 text-sm text-slate-500">Chargement…</p> : !liste.length ? <p className="mt-3 text-sm text-slate-500">Aucune fiche.</p> : (
        <ul className="mt-3 max-h-[420px] divide-y divide-slate-100 overflow-y-auto">
          {liste.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <p className={`font-medium ${f.visible ? 'text-slate-900' : 'text-slate-400 line-through'}`}>{f.prenom} {f.nom}</p>
                <p className="text-xs text-slate-500">{[f.metier, f.domaine, f.ville, f.source === 'stars' ? 'via STARS' : null].filter(Boolean).join(' · ')}</p>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600"><Switch checked={!!f.visible} onCheckedChange={() => visibilite(f)} />Visible</label>
              <Button type="button" variant="ghost" size="sm" className="text-red-600" onClick={() => supprimer(f)} aria-label="Supprimer"><Trash2 className="h-4 w-4" /></Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function SiteEditeur({ appel }) {
  const [c, setC] = useState(null);
  const [modifie, setModifie] = useState(false);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => { appel('/site').then((d) => setC(d.contenu)).catch((e) => toast.error(e.message)); }, [appel]);

  if (!c) return <div className="h-64 animate-pulse rounded-2xl bg-white" />;

  const maj = (chemin, v) => {
    setModifie(true);
    setC((ancien) => {
      const n = structuredClone(ancien);
      const cles = chemin.split('.');
      let o = n;
      cles.slice(0, -1).forEach((k) => { o[k] = o[k] ?? {}; o = o[k]; });
      o[cles[cles.length - 1]] = v;
      return n;
    });
  };
  const majListe = (cle, f) => { setModifie(true); setC((a) => ({ ...a, [cle]: f([...(a[cle] || [])]) })); };
  const deplacer = (cle) => (i, d) => majListe(cle, (l) => { [l[i], l[i + d]] = [l[i + d], l[i]]; return l; });
  const supprimer = (cle) => (i) => { if (window.confirm('Supprimer cet élément ?')) majListe(cle, (l) => l.filter((_, j) => j !== i)); };
  const majElem = (cle, i, k, v) => majListe(cle, (l) => { l[i] = { ...l[i], [k]: v }; return l; });

  const majPage = (cle) => (k, v) => maj(`pages.${cle}.${k}`, v);

  const enregistrer = async () => {
    setEnCours(true);
    try { const d = await appel('/site', { method: 'PUT', body: JSON.stringify({ contenu: c }) }); setC(d.contenu); setModifie(false); toast.success('Site enregistré. Il est en ligne d\'ici une minute.'); } catch (e) { toast.error(e.message); } finally { setEnCours(false); }
  };
  const reinitialiser = async () => {
    if (!window.confirm('Revenir au contenu d\'origine du site ? Vos modifications de textes et d\'images seront perdues.')) return;
    try { const d = await appel('/site/reinitialiser', { method: 'POST' }); setC(d.contenu); setModifie(false); toast.success('Contenu d\'origine rétabli.'); } catch (e) { toast.error(e.message); }
  };
  const localiser = async (adresse, applique) => {
    try { applique(await geocoder(adresse)); toast.success('Position trouvée.'); } catch (e) { toast.error(e.message); }
  };

  return (
    <div className="space-y-4 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">Le site public de l'église, visible sans connexion. Modifiez les textes et les images, puis enregistrez.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild><a href="/site" target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-1.5 h-4 w-4" />Voir le site</a></Button>
          <Button variant="outline" onClick={reinitialiser}><RotateCcw className="mr-1.5 h-4 w-4" />Contenu d'origine</Button>
        </div>
      </div>

      <Bloc titre="Général et bandeau" description="Le nom de l'église et la grande photo en haut de la page.">
        <div className="grid gap-4 md:grid-cols-[1fr_280px]">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Champ label="Nom de l'église"><input className={champ} value={c.nom || ''} onChange={(e) => maj('nom', e.target.value)} /></Champ>
              <Champ label="Nom court"><input className={champ} value={c.nom_court || ''} onChange={(e) => maj('nom_court', e.target.value)} /></Champ>
            </div>
            <Champ label="Titre du bandeau"><input className={champ} value={c.hero?.titre || ''} onChange={(e) => maj('hero.titre', e.target.value)} /></Champ>
            <Champ label="Phrase sous le titre"><textarea className={zone} value={c.hero?.sous_titre || ''} onChange={(e) => maj('hero.sous_titre', e.target.value)} /></Champ>
            <Champ label="Texte du bouton"><input className={champ} value={c.hero?.bouton || ''} onChange={(e) => maj('hero.bouton', e.target.value)} /></Champ>
          </div>
          <div className="space-y-4">
            <Champ label="Changement de photo (secondes)"><input className={champ} type="number" min={3} max={20} value={c.hero?.intervalle ?? 5} onChange={(e) => maj('hero.intervalle', Number(e.target.value) || 5)} /></Champ>
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-medium text-slate-600">Photos du carrousel</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(c.hero?.images || []).map((g, i, l) => (
              <div key={`${g}-${i}`} className="space-y-1">
                <ChampImage label={`Photo ${i + 1}`} valeur={g} appel={appel} onChange={(v) => maj('hero.images', l.map((x, j) => (j === i ? v : x)))} />
                <Ordre i={i} n={l.length} onMove={(a, d) => { const n = [...l]; [n[a], n[a + d]] = [n[a + d], n[a]]; maj('hero.images', n); }}
                  onSuppr={(a) => { if (window.confirm('Retirer cette photo ?')) maj('hero.images', l.filter((_, j) => j !== a)); }} />
              </div>
            ))}
          </div>
          <Button type="button" variant="outline" className="mt-3" onClick={() => maj('hero.images', [...(c.hero?.images || []), ''])}><Plus className="mr-1.5 h-4 w-4" />Ajouter une photo</Button>
        </div>
      </Bloc>

      <Bloc titre="Prochain direct" description="Le décompte affiché tout en haut du site. Pendant le direct, il devient « En direct » avec le lien.">
        <label className="flex items-center gap-2 text-sm"><Switch checked={c.direct?.actif !== false} onCheckedChange={(v) => maj('direct.actif', v)} />Afficher le décompte</label>
        <div className="grid gap-4 sm:grid-cols-3">
          <Champ label="Nom de la chaîne"><input className={champ} value={c.direct?.libelle || ''} onChange={(e) => maj('direct.libelle', e.target.value)} /></Champ>
          <Champ label="Lien de la chaîne YouTube" className="sm:col-span-2" aide="Par exemple https://www.youtube.com/@votrechaine/live"><input className={champ} value={c.direct?.lien || ''} onChange={(e) => maj('direct.lien', e.target.value)} /></Champ>
          <Champ label="Durée d'un direct (minutes)"><input className={champ} type="number" min={15} value={c.direct?.duree_minutes ?? 120} onChange={(e) => maj('direct.duree_minutes', Number(e.target.value) || 120)} /></Champ>
        </div>
        <ListeEditeur items={c.direct?.creneaux} onChange={(v) => maj('direct.creneaux', v)} ajouter="Ajouter un créneau" nouveau={{ jour: 'dimanche', heure: '09:00' }}
          champs={[{ k: 'jour', label: 'Jour', options: JOURS }, { k: 'heure', label: 'Heure (Paris)', type: 'time' }]} />
      </Bloc>

      <Bloc titre="Pères spirituels et bergers" description="Photo et description, en alternance gauche-droite. Le « groupe » sert de titre de section.">
        <ListeEditeur items={c.leaders} onChange={(v) => maj('leaders', v)} appel={appel} ajouter="Ajouter un couple" image={{ k: 'image', label: 'Photo' }}
          nouveau={{ groupe: 'Nos bergers en BFC', noms: '', role: '', description: '', image: '' }}
          champs={[{ k: 'groupe', label: 'Groupe (titre de section)' }, { k: 'noms', label: 'Noms' }, { k: 'role', label: 'Rôle' }, { k: 'description', label: 'Description', type: 'zone', haut: true }]} />
      </Bloc>

      <Bloc titre="Vision" description="Ajoutez une image si votre vision est sous forme d'affiche.">
        <div className="grid gap-4 md:grid-cols-[1fr_280px]">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Champ label="Petit titre"><input className={champ} value={c.vision?.sur || ''} onChange={(e) => maj('vision.sur', e.target.value)} /></Champ>
              <Champ label="Titre"><input className={champ} value={c.vision?.titre || ''} onChange={(e) => maj('vision.titre', e.target.value)} /></Champ>
            </div>
            <Champ label="La vision"><textarea className={`${zone} min-h-[120px]`} value={c.vision?.texte || ''} onChange={(e) => maj('vision.texte', e.target.value)} /></Champ>
            <Champ label="Phrase avant la liste" aide="Par exemple « Impact Centre Chrétien, c'est un centre de »"><input className={champ} value={c.vision?.intro || ''} onChange={(e) => maj('vision.intro', e.target.value)} /></Champ>
          </div>
          <div className="space-y-2">
            <ChampImage label="Image de la vision (facultative)" format="aspect-[4/3]" valeur={c.vision?.image} onChange={(v) => maj('vision.image', v)} appel={appel} />
            {c.vision?.image && <Button type="button" variant="ghost" size="sm" className="w-full text-red-600" onClick={() => maj('vision.image', '')}>Retirer l'image</Button>}
          </div>
        </div>
        <ListeEditeur items={c.vision?.points} onChange={(v) => maj('vision.points', v)} ajouter="Ajouter un point" nouveau={{ titre: '', texte: '' }}
          champs={[{ k: 'titre', label: 'Titre', large: true }, { k: 'texte', label: 'Texte', type: 'zone' }]} />
      </Bloc>

      <Bloc titre="Familles de disciples : accueil, rendez-vous et lettre" description="Le haut de la page Familles de disciples. Les rendez-vous de la semaine viennent du « Programme » (plus bas).">
        {(() => {
          const p = c.pages?.fdd || {};
          const m = majPage('fdd');
          const l = p.lettre || {};
          const ml = (k, v) => m('lettre', { ...l, [k]: v });
          const sante = p.sante || {};
          const ms = (k, v) => m('sante', { ...sante, [k]: v });
          return (
            <div className="space-y-6">
              <div>
                <p className="mb-2 text-sm font-semibold text-slate-800">Diaporama</p>
                <ListeEditeur items={p.diapos} onChange={(v) => m('diapos', v)} ajouter="Ajouter une diapositive" appel={appel}
                  nouveau={{ titre: '', texte: '', bouton: 'Voir les rendez-vous', cible: '#chaque-semaine', image: '' }}
                  image={{ k: 'image', label: 'Photo', format: 'aspect-[3/2]' }}
                  champs={[{ k: 'titre', label: 'Titre', large: true }, { k: 'texte', label: 'Texte', large: true }, { k: 'bouton', label: 'Bouton' },
                    { k: 'cible', label: 'Le bouton mène à', options: [['#chaque-semaine', 'Rendez-vous'], ['#lettre', 'Lettre d’encouragement'], ['#rejoindre', 'Rejoindre une famille']] }]} />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div><p className="mb-2 text-sm font-semibold text-slate-800">Badges sous le diaporama</p><ListeTextes items={p.badges} onChange={(v) => m('badges', v)} ajouter="Ajouter un badge" /></div>
                <div className="space-y-3">
                  <Champ label="Titre « Chaque semaine »"><input className={champ} value={p.semaine_titre || ''} onChange={(e) => m('semaine_titre', e.target.value)} /></Champ>
                  <Champ label="Texte"><textarea className={zone} value={p.semaine_texte || ''} onChange={(e) => m('semaine_texte', e.target.value)} /></Champ>
                </div>
              </div>
              <div className="space-y-3 rounded-xl bg-slate-50 p-3">
                <p className="text-sm font-semibold text-slate-800">Santé d'abord (numéros d'urgence)</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Champ label="Titre"><input className={champ} value={sante.titre || ''} onChange={(e) => ms('titre', e.target.value)} /></Champ>
                  <Champ label="Note"><input className={champ} value={sante.note || ''} onChange={(e) => ms('note', e.target.value)} /></Champ>
                </div>
                <Champ label="Texte"><textarea className={zone} value={sante.texte || ''} onChange={(e) => ms('texte', e.target.value)} /></Champ>
                <ListeEditeur items={sante.numeros} onChange={(v) => ms('numeros', v)} ajouter="Ajouter un numéro" nouveau={{ numero: '', libelle: '' }}
                  champs={[{ k: 'numero', label: 'Numéro' }, { k: 'libelle', label: 'Libellé' }]} />
              </div>
              <div className="space-y-3">
                <Champ label="Titre « Notre façon de vous accueillir »"><input className={champ} value={p.accueil_titre || ''} onChange={(e) => m('accueil_titre', e.target.value)} /></Champ>
                <ListeEditeur items={p.accueil} onChange={(v) => m('accueil', v)} ajouter="Ajouter un point" nouveau={{ titre: '', texte: '' }}
                  champs={[{ k: 'titre', label: 'Titre', large: true }, { k: 'texte', label: 'Texte', type: 'zone' }]} />
              </div>
              <div className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3">
                <p className="text-sm font-semibold text-slate-800">Lettre d'encouragement (e-mail chaque semaine)</p>
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 text-sm"><Switch checked={!!l.actif} onCheckedChange={(v) => ml('actif', v)} />Envoi automatique activé</label>
                  <label className="flex items-center gap-2 text-sm">Jour d'envoi
                    <select className={`${champ} w-36`} value={l.jour ?? 0} onChange={(e) => ml('jour', Number(e.target.value))}>
                      {['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'].map((j, i) => <option key={j} value={i}>{j}</option>)}
                    </select> <span className="text-xs text-slate-500">vers 7 h 30</span>
                  </label>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Champ label="Titre de la section"><input className={champ} value={l.titre || ''} onChange={(e) => ml('titre', e.target.value)} /></Champ>
                  <Champ label="Sujet de l'e-mail"><input className={champ} value={l.sujet || ''} onChange={(e) => ml('sujet', e.target.value)} /></Champ>
                </div>
                <Champ label="Texte"><textarea className={zone} value={l.texte || ''} onChange={(e) => ml('texte', e.target.value)} /></Champ>
                <div className="grid gap-3 md:grid-cols-2">
                  <div><p className="mb-2 text-xs font-medium text-slate-600">Points rassurants</p><ListeTextes items={l.avantages} onChange={(v) => ml('avantages', v)} ajouter="Ajouter" /></div>
                  <div className="space-y-3">
                    <Champ label="Phrase en haut du formulaire"><input className={champ} value={l.formulaire || ''} onChange={(e) => ml('formulaire', e.target.value)} /></Champ>
                    <Champ label="Mention sous le formulaire"><textarea className={zone} value={l.mention || ''} onChange={(e) => ml('mention', e.target.value)} /></Champ>
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-xs font-medium text-slate-600">Messages d'encouragement (un par semaine, à tour de rôle)</p>
                  <ListeEditeur items={l.encouragements} onChange={(v) => ml('encouragements', v)} ajouter="Ajouter un message" nouveau={{ titre: '', texte: '' }}
                    champs={[{ k: 'titre', label: 'Titre', large: true }, { k: 'texte', label: 'Message', type: 'zone', haut: true }]} />
                </div>
                <LettreAbonnes appel={appel} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Champ label="« La porte est ouverte » : titre"><input className={champ} value={p.porte_titre || ''} onChange={(e) => m('porte_titre', e.target.value)} /></Champ>
                <Champ label="Texte"><input className={champ} value={p.porte_texte || ''} onChange={(e) => m('porte_texte', e.target.value)} /></Champ>
                <Champ label="Accès (tram, bus…)"><input className={champ} value={p.acces || ''} onChange={(e) => m('acces', e.target.value)} placeholder="ex. Tram T1 : arrêt …" /></Champ>
                <Champ label="E-mail de contact"><input className={champ} value={p.email || ''} onChange={(e) => m('email', e.target.value)} /></Champ>
              </div>
            </div>
          );
        })()}
      </Bloc>

      {[['fdd', 'Familles de disciples : rejoindre une famille', '/site/familles-de-disciples'], ['fi', "Page Familles d'Impact", '/site/familles-impact'], ['stars', 'Page STARS', '/site/stars'], ['competences', 'Page Nos compétences (Matrice)', '/site/competences']].map(([cle, titre, chemin]) => {
        const p = c.pages?.[cle] || {};
        const m = majPage(cle);
        return (
          <Bloc key={cle} titre={titre} description={cle === 'fi' ? 'La carte des FI est tirée de l\'application (FI qui ont une position et leurs photos).' : undefined}>
            <CodeQR chemin={chemin} nom={cle} />
            <div className="grid gap-4 md:grid-cols-[1fr_280px]">
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Champ label="Titre"><input className={champ} value={p.titre || ''} onChange={(e) => m('titre', e.target.value)} /></Champ>
                  <Champ label="Petit titre"><input className={champ} value={p.sur || ''} onChange={(e) => m('sur', e.target.value)} /></Champ>
                </div>
                <Champ label="Accroche"><textarea className={zone} value={p.accroche || ''} onChange={(e) => m('accroche', e.target.value)} /></Champ>
                <Champ label="Présentation"><textarea className={`${zone} min-h-[140px]`} value={p.texte || ''} onChange={(e) => m('texte', e.target.value)} /></Champ>
                {cle !== 'competences' && <div className="grid gap-4 sm:grid-cols-[120px_1fr]">
                  <Champ label="Chiffre clé"><input className={champ} value={p.chiffre || ''} onChange={(e) => m('chiffre', e.target.value)} placeholder="ex. 5" /></Champ>
                  <Champ label="Libellé du chiffre"><input className={champ} value={p.chiffre_libelle || ''} onChange={(e) => m('chiffre_libelle', e.target.value)} /></Champ>
                </div>}
              </div>
              <div className="space-y-3">
                <ChampImage label={cle === 'fdd' ? 'Photo (aperçu du menu)' : 'Photo du bandeau'} valeur={p.image} onChange={(v) => m('image', v)} appel={appel} />
                {cle !== 'fdd' && <label className="flex items-center gap-2 text-sm"><Switch checked={!!p.noir_blanc} onCheckedChange={(v) => m('noir_blanc', v)} />Photo en noir et blanc</label>}
              </div>
            </div>
            <ListeEditeur items={p.points} onChange={(v) => m('points', v)} ajouter="Ajouter un point" nouveau={{ titre: '', texte: '' }}
              champs={[{ k: 'titre', label: 'Titre', large: true }, { k: 'texte', label: 'Texte', type: 'zone' }]} />
            {cle === 'fi' && (
              <label className="flex items-start gap-2 text-sm"><Switch checked={p.details_complets !== false} onCheckedChange={(v) => m('details_complets', v)} />
                <span>Carte détaillée : position exacte des maisons, adresse, photos et pilotes avec leur téléphone (comme « Trouver ma FI »). Sinon, position approximative sans adresse.</span></label>
            )}
            {cle === 'stars' && <EditeurServir s={p.servir || {}} onChange={(k, v) => m('servir', { ...(p.servir || {}), [k]: v })} appel={appel} />}
            {!['fi', 'competences', 'fdd'].includes(cle) && (
              <div>
                <p className="mb-2 text-xs font-medium text-slate-600">Photos de la page</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {(p.galerie || []).map((g, i, l) => (
                    <div key={`${g}-${i}`} className="space-y-1">
                      <ChampImage label={`Photo ${i + 1}`} valeur={g} appel={appel} format="aspect-[4/3]" onChange={(v) => m('galerie', l.map((x, j) => (j === i ? v : x)))} />
                      <Ordre i={i} n={l.length} onMove={(a, d) => { const n = [...l]; [n[a], n[a + d]] = [n[a + d], n[a]]; m('galerie', n); }}
                        onSuppr={(a) => { if (window.confirm('Retirer cette photo ?')) m('galerie', l.filter((_, j) => j !== a)); }} />
                    </div>
                  ))}
                </div>
                <Button type="button" variant="outline" className="mt-3" onClick={() => m('galerie', [...(p.galerie || []), ''])}><Plus className="mr-1.5 h-4 w-4" />Ajouter une photo</Button>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Champ label="Appel à l'action : titre"><input className={champ} value={p.cta_titre || ''} onChange={(e) => m('cta_titre', e.target.value)} /></Champ>
              <Champ label="Numéro à contacter"><input className={champ} value={p.telephone || ''} onChange={(e) => m('telephone', e.target.value)} /></Champ>
              <Champ label="Appel à l'action : texte" className="sm:col-span-2"><textarea className={zone} value={p.cta_texte || ''} onChange={(e) => m('cta_texte', e.target.value)} /></Champ>
            </div>
            {cle === 'competences' && <FichesCompetences appel={appel} />}
          </Bloc>
        );
      })}

      <Bloc titre="Nos formations" description="Une carte par formation. Sans lien, la carte s'affiche sans redirection.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Champ label="Titre"><input className={champ} value={c.formations?.titre || ''} onChange={(e) => maj('formations.titre', e.target.value)} /></Champ>
          <Champ label="Texte"><input className={champ} value={c.formations?.texte || ''} onChange={(e) => maj('formations.texte', e.target.value)} /></Champ>
        </div>
        <ListeEditeur items={c.formations?.liste} onChange={(v) => maj('formations.liste', v)} appel={appel} ajouter="Ajouter une formation"
          image={{ k: 'logo', label: 'Logo', format: 'aspect-square' }} nouveau={{ sigle: '', nom: '', description: '', lien: '', statut: 'disponible', logo: '' }}
          champs={[{ k: 'sigle', label: 'Sigle' }, { k: 'statut', label: 'Statut', options: [['disponible', 'Disponible'], ['bientot', 'À venir']] },
            { k: 'nom', label: 'Nom complet', large: true }, { k: 'lien', label: 'Lien (page d\'inscription)', large: true, placeholder: 'https://…' }, { k: 'description', label: 'Description', type: 'zone' }]} />
      </Bloc>

      <Bloc titre="Bienvenue">
        <div className="grid gap-4 md:grid-cols-[1fr_280px]">
          <div className="space-y-4">
            <Champ label="Titre"><input className={champ} value={c.bienvenue?.titre || ''} onChange={(e) => maj('bienvenue.titre', e.target.value)} /></Champ>
            <Champ label="Texte"><textarea className={`${zone} min-h-[140px]`} value={c.bienvenue?.texte || ''} onChange={(e) => maj('bienvenue.texte', e.target.value)} /></Champ>
          </div>
          <ChampImage label="Photo" valeur={c.bienvenue?.image} onChange={(v) => maj('bienvenue.image', v)} appel={appel} />
        </div>
      </Bloc>

      <Bloc titre="Programme de la semaine" description="Une carte par rendez-vous, avec son affiche.">
        <Champ label="Titre de la section"><input className={champ} value={c.programme_titre || ''} onChange={(e) => maj('programme_titre', e.target.value)} /></Champ>
        {(c.programme || []).map((p, i) => (
          <div key={p.id || i} className="grid gap-4 rounded-xl border bg-slate-50 p-3 md:grid-cols-[1fr_180px]">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="grid flex-1 gap-3 sm:grid-cols-[140px_1fr]">
                  <Champ label="Jour"><input className={champ} value={p.jour || ''} onChange={(e) => majElem('programme', i, 'jour', e.target.value)} /></Champ>
                  <Champ label="Titre"><input className={champ} value={p.titre || ''} onChange={(e) => majElem('programme', i, 'titre', e.target.value)} /></Champ>
                </div>
                <Ordre i={i} n={c.programme.length} onMove={deplacer('programme')} onSuppr={supprimer('programme')} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Champ label="Horaire"><input className={champ} value={p.horaire || ''} onChange={(e) => majElem('programme', i, 'horaire', e.target.value)} placeholder="ex. 19h30" /></Champ>
                <Champ label="Lieu"><input className={champ} value={p.lieu || ''} onChange={(e) => majElem('programme', i, 'lieu', e.target.value)} /></Champ>
              </div>
              <Champ label="Description"><textarea className={zone} value={p.description || ''} onChange={(e) => majElem('programme', i, 'description', e.target.value)} /></Champ>
            </div>
            <ChampImage label="Affiche" format="aspect-[4/5]" valeur={p.affiche} onChange={(v) => majElem('programme', i, 'affiche', v)} appel={appel} />
          </div>
        ))}
        <Button type="button" variant="outline" onClick={() => majListe('programme', (l) => [...l, { id: crypto.randomUUID().slice(0, 8), jour: '', titre: 'Nouveau rendez-vous' }])}><Plus className="mr-1.5 h-4 w-4" />Ajouter un rendez-vous</Button>
      </Bloc>

      <Bloc titre="La vie de l'église : enseignements et photos" description="Collez un lien YouTube : la miniature et votre titre s'affichent, la vidéo se lit sur le site. Sans lien, c'est une simple photo.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Champ label="Petit titre"><input className={champ} value={c.vie?.sur || ''} onChange={(e) => maj('vie.sur', e.target.value)} /></Champ>
          <Champ label="Titre de la section"><input className={champ} value={c.vie?.titre || ''} onChange={(e) => maj('vie.titre', e.target.value)} /></Champ>
          <Champ label="Texte (facultatif)" className="sm:col-span-2"><textarea className={zone} value={c.vie?.texte || ''} onChange={(e) => maj('vie.texte', e.target.value)} /></Champ>
        </div>
        <ElementsVie items={c.vie?.elements?.length ? c.vie.elements : (c.galerie || []).filter(Boolean).map((image, i) => ({ id: `g${i}`, image, titre: '', lien: '' }))}
          onChange={(v) => maj('vie.elements', v)} appel={appel} />
      </Bloc>

      <Bloc titre="Petits titres de la page d'accueil" description="Les mots au-dessus des titres de section et le texte de certains boutons.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[['bouton_rejoindre', 'Bandeau : 2e bouton'], ['bienvenue_sur', 'Bienvenue : petit titre'], ['programme_sur', 'Programme : petit titre'],
            ['evenements_sur', 'Événements : petit titre'], ['evenements_bouton', 'Événements : bouton'], ['extensions_sur', 'Extensions : petit titre'],
            ['contact_sur', 'Contact : petit titre'], ['contact_titre', 'Contact : titre']].map(([k, l]) => (
            <Champ key={k} label={l}><input className={champ} value={c.libelles?.[k] ?? ''} onChange={(e) => maj(`libelles.${k}`, e.target.value)} /></Champ>
          ))}
        </div>
      </Bloc>

      <div className="grid gap-4 lg:grid-cols-2">
        <Bloc titre="Événements (My Events Church)" description="Les 3 prochains événements publiés s'affichent si l'église est couplée.">
          <Champ label="Titre"><input className={champ} value={c.evenements?.titre || ''} onChange={(e) => maj('evenements.titre', e.target.value)} /></Champ>
          <Champ label="Texte"><textarea className={zone} value={c.evenements?.texte || ''} onChange={(e) => maj('evenements.texte', e.target.value)} /></Champ>
          <Champ label="Lien"><input className={champ} value={c.evenements?.lien || ''} onChange={(e) => maj('evenements.lien', e.target.value)} /></Champ>
        </Bloc>
        <Bloc titre="Faire un don">
          <Champ label="Titre"><input className={champ} value={c.don?.titre || ''} onChange={(e) => maj('don.titre', e.target.value)} /></Champ>
          <Champ label="Texte"><textarea className={zone} value={c.don?.texte || ''} onChange={(e) => maj('don.texte', e.target.value)} /></Champ>
          <Champ label="Lien de la page de dons"><input className={champ} value={c.don?.lien || ''} onChange={(e) => maj('don.lien', e.target.value)} /></Champ>
        </Bloc>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Bloc titre="Contact et carte">
          <Champ label="Adresse"><input className={champ} value={c.contact?.adresse || ''} onChange={(e) => maj('contact.adresse', e.target.value)} /></Champ>
          <Champ label="Téléphones" aide="Séparés par une virgule."><input className={champ} value={(c.contact?.telephones || []).join(', ')} onChange={(e) => maj('contact.telephones', e.target.value.split(',').map((t) => t.trim()))} /></Champ>
          <Champ label="E-mail"><input className={champ} type="email" value={c.contact?.email || ''} onChange={(e) => maj('contact.email', e.target.value)} /></Champ>
          <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
            <Champ label="Latitude"><input className={champ} inputMode="decimal" value={c.contact?.lat ?? ''} onChange={(e) => maj('contact.lat', e.target.value === '' ? null : Number(e.target.value))} /></Champ>
            <Champ label="Longitude"><input className={champ} inputMode="decimal" value={c.contact?.lng ?? ''} onChange={(e) => maj('contact.lng', e.target.value === '' ? null : Number(e.target.value))} /></Champ>
            <Button type="button" variant="outline" onClick={() => localiser(c.contact?.adresse || '', ({ lat, lng }) => { maj('contact.lat', lat); maj('contact.lng', lng); })}><LocateFixed className="mr-1.5 h-4 w-4" />Localiser</Button>
          </div>
        </Bloc>
        <Bloc titre="Réseaux sociaux" description="Laissez vide pour masquer.">
          {[['instagram', 'Instagram'], ['facebook', 'Facebook'], ['youtube', 'YouTube']].map(([k, l]) => (
            <Champ key={k} label={l}><input className={champ} value={c.reseaux?.[k] || ''} onChange={(e) => maj(`reseaux.${k}`, e.target.value)} placeholder="https://…" /></Champ>
          ))}
        </Bloc>
      </div>

      <Bloc titre="Nos extensions" description="Les églises extensions, affichées en liste avec la carte.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Champ label="Titre de la page"><input className={champ} value={c.expansions_titre || ''} onChange={(e) => maj('expansions_titre', e.target.value)} /></Champ>
          <Champ label="Texte d'introduction"><input className={champ} value={c.expansions_texte || ''} onChange={(e) => maj('expansions_texte', e.target.value)} /></Champ>
        </div>
        {(c.expansions || []).map((e, i) => (
          <div key={e.id || i} className="grid gap-4 rounded-xl border bg-slate-50 p-3 md:grid-cols-[1fr_200px]">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="grid flex-1 gap-3 sm:grid-cols-[1fr_180px]">
                  <Champ label="Nom de l'église"><input className={champ} value={e.nom || ''} onChange={(ev) => majElem('expansions', i, 'nom', ev.target.value)} /></Champ>
                  <Champ label="Ville"><input className={champ} value={e.ville || ''} onChange={(ev) => majElem('expansions', i, 'ville', ev.target.value)} /></Champ>
                </div>
                <Ordre i={i} n={c.expansions.length} onMove={deplacer('expansions')} onSuppr={supprimer('expansions')} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Champ label="Téléphone à contacter"><input className={champ} value={e.telephone || ''} onChange={(ev) => majElem('expansions', i, 'telephone', ev.target.value)} /></Champ>
                <Champ label="Responsable"><input className={champ} value={e.responsable || ''} onChange={(ev) => majElem('expansions', i, 'responsable', ev.target.value)} /></Champ>
              </div>
              <Champ label="Horaires"><input className={champ} value={e.horaires || ''} onChange={(ev) => majElem('expansions', i, 'horaires', ev.target.value)} placeholder="ex. Culte le dimanche à 10h" /></Champ>
              <Champ label="Description"><textarea className={zone} value={e.description || ''} onChange={(ev) => majElem('expansions', i, 'description', ev.target.value)} /></Champ>
              <Champ label="Adresse"><input className={champ} value={e.adresse || ''} onChange={(ev) => majElem('expansions', i, 'adresse', ev.target.value)} /></Champ>
              <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                <Champ label="Latitude"><input className={champ} inputMode="decimal" value={e.lat ?? ''} onChange={(ev) => majElem('expansions', i, 'lat', ev.target.value === '' ? null : Number(ev.target.value))} /></Champ>
                <Champ label="Longitude"><input className={champ} inputMode="decimal" value={e.lng ?? ''} onChange={(ev) => majElem('expansions', i, 'lng', ev.target.value === '' ? null : Number(ev.target.value))} /></Champ>
                <Button type="button" variant="outline" onClick={() => localiser(`${e.adresse || ''} ${e.ville || ''}`.trim(), ({ lat, lng }) => majListe('expansions', (l) => { l[i] = { ...l[i], lat, lng }; return l; }))}><LocateFixed className="mr-1.5 h-4 w-4" />Localiser</Button>
              </div>
              <label className="flex items-center gap-2 text-sm"><Switch checked={e.actif !== false} onCheckedChange={(v) => majElem('expansions', i, 'actif', v)} />Visible sur le site</label>
            </div>
            <ChampImage label="Affiche" format="aspect-[4/5]" valeur={e.affiche} onChange={(v) => majElem('expansions', i, 'affiche', v)} appel={appel} />
          </div>
        ))}
        <Button type="button" variant="outline" onClick={() => majListe('expansions', (l) => [...l, { id: crypto.randomUUID().replace(/-/g, '').slice(0, 12), nom: 'Impact Centre Chrétien ', ville: '', actif: true }])}><Plus className="mr-1.5 h-4 w-4" />Ajouter une expansion</Button>
      </Bloc>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <p className="text-sm text-slate-600">{modifie ? 'Modifications non enregistrées.' : 'Tout est enregistré.'}</p>
          <Button onClick={enregistrer} disabled={!modifie || enCours} data-testid="site-enregistrer"><Save className="mr-1.5 h-4 w-4" />{enCours ? 'Enregistrement…' : 'Enregistrer'}</Button>
        </div>
      </div>
    </div>
  );
}
