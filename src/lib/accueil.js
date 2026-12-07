export const VISITOR_TYPES = ['Nouveau Arrivant', 'Nouveau Converti', 'De Passage'];
export const ARRIVAL_CHANNELS = ['Evangelisation', 'Réseaux sociaux', 'Invitation par un membre (hors evangelisation)', 'Par soi même'];
export const AGE_RANGES = ['13-18 ans', '18-25 ans', '25-35 ans', '35-50 ans', '+50 ans'];
export const CULTE_OPTIONS = ['Culte 1', 'Culte 2'];
export const today = () => new Date().toISOString().slice(0, 10);
export const frDate = (d) => (d ? new Date(d).toLocaleDateString('fr-FR') : '—');
