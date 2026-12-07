/** Niveaux de discipolat — mêmes règles que le backend (utils/helpers.py). */
export const LEVELS = ['Confirmé', 'Intermédiaire', 'Débutant', 'Non classé'];

export const LEVEL_STYLE = {
  'Confirmé': { badge: 'bg-green-100 text-green-800 ring-green-600/20', color: '#008a17', emoji: '🟢' },
  'Intermédiaire': { badge: 'bg-amber-100 text-amber-800 ring-amber-600/20', color: '#f2a600', emoji: '🟡' },
  'Débutant': { badge: 'bg-blue-100 text-blue-800 ring-blue-600/20', color: '#257de0', emoji: '🔵' },
  'Non classé': { badge: 'bg-gray-100 text-gray-700 ring-gray-500/20', color: '#a3a3a3', emoji: '⚪' },
};

export const normalizeLevel = (level) => {
  const n = (level || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (n.includes('confirm')) return 'Confirmé';
  if (n.includes('interm')) return 'Intermédiaire';
  if (n.includes('debut')) return 'Débutant';
  return 'Non classé';
};

export const emptyLevels = () => ({ 'Confirmé': 0, 'Intermédiaire': 0, 'Débutant': 0, 'Non classé': 0 });

export const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
