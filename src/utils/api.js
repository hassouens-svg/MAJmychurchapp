import axios from 'axios';
import { leaveAccount } from '../lib/session';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Get token from localStorage
const getToken = () => localStorage.getItem('token');

// Get user from localStorage
// Mémorisation : renvoyer le MÊME objet tant que le contenu stocké ne change pas.
// Auparavant, chaque appel créait un nouvel objet ; les pages qui utilisent
// useEffect(..., [user]) relançaient alors leurs requêtes en boucle infinie.
let cachedUserStr = null;
let cachedUser = null;
export const getUser = () => {
  const userStr = localStorage.getItem('user');
  if (!userStr) {
    cachedUserStr = null;
    cachedUser = null;
    return null;
  }
  if (userStr !== cachedUserStr) {
    try {
      cachedUser = JSON.parse(userStr);
    } catch {
      cachedUser = null;
    }
    cachedUserStr = userStr;
  }
  return cachedUser;
};

// Check if user is authenticated
export const isAuthenticated = () => {
  return !!getToken();
};

// Logout
export const logout = () => {
  // Déconnexion = fermeture de la session d'accès (retour à l'écran de connexion)
  ['token', 'user', 'gate_token', 'original_user', 'selected_department', 'selected_role'].forEach((k) => localStorage.removeItem(k));
  window.location.href = '/';
};

// Create axios instance with auth header
const apiClient = axios.create({
  baseURL: API,
});

// Add auth header to all requests
apiClient.interceptors.request.use(
  (config) => {
    const token = getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle 401 errors
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Compte expiré : on revient à la session commune (pas de déconnexion complète)
    if (error.response?.status === 401 && getUser() && getUser().id !== 'session-globale') {
      leaveAccount(window.location.pathname);
    }
    return Promise.reject(error);
  }
);

// Auth APIs
export const login = async (username, password, city, department = null) => {
  const response = await axios.post(`${API}/auth/login`, {
    username,
    password,
    city,
    department,
  });
  
  // Store token and user
  localStorage.setItem('token', response.data.token);
  localStorage.setItem('user', JSON.stringify(response.data.user));
  
  return response.data;
};

export const registerVisitor = async (data) => {
  const response = await axios.post(`${API}/auth/register`, data);
  return response.data;
};

// Init data
export const initData = async () => {
  const response = await axios.post(`${API}/init`);
  return response.data;
};

// User APIs
export const createReferent = async (data) => {
  const response = await apiClient.post('/users/referent', data);
  return response.data;
};

export const getReferents = async () => {
  const response = await apiClient.get('/users/referents');
  return response.data;
};

export const updateUser = async (userId, data) => {
  const response = await apiClient.put(`/users/${userId}`, data);
  return response.data;
};

export const deleteUser = async (userId) => {
  const response = await apiClient.delete(`/users/${userId}`);
  return response.data;
};

export const blockUser = async (userId) => {
  const response = await apiClient.put(`/users/${userId}/block`);
  return response.data;
};

export const unblockUser = async (userId) => {
  const response = await apiClient.put(`/users/${userId}/unblock`);
  return response.data;
};

export const resetUserPassword = async (userId, newPassword) => {
  const response = await apiClient.put(`/users/${userId}/reset-password`, { new_password: newPassword });
  return response.data;
};

// User Management APIs
export const getUsers = async () => {
  const response = await apiClient.get('/users/referents');
  return response.data;
};

export const createUser = async (userData) => {
  const response = await apiClient.post('/users', userData);
  return response.data;
};

// Visitor APIs
export const createVisitor = async (data) => {
  const response = await apiClient.post('/visitors', data);
  return response.data;
};

export const getVisitors = async (includeStopped = false) => {
  const params = includeStopped ? { include_stopped: true } : {};
  
  // Support impersonation - send impersonate_user_id if logged in user is impersonating
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
  const originalUser = JSON.parse(localStorage.getItem('original_user') || '{}');
  if (originalUser.id && currentUser.id && originalUser.id !== currentUser.id) {
    // We are impersonating - send the impersonated user's ID
    params.impersonate_user_id = currentUser.id;
  }
  
  const response = await apiClient.get('/visitors', { params });
  return response.data;
};

export const deleteVisitor = async (id) => {
  const response = await apiClient.delete(`/visitors/${id}`);
  return response.data;
};

export const getDeletedVisitors = async () => {
  const response = await apiClient.get('/visitors/deleted/all');
  return response.data;
};

export const getStoppedVisitors = async () => {
  const params = {};
  
  // Support impersonation
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
  const originalUser = JSON.parse(localStorage.getItem('original_user') || '{}');
  if (originalUser.id && currentUser.id && originalUser.id !== currentUser.id) {
    params.impersonate_user_id = currentUser.id;
  }
  
  const response = await apiClient.get('/visitors/stopped', { params });
  return response.data;
};

export const getVisitor = async (id) => {
  const response = await apiClient.get(`/visitors/${id}`);
  return response.data;
};

export const updateVisitor = async (id, data) => {
  const response = await apiClient.put(`/visitors/${id}`, data);
  return response.data;
};

export const addComment = async (id, text) => {
  const response = await apiClient.post(`/visitors/${id}/comment`, { text });
  return response.data;
};

export const addPresence = async (id, date, present, type, commentaire = null) => {
  const response = await apiClient.post(`/visitors/${id}/presence`, {
    date,
    present,
    type,
    commentaire,
  });
  return response.data;
};

export const updateFormation = async (id, formationType, completed) => {
  const response = await apiClient.post(`/visitors/${id}/formation`, {
    formation_type: formationType,
    completed,
  });
  return response.data;
};

export const stopTracking = async (id, reason) => {
  const response = await apiClient.post(`/visitors/${id}/stop-tracking`, {
    reason,
  });
  return response.data;
};

// City APIs
export const createCity = async (cityData) => {
  const response = await apiClient.post('/cities', cityData);
  return response.data;
};

export const getCities = async () => {
  const response = await apiClient.get('/cities');
  return response.data;
};

export const updateCity = async (cityId, cityData) => {
  const response = await apiClient.put(`/cities/${cityId}`, cityData);
  return response.data;
};

export const deleteCity = async (cityId) => {
  await apiClient.delete(`/cities/${cityId}`);
};

export const getCityStats = async (cityId) => {
  const response = await apiClient.get(`/cities/${cityId}/stats`);
  return response.data;
};

// Analytics APIs
export const getStats = async () => {
  // Check if impersonating - send user_id for filtering
  const isImpersonating = localStorage.getItem('is_impersonating') === 'true';
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
  
  const params = {};
  if (isImpersonating && currentUser.id) {
    params.impersonate_user_id = currentUser.id;
  }
  
  const response = await apiClient.get('/analytics/stats', { params });
  return response.data;
};

export const exportExcel = async () => {
  const response = await apiClient.get('/analytics/export', {
    responseType: 'blob',
  });
  
  // Create download link
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `nouveaux arrivants et nouveaux convertiss_${new Date().toISOString().split('T')[0]}.xlsx`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  
  return response.data;
};

// Fidelisation APIs
export const getReferentFidelisation = async () => {
  const response = await apiClient.get('/fidelisation/referent');
  return response.data;
};

export const getAdminFidelisation = async (week = null, month = null) => {
  const params = {};
  if (week) params.week = week;
  if (month) params.month = month;
  
  const response = await apiClient.get('/fidelisation/admin', { params });
  return response.data;
};

// ==================== FAMILLES D'IMPACT APIs ====================

// Secteurs
export const createSecteur = async (data) => {
  const response = await apiClient.post('/fi/secteurs', data);
  return response.data;
};

export const getSecteurs = async (ville = null) => {
  const params = {};
  if (ville) params.ville = ville;
  const response = await apiClient.get('/fi/secteurs', { params });
  return response.data;
};

export const updateSecteur = async (secteurId, data) => {
  const response = await apiClient.put(`/fi/secteurs/${secteurId}`, data);
  return response.data;
};

export const deleteSecteur = async (secteurId) => {
  const response = await apiClient.delete(`/fi/secteurs/${secteurId}`);
  return response.data;
};

// Familles d'Impact
export const createFamilleImpact = async (data) => {
  const response = await apiClient.post('/fi/familles-impact', data);
  return response.data;
};

export const getFamillesImpact = async (secteurId = null, ville = null) => {
  const params = {};
  if (secteurId) params.secteur_id = secteurId;
  if (ville) params.ville = ville;
  const response = await apiClient.get('/fi/familles-impact', { params });
  return response.data;
};

export const getFamilleImpact = async (fiId) => {
  const response = await apiClient.get(`/fi/familles-impact/${fiId}`);
  return response.data;
};

export const updateFamilleImpact = async (fiId, data) => {
  const response = await apiClient.put(`/fi/familles-impact/${fiId}`, data);
  return response.data;
};

export const deleteFamilleImpact = async (fiId) => {
  const response = await apiClient.delete(`/fi/familles-impact/${fiId}`);
  return response.data;
};

// Notifications APIs
export const getNotifications = async (unreadOnly = false) => {
  const params = {};
  if (unreadOnly) params.unread_only = true;
  const response = await apiClient.get('/notifications', { params });
  return response.data;
};

export const markNotificationRead = async (notificationId) => {
  const response = await apiClient.put(`/notifications/${notificationId}/read`);
  return response.data;
};

export const generateNotifications = async () => {
  const response = await apiClient.post('/notifications/generate');
  return response.data;
};


// Membres FI
export const createMembreFI = async (data) => {
  const response = await apiClient.post('/fi/membres', data);
  return response.data;
};

export const getMembresFI = async (fiId = null) => {
  const params = {};
  if (fiId) params.fi_id = fiId;
  const response = await apiClient.get('/fi/membres', { params });
  return response.data;
};

export const deleteMembreFI = async (membreId) => {
  const response = await apiClient.delete(`/fi/membres/${membreId}`);
  return response.data;
};

// Présences FI
export const createPresenceFI = async (data) => {
  const response = await apiClient.post('/fi/presences', data);
  return response.data;
};

export const getPresencesFI = async (fiId = null, date = null, membreFiId = null) => {
  const params = {};
  if (fiId) params.fi_id = fiId;
  if (date) params.date = date;
  if (membreFiId) params.membre_fi_id = membreFiId;
  const response = await apiClient.get('/fi/presences', { params });
  return response.data;
};

// Affectation
export const affecterVisiteurToFI = async (data) => {
  const response = await apiClient.post('/fi/affecter-visiteur', data);
  return response.data;
};

export const getIndicateursAffectation = async (ville = null) => {
  const params = {};
  if (ville) params.ville = ville;
  const response = await apiClient.get('/fi/indicateurs/affectation', { params });
  return response.data;
};

// Stats FI
export const getStatsPiloteFI = async () => {
  const response = await apiClient.get('/fi/stats/pilote');
  return response.data;
};

export const getStatsSecteur = async () => {
  const response = await apiClient.get('/fi/stats/secteur');
  return response.data;
};

export const getStatsSuperviseurFI = async (ville = null) => {
  const params = {};
  if (ville) params.ville = ville;
  const response = await apiClient.get('/fi/stats/superviseur', { params });
  return response.data;
};

export const getStatsPasteur = async (annee = null, mois = null) => {
  const params = {};
  if (annee) params.annee = annee;
  if (mois && mois !== 'all') params.mois = mois;
  const response = await apiClient.get('/fi/stats/pasteur', { params });
  return response.data;
};

// Advanced Analytics for Super Admin/Pasteur
export const getPromotionsDetailed = async (ville = null, mois = null, annee = null) => {
  const params = {};
  if (ville) params.ville = ville;
  if (mois) params.mois = mois;
  if (annee) params.annee = annee;
  const response = await apiClient.get('/analytics/promotions-detailed', { params });
  return response.data;
};

export const getVisitorsTable = async (ville = null) => {
  const params = {};
  if (ville) params.ville = ville;
  const response = await apiClient.get('/analytics/visitors-table', { params });
  return response.data;
};

export const getFIDetailed = async (ville = null, date = null) => {
  const params = {};
  if (ville) params.ville = ville;
  if (date) params.date = date;
  const response = await apiClient.get('/analytics/fi-detailed', { params });
  return response.data;
};

export const getMembresTable = async (ville = null) => {
  const params = {};
  if (ville) params.ville = ville;
  const response = await apiClient.get('/analytics/membres-table', { params });
  return response.data;
};

// Nouveau module FI - Dashboard
export const getFIDashboard = async (ville = null) => {
  const params = {};
  if (ville) params.ville = ville;
  const response = await apiClient.get('/fi-module/dashboard', { params });
  return response.data;
};

// Nouveau module FI - Stats mensuelles
export const getFIStatsMensuelles = async (ville = null, fiId = null) => {
  const params = {};
  if (ville) params.ville = ville;
  if (fiId) params.fi_id = fiId;
  const response = await apiClient.get('/fi-module/stats-mensuelles', { params });
  return response.data;
};

export const getPresencesDimanche = async (startDate = null, endDate = null, ville = null) => {
  const params = {};
  if (startDate) params.start_date = startDate;
  if (endDate) params.end_date = endDate;
  if (ville) params.ville = ville;
  
  const response = await apiClient.get('/analytics/presences-dimanche', { params });
  return response.data;
};

// Culte Statistics
export const createCulteStats = async (data) => {
  const response = await apiClient.post('/culte-stats', data);
  return response.data;
};

export const getCulteStats = async (ville = null, startDate = null, endDate = null, typeCulte = null) => {
  const params = {};
  if (ville) params.ville = ville;
  if (startDate) params.start_date = startDate;
  if (endDate) params.end_date = endDate;
  if (typeCulte) params.type_culte = typeCulte;
  
  const response = await apiClient.get('/culte-stats', { params, timeout: 30000 });
  return response.data;
};

export const getCulteStatsSummary = async (ville = null, startDate = null, endDate = null) => {
  const params = {};
  if (ville) params.ville = ville;
  if (startDate) params.start_date = startDate;
  if (endDate) params.end_date = endDate;
  
  const response = await apiClient.get('/culte-stats/summary/all', { params, timeout: 30000 });
  return response.data;
};

// Admin - Migrate Presences
export const migratePresences = async () => {
  const response = await apiClient.post('/admin/migrate-presences');
  return response.data;
};

// Admin - Export Credentials
export const exportCredentials = async () => {
  const response = await apiClient.get('/admin/export-credentials', {
    responseType: 'blob'
  });
  return response.data;
};


export const updateCulteStats = async (id, data) => {
  const response = await apiClient.put(`/culte-stats/${id}`, data);
  return response.data;
};

export const deleteCulteStats = async (id) => {
  const response = await apiClient.delete(`/culte-stats/${id}`);
  return response.data;
};

// Data Export/Import (Super Admin only)
export const exportAllData = async () => {
  const response = await apiClient.get('/admin/export-all-data', { timeout: 60000 });
  return response.data;
};

export const importAllData = async (data) => {
  const response = await apiClient.post('/admin/import-all-data', data, { timeout: 120000 });
  return response.data;
};


// Analytics - Age Distribution
export const getAgeDistribution = async (ville = null, mois = null, annee = null) => {
  const params = {};
  if (ville) params.ville = ville;
  if (mois) params.mois = mois;
  if (annee) params.annee = annee;
  const response = await apiClient.get('/analytics/age-distribution', { params });
  return response.data;
};

// Analytics - Arrival Channel Distribution
export const getArrivalChannelDistribution = async (ville = null, mois = null, annee = null) => {
  const params = {};
  if (ville) params.ville = ville;
  if (mois) params.mois = mois;
  if (annee) params.annee = annee;
  const response = await apiClient.get('/analytics/arrival-channel-distribution', { params });
  return response.data;
};

