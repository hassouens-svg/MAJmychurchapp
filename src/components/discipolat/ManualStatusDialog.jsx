import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { LEVELS, LEVEL_STYLE } from '../../lib/discipolat';

/**
 * Attribution manuelle d'un statut de discipolat (même fonctionnement que dans Discipolat) :
 * le statut manuel prévaut sur le calcul des KPI mensuels jusqu'à ce qu'on le retire.
 */
export default function ManualStatusDialog({ open, onOpenChange, personName, current, hasManual, onSave }) {
  const [selected, setSelected] = useState(current || '');
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) setSelected(current || ''); }, [open, current]);

  const save = async (value) => {
    setSaving(true);
    try { await onSave(value); onOpenChange(false); } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Statut de {personName}</DialogTitle>
          <DialogDescription>
            Le statut choisi remplace celui calculé par les KPI mensuels, jusqu'à ce que vous le retiriez.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          {LEVELS.map((l) => (
            <button key={l} type="button" onClick={() => setSelected(l)}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-sm font-medium transition ${selected === l ? 'border-primary bg-primary/5 ring-2 ring-primary' : 'hover:bg-muted'}`}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: LEVEL_STYLE[l].color }} aria-hidden />{l}
            </button>
          ))}
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {hasManual ? (
            <Button variant="ghost" disabled={saving} onClick={() => save(null)}>Revenir au calcul KPI</Button>
          ) : <span />}
          <Button disabled={!selected || saving} onClick={() => save(selected)}>{saving ? 'Enregistrement…' : 'Enregistrer'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
