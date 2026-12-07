import React from 'react';
import { Loader2 } from 'lucide-react';

/** Indicateur affiché pendant le chargement d'une page. */
const PageLoader = () => (
  <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-live="polite">
    <div className="flex flex-col items-center gap-3 text-muted-foreground">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <span className="text-sm">Chargement…</span>
    </div>
  </div>
);

export default PageLoader;
