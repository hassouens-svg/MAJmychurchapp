import { villeFixe } from './session';
import { enteteEglise } from './eglise';

/**
 * Ville fixée par l'accès (accès ville, ou compte rattaché à une ville) : toutes les listes de villes
 * chargées par les pages (/api/cities/public) ne contiennent que cette ville. Un seul point d'application
 * plutôt qu'un filtre dans chaque page.
 */
export function installerFiltreVille() {
  if (typeof window === 'undefined' || window.__filtreVille) return;
  window.__filtreVille = true;
  const origine = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input?.url || '';
    // Pages publiques d'une autre église (lien « ?eglise=code ») : l'API doit servir cette église
    const entete = enteteEglise();
    if (entete['X-Eglise'] && /\/api\//.test(url)) {
      init = { ...(init || {}), headers: { ...(init?.headers || {}), ...entete } };
    }
    const res = await origine(input, init);
    const fixe = villeFixe();
    if (!fixe || !res.ok || !/\/api\/cities\/public(\?|$)/.test(url)) return res;
    try {
      const liste = await res.clone().json();
      if (!Array.isArray(liste)) return res;
      const filtree = liste.filter((c) => (c?.name ?? c) === fixe);
      return new Response(JSON.stringify(filtree), { status: res.status, headers: { 'Content-Type': 'application/json' } });
    } catch { return res; }
  };
}
