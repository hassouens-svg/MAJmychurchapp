import React from 'react';
import { LEVELS, LEVEL_STYLE } from '../../lib/discipolat';

/** Quatre tuiles Confirmé / Intermédiaire / Débutant / Non classé + barre de répartition. */
export default function LevelSummary({ niveaux, total }) {
  const sum = total ?? LEVELS.reduce((s, l) => s + (niveaux[l] || 0), 0);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {LEVELS.map((l) => (
          <div key={l} className="rounded-xl border bg-card p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="h-2 w-2 rounded-full" style={{ background: LEVEL_STYLE[l].color }} aria-hidden />{l}
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{niveaux[l] || 0}</div>
            <div className="text-xs text-muted-foreground">{sum ? Math.round(((niveaux[l] || 0) / sum) * 100) : 0} %</div>
          </div>
        ))}
      </div>
      {sum > 0 && <LevelBar niveaux={niveaux} />}
    </div>
  );
}

export function LevelBar({ niveaux, className = 'h-2.5' }) {
  const sum = LEVELS.reduce((s, l) => s + (niveaux[l] || 0), 0);
  if (!sum) return <div className={`${className} rounded-full bg-muted`} />;
  return (
    <div className={`flex ${className} gap-[2px] overflow-hidden rounded-full`} role="img"
      aria-label={LEVELS.map((l) => `${l} : ${niveaux[l] || 0}`).join(', ')}>
      {LEVELS.filter((l) => niveaux[l]).map((l) => (
        <div key={l} title={`${l} : ${niveaux[l]}`} style={{ width: `${(niveaux[l] / sum) * 100}%`, background: LEVEL_STYLE[l].color }} />
      ))}
    </div>
  );
}
