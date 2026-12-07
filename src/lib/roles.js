/** Libellés lisibles des rôles de l'application (source unique). */
export const ROLE_LABELS = {
  super_admin: 'Super Administrateur',
  pasteur: 'Pasteur',
  responsable_eglise: "Responsable d'Église",
  superviseur_promos: 'Superviseur Promotions',
  responsable_promo: 'Responsable de Promo',
  referent: 'Berger',
  berger: 'Berger',
  promotions: 'Promotions',
  accueil: 'Accueil et Intégration',
  superviseur_fi: 'Superviseur FI',
  responsable_secteur: 'Responsable Secteur',
  pilote_fi: 'Pilote FI',
  responsable_evangelisation: 'Responsable Évangélisation',
  respo_departement: 'Responsable Département',
  star: 'Star',
  gestion_projet: 'Gestion de Projet (ancien)',
};

export const getRoleLabel = (role) => ROLE_LABELS[role] || role || '';
