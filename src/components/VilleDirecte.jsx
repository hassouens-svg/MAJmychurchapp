import { Navigate } from 'react-router-dom';
import { villeFixe } from '../lib/session';

/**
 * Écran de choix de ville d'un module : sauté quand la ville est déjà fixée par l'accès
 * (accès ville, ou compte rattaché à une ville). On arrive directement sur la page de la ville.
 */
export default function VilleDirecte({ vers, children }) {
  const v = villeFixe();
  return v ? <Navigate to={vers(encodeURIComponent(v))} replace /> : children;
}
