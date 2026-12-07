import React, { useEffect, useState } from 'react';
import { Pencil, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from './ui/dialog';
import { getGateToken } from '../lib/session';

export const DEFAULT_BANDEAU = [
  '2026, Année du Discipolat',
  'Objectif **1000** disciples affermis du Christ en Bourgogne-Franche-Comté',
  'La BFC pour Christ',
];

/** « Objectif **1000** disciples » → le texte entre ** est mis en valeur. */
function Message({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, i) => (
    part.startsWith('**') && part.endsWith('**')
      ? <span key={i} className="font-semibold text-amber-300">{part.slice(2, -2)}</span>
      : <React.Fragment key={i}>{part}</React.Fragment>
  ));
}

/** Bandeau défilant du haut de l'accueil ; le super administrateur peut en modifier le texte. */
export default function BandeauDefilant({ canEdit = false }) {
  const [messages, setMessages] = useState(DEFAULT_BANDEAU);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch('/api/settings/bandeau', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (alive && d?.messages?.length) setMessages(d.messages); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const edit = () => { setDraft(messages.join('\n')); setOpen(true); };

  const save = async () => {
    const lines = draft.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) { toast.error('Écrivez au moins un message.'); return; }
    setSaving(true);
    try {
      const r = await fetch('/api/settings/bandeau', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getGateToken() || ''}` },
        body: JSON.stringify({ messages: lines }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { toast.error(d.detail || "L'enregistrement a échoué."); return; }
      setMessages(d.messages);
      setOpen(false);
      toast.success('Bandeau mis à jour');
    } catch {
      toast.error('Connexion impossible. Vérifiez votre réseau.');
    } finally { setSaving(false); }
  };

  // Durée proportionnelle à la longueur : vitesse de lecture constante
  const duration = Math.max(20, Math.round(messages.join(' ').length / 4.5));

  return (
    <div className="relative z-20 flex items-center border-b border-white/10 bg-black/10 text-[13px] backdrop-blur">
      <div className="min-w-0 flex-1 overflow-hidden whitespace-nowrap py-1.5" aria-label={messages.join(' — ').replaceAll('**', '')}>
        <div className="inline-block animate-marquee" style={{ animationDuration: `${duration}s` }} aria-hidden>
          {[0, 1].map((k) => (
            <span key={k} className="text-white/85">
              {messages.map((m, i) => (
                <React.Fragment key={i}>
                  <span className="mx-8"><Message text={m} /></span><span className="text-white/30">•</span>
                </React.Fragment>
              ))}
            </span>
          ))}
        </div>
      </div>
      {canEdit && (
        <button type="button" onClick={edit} title="Modifier le bandeau" aria-label="Modifier le bandeau"
          className="mx-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white/60 transition hover:bg-white/15 hover:text-white">
          <Pencil className="h-3.5 w-3.5" />
        </button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Texte du bandeau défilant</DialogTitle>
            <DialogDescription>
              Un message par ligne (10 au plus). Entourez un mot de deux astérisques pour le mettre en valeur : <code className="rounded bg-muted px-1">**1000**</code>.
            </DialogDescription>
          </DialogHeader>
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={6} maxLength={2200}
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
          <DialogFooter className="gap-2 sm:gap-0">
            <button type="button" onClick={() => setDraft(DEFAULT_BANDEAU.join('\n'))}
              className="h-10 rounded-lg px-4 text-sm text-muted-foreground hover:bg-muted sm:mr-auto">Texte par défaut</button>
            <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-lg border px-4 text-sm hover:bg-muted">Annuler</button>
            <button type="button" onClick={save} disabled={saving}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}Enregistrer
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
