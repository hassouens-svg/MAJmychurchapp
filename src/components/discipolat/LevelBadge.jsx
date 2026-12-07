import React from 'react';
import { LEVEL_STYLE, normalizeLevel } from '../../lib/discipolat';

export default function LevelBadge({ level, manual = false, score }) {
  const l = normalizeLevel(level);
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${LEVEL_STYLE[l].badge}`}>
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: LEVEL_STYLE[l].color }} aria-hidden />
        {l}{score ? ` · ${score} pts` : ''}
      </span>
      {manual && <span className="text-[11px] font-medium text-violet-600" title="Statut attribué manuellement">Manuel</span>}
    </span>
  );
}
