import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, FileArchive, Loader2, RefreshCw, UploadCloud, X, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import AppShell from '../components/AppShell';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Progress } from '../components/ui/progress';

const API = `${import.meta.env.VITE_BACKEND_URL || ''}/api`;
const authHeaders = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token') || ''}` });

const taille = (n) => {
  if (!n && n !== 0) return '—';
  const u = ['o', 'Ko', 'Mo', 'Go'];
  let i = 0; let x = n;
  while (x >= 1024 && i < u.length - 1) { x /= 1024; i += 1; }
  return `${x.toFixed(i ? 1 : 0).replace('.', ',')} ${u[i]}`;
};

async function api(path, options = {}) {
  const r = await fetch(`${API}${path}`, { ...options, headers: authHeaders() });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.detail || `Erreur ${r.status}`);
  return d;
}

/** Envoie un morceau directement au stockage (URL signée), avec suivi de progression. */
function envoyerMorceau(url, blob, onProgress, signal) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Stockage : ${xhr.status} ${xhr.responseText.slice(0, 120)}`)));
    xhr.onerror = () => reject(new Error('Coupure réseau'));
    signal.addEventListener('abort', () => { xhr.abort(); reject(new Error('Envoi annulé')); });
    xhr.send(blob);
  });
}

export default function ImportFichiersPage() {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [drag, setDrag] = useState(false);
  const [etat, setEtat] = useState('pret'); // pret | envoi | fini | erreur
  const [envoye, setEnvoye] = useState(0);
  const [message, setMessage] = useState('');
  const [historique, setHistorique] = useState([]);
  const abortRef = useRef(null);
  const inputRef = useRef(null);

  const charger = useCallback(() => {
    api('/imports').then(setHistorique).catch(() => {});
  }, []);
  useEffect(() => { charger(); }, [charger]);

  // Empêche de fermer l'onglet pendant l'envoi
  useEffect(() => {
    if (etat !== 'envoi') return undefined;
    const h = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [etat]);

  const reset = () => { setFile(null); setEtat('pret'); setEnvoye(0); setMessage(''); };

  const demarrer = async () => {
    if (!file) return;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setEtat('envoi'); setEnvoye(0); setMessage('Préparation…');
    try {
      const imp = await api('/imports/demarrer', { method: 'POST', body: JSON.stringify({ nom: file.name, taille: file.size, type: file.type || null }) });
      const size = imp.taille_morceau;
      let fait = 0;
      for (let i = 0; i < imp.morceaux; i += 1) {
        const blob = file.slice(i * size, Math.min(file.size, (i + 1) * size));
        setMessage(`Morceau ${i + 1} sur ${imp.morceaux}`);
        let essai = 0;
        for (;;) {
          try {
            const { url } = await api(`/imports/${imp.id}/morceau/${i}`, { method: 'POST' });
            await envoyerMorceau(url, blob, (n) => setEnvoye(fait + n), ctrl.signal);
            break;
          } catch (e) {
            essai += 1;
            if (ctrl.signal.aborted || essai >= 4) throw e;
            setMessage(`Morceau ${i + 1} : nouvel essai (${essai}/3)…`);
            await new Promise((r) => setTimeout(r, 1500 * essai));
          }
        }
        fait += blob.size;
        setEnvoye(fait);
      }
      setMessage('Vérification…');
      await api(`/imports/${imp.id}/terminer`, { method: 'POST' });
      setEtat('fini'); setMessage('Fichier reçu en entier.');
      toast.success('Fichier envoyé');
      charger();
    } catch (e) {
      setEtat('erreur'); setMessage(e.message || 'Envoi interrompu');
      charger();
    }
  };

  const pct = file ? Math.round((envoye / file.size) * 100) : 0;

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Import de fichiers</h1>
            <p className="mt-1 text-sm text-muted-foreground">Envoyez l'export de l'ancienne application ou toute archive, quelle que soit sa taille.</p>
          </div>
          <button type="button" onClick={() => { reset(); setOpen(true); }}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            <UploadCloud className="h-4 w-4" />Envoyer un fichier
          </button>
        </div>

        <section className="rounded-lg border bg-card">
          <header className="flex items-center justify-between border-b px-4 py-3">
            <h2 className="text-sm font-semibold">Fichiers reçus</h2>
            <button type="button" onClick={charger} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted" aria-label="Actualiser"><RefreshCw className="h-4 w-4" /></button>
          </header>
          {historique.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">Aucun fichier pour l'instant.</p>
          ) : (
            <ul className="divide-y">
              {historique.map((h) => (
                <li key={h.id} className="flex items-center gap-3 px-4 py-3">
                  <FileArchive className="h-5 w-5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{h.nom}</p>
                    <p className="text-xs text-muted-foreground">{taille(h.taille)} · {new Date(h.created_at).toLocaleString('fr-FR')}{h.par ? ` · ${h.par}` : ''}</p>
                  </div>
                  {h.statut === 'recu'
                    ? <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700"><CheckCircle2 className="h-4 w-4" />Reçu</span>
                    : <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700"><AlertTriangle className="h-4 w-4" />{h.statut === 'en_cours' ? 'Interrompu' : 'Incomplet'}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Dialog open={open} onOpenChange={(o) => { if (etat !== 'envoi') setOpen(o); }}>
        <DialogContent className="sm:max-w-lg" onInteractOutside={(e) => etat === 'envoi' && e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Envoyer un fichier</DialogTitle>
            <DialogDescription>Aucune limite de taille : le fichier est envoyé en morceaux de 20 Mo, avec reprise automatique en cas de coupure.</DialogDescription>
          </DialogHeader>

          {etat === 'pret' && (
            <>
              <button type="button" onClick={() => inputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]); }}
                className={`flex w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-10 text-center transition ${drag ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/40'}`}>
                <UploadCloud className="h-8 w-8 text-primary" />
                {file ? (
                  <span className="text-sm"><b>{file.name}</b><br /><span className="text-muted-foreground">{taille(file.size)}</span></span>
                ) : (
                  <span className="text-sm text-muted-foreground">Touchez pour choisir un fichier<br />ou glissez-le ici (zip, json…)</span>
                )}
              </button>
              <input ref={inputRef} type="file" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-md border px-4 text-sm hover:bg-muted">Annuler</button>
                <button type="button" disabled={!file} onClick={demarrer}
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                  <UploadCloud className="h-4 w-4" />Envoyer
                </button>
              </div>
            </>
          )}

          {etat !== 'pret' && file && (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <FileArchive className="h-6 w-6 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{file.name}</p>
                  <p className="text-xs text-muted-foreground">{taille(envoye)} sur {taille(file.size)}</p>
                </div>
                <span className="text-sm font-semibold tabular-nums">{pct} %</span>
              </div>
              <Progress value={pct} />
              <p className={`flex items-center gap-2 text-sm ${etat === 'erreur' ? 'text-red-700' : etat === 'fini' ? 'text-emerald-700' : 'text-muted-foreground'}`}>
                {etat === 'envoi' && <Loader2 className="h-4 w-4 animate-spin" />}
                {etat === 'fini' && <CheckCircle2 className="h-4 w-4" />}
                {etat === 'erreur' && <AlertTriangle className="h-4 w-4" />}
                {message}
              </p>
              {etat === 'envoi' && <p className="text-xs text-muted-foreground">Gardez cette page ouverte jusqu'à la fin de l'envoi.</p>}
              <div className="flex justify-end gap-2">
                {etat === 'envoi' && (
                  <button type="button" onClick={() => abortRef.current?.abort()} className="inline-flex h-10 items-center gap-2 rounded-md border px-4 text-sm hover:bg-muted"><X className="h-4 w-4" />Annuler</button>
                )}
                {etat === 'erreur' && (
                  <button type="button" onClick={demarrer} className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"><RefreshCw className="h-4 w-4" />Recommencer</button>
                )}
                {etat !== 'envoi' && (
                  <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-md border px-4 text-sm hover:bg-muted">Fermer</button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
