import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import { logout, getUser, getNotifications, markNotificationRead } from '../utils/api';
import { Button } from './ui/button';
import {
  Home, BadgeCheck, Users, UserPlus, MapPin, BarChart3, ClipboardList, LogOut, UserX, TrendingUp, Heart, Shield, Bell,
  Database, ArrowLeft, Menu, LayoutGrid, Church, Map as MapIcon, Contact, Sparkles, Activity, ScrollText, UploadCloud, Mail, CalendarDays,
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Sheet, SheetContent, SheetTitle } from './ui/sheet';
import { useCities } from '../contexts/CitiesContext';
import { useSelectedCity } from '../contexts/SelectedCityContext';
import { cn } from '../lib/utils';
import { getRoleLabel } from '../lib/roles';
import { moduleActif, moduleDeLaPage, useEglise } from '../lib/eglise';
import { LIBELLES_NIVEAUX, MODULES_STARS, modulesOuverts } from '../lib/niveaux';

const SECTION_LABELS = {
  promotions: 'Accueil & Promotions',
  'familles-impact': "Familles d'Impact",
  evangelisation: 'Évangélisation',
  admin: 'Pilotage',
};

/**
 * Construit le menu selon le rôle. Les chemins pointent tous vers des routes
 * existantes (plusieurs liens de l'ancienne version menaient vers des pages inexistantes).
 */
const buildNavItems = (user) => {
  const city = user?.city ? encodeURIComponent(user.city) : '';
  const piloteFiPath = user?.assigned_fi_id && city
    ? `/familles-impact/${city}/${user.assigned_fi_id}`
    : `/familles-impact/${city}`;

  return [
    // ACCUEIL & PROMOTIONS
    { path: '/visitors', label: 'Nouveaux arrivants', icon: Users, roles: ['superviseur_promos', 'referent', 'accueil', 'promotions', 'berger', 'responsable_promo'], department: 'promotions' },
    { path: `/promotions/${city}`, label: 'Ma promotion', icon: UserPlus, roles: ['superviseur_promos', 'referent', 'promotions', 'berger', 'responsable_promo'], department: 'promotions' },
    { path: '/culte-stats', label: 'Statistiques des cultes', icon: BarChart3, roles: ['accueil'], department: 'promotions' },
    { path: '/referents', label: 'Bergers', icon: UserPlus, roles: ['superviseur_promos'], department: 'promotions' },

    // FAMILLES D'IMPACT
    { path: piloteFiPath, label: 'Ma Famille d\'Impact', icon: Home, roles: ['pilote_fi'], department: 'familles-impact' },
    { path: '/familles-impact/dashboard-responsable-secteur', label: 'Dashboard Secteur', icon: Home, roles: ['responsable_secteur'], department: 'familles-impact' },
    { path: `/familles-impact/dashboard/${city}`, label: 'Dashboard FI', icon: BarChart3, roles: ['superviseur_fi'], department: 'familles-impact' },
    { path: `/familles-impact/${city}`, label: "Familles d'Impact", icon: Heart, roles: ['superviseur_fi', 'responsable_secteur'], department: 'familles-impact' },
    { path: '/familles-impact/secteurs', label: 'Gérer Secteurs', icon: MapPin, roles: ['superviseur_fi'], department: 'familles-impact' },
    { path: '/attribution-pilotes', label: 'Attribution Pilotes FI', icon: UserPlus, roles: ['responsable_secteur', 'superviseur_fi', 'super_admin'], department: 'familles-impact' },
    { path: '/trouver-ma-fi', label: 'Carte des FI', icon: MapIcon, roles: ['superviseur_fi', 'responsable_secteur', 'pilote_fi'], department: 'familles-impact' },

    // ÉVANGÉLISATION
    { path: '/dynamique-evangelisation', label: "Dynamique d'Évangélisation", icon: Heart, roles: ['responsable_evangelisation'], department: 'evangelisation' },

    // PILOTAGE (pasteur, super admin, bergers d'église)
    { path: '/tableau-de-bord', label: 'Tableau de bord', icon: LayoutGrid, roles: ['super_admin', 'pasteur', 'responsable_eglise'], department: null },
    { path: '/fideles', label: 'Base des fidèles', icon: Contact, roles: ['super_admin', 'pasteur', 'responsable_eglise'], department: null },
    { path: '/matrice-competences/gestion', label: 'Matrice de compétence', icon: Sparkles, roles: ['super_admin', 'pasteur', 'responsable_eglise'], department: null },
    { path: '/visitors', label: 'Nouveaux arrivants', icon: Users, roles: ['super_admin', 'pasteur', 'responsable_eglise'], department: null },
    { path: '/culte-stats', label: 'Statistiques des cultes', icon: BarChart3, roles: ['super_admin', 'pasteur', 'responsable_eglise'], department: null },
    { path: '/promotions', label: 'Promotions', icon: UserPlus, roles: ['super_admin', 'pasteur', 'responsable_eglise'], department: null },
    { path: '/discipolat', label: 'Discipolat', icon: TrendingUp, roles: ['super_admin', 'pasteur', 'responsable_eglise'], department: null },
    { path: '/familles-impact', label: "Familles d'Impact", icon: Heart, roles: ['super_admin', 'pasteur', 'responsable_eglise'], department: null },
    { path: '/cities', label: 'Villes', icon: MapPin, roles: ['super_admin', 'pasteur'], department: null },
    { path: '/gestion-acces', label: 'Gestion des Accès', icon: Shield, roles: ['super_admin', 'responsable_eglise'], department: null },
    { path: '/evenements-gestion', label: 'Événements', icon: CalendarDays, roles: ['super_admin'], department: null },
    { path: '/emails', label: 'E-mails automatiques', icon: Mail, roles: ['super_admin'], department: null },
    { path: '/utilisation', label: "Utilisation de l'appli", icon: Activity, roles: ['super_admin'], department: null },
    { path: '/journaux', label: 'Journaux', icon: ScrollText, roles: ['super_admin'], department: null },
    { path: '/import-donnees', label: 'Import de fichiers', icon: UploadCloud, roles: ['super_admin'], department: null },
    { path: '/admin-data', label: 'Gestion des Données', icon: Database, roles: ['super_admin'], department: null },
  ];
};

/**
 * Accès ville : on reste dans le module ouvert depuis l'accueil (pas de vue « Berger d'Église »).
 * Le menu ne montre que les pages de ce module, toutes limitées à la ville choisie.
 */
const MODULES_VILLE = [
  { module: 'accueil', test: /^\/(visitors|visitor\/|culte-stats|marquer-presences|stopped-visitors)/, section: 'Accueil et Intégration', items: (c) => [
    { path: '/visitors', label: 'Nouveaux arrivants', icon: Users },
    { path: '/culte-stats', label: 'Statistiques des cultes', icon: BarChart3 },
  ] },
  { module: 'promotions', test: /^\/(promotions|bergeries|discipolat|bergerie)/, section: 'Promotions & Discipolat', items: (c) => [
    { path: `/promotions/${c}`, label: 'Promotions', icon: UserPlus },
    { path: `/discipolat/${c}`, label: 'Discipolat', icon: TrendingUp },
  ] },
  { module: 'familles-impact', test: /^\/(familles-impact|trouver-ma-fi|fi\/)/, section: "Familles d'Impact", items: (c) => [
    { path: `/familles-impact/${c}`, label: "Familles d'Impact", icon: Heart },
    { path: `/familles-impact/dashboard/${c}`, label: 'Dashboard FI', icon: BarChart3 },
    { path: '/familles-impact/affectations', label: 'Orienter les nouveaux', icon: MapIcon },
  ] },
  { module: 'evangelisation', test: /^\/(evangelisation|dynamique-evangelisation)/, section: 'Évangélisation', items: (c) => [
    { path: `/evangelisation/workspace/${c}`, label: "Dynamique d'Évangélisation", icon: Heart },
  ] },
  { module: 'ministere-stars', test: /^\/(ministere-stars|select-ville-stars)/, section: 'Ministère des STARS', items: (c) => [
    { path: `/ministere-stars/tableau-de-bord?ville=${c}`, label: 'Tableau de bord STARS', icon: LayoutGrid },
    { path: `/ministere-stars/dashboard?ville=${c}`, label: 'Détail des STARS', icon: Users },
    { path: `/ministere-stars/badges?ville=${c}`, label: 'Badges STARS', icon: BadgeCheck },
    { path: `/ministere-stars/planning?ville=${c}`, label: 'Planning de service', icon: Church },
    { path: `/ministere-stars/agenda?ville=${c}`, label: 'Agenda annuel', icon: BarChart3 },
    { path: `/ministere-stars/plannings-evenements?ville=${c}`, label: "Plannings d'événement", icon: ClipboardList },
  ] },
];

const MPI_MENU = { module: 'mpi', test: /^\/mpi/, section: 'MPI · Ministère de la prière', items: () => [{ path: '/mpi', label: 'Programmes de prière', icon: Church }] };

/** Accès STARS : un groupe par module attribué (tous si « tout »), limité à la ville du compte. */
export const menuStars = (user) => {
  const c = encodeURIComponent(user?.city || '');
  const ouverts = modulesOuverts();
  return [...MODULES_VILLE, MPI_MENU]
    .filter((m) => !ouverts || ouverts.includes(m.module))
    .sort((a, b) => MODULES_STARS.findIndex((x) => x.id === a.module) - MODULES_STARS.findIndex((x) => x.id === b.module))
    .map((m) => ({ key: m.module, label: m.section, items: m.items(c) }));
};

export const menuAccesVille = (user, pathname) => {
  const c = encodeURIComponent(user?.city || '');
  const m = MODULES_VILLE.find((x) => x.test.test(pathname));
  return m ? [{ key: 'module', label: `${m.section} · ${user?.city || ''}`, items: m.items(c) }] : [];
};

const PROMO_ROLES = ['superviseur_promos', 'referent', 'promotions', 'accueil', 'berger', 'responsable_promo'];
const FI_ROLES = ['superviseur_fi', 'pilote_fi', 'responsable_secteur'];
const ADMIN_ROLES = ['super_admin', 'pasteur', 'responsable_eglise'];

const filterNavItems = (items, user, activeDepartment) =>
  items.filter((item) => {
    if (!item.roles.includes(user?.role)) return false;
    if (item.department === null) return true;
    if (ADMIN_ROLES.includes(user?.role)) return item.department === activeDepartment;
    if (PROMO_ROLES.includes(user?.role)) return item.department === 'promotions';
    if (FI_ROLES.includes(user?.role)) return item.department === 'familles-impact';
    if (user?.role === 'responsable_evangelisation') return item.department === 'evangelisation';
    return true;
  });

const groupBySection = (items) => {
  const groups = [];
  const seen = new Set();
  items.forEach((item) => {
    const key = item.department || 'admin';
    const id = `${item.path}-${item.label}`;
    if (seen.has(id)) return;
    seen.add(id);
    let g = groups.find((x) => x.key === key);
    if (!g) {
      g = { key, label: SECTION_LABELS[key] || key, items: [] };
      groups.push(g);
    }
    g.items.push(item);
  });
  return groups;
};

const SidebarContent = ({ user, groups, pathname, onNavigate, onLogout, nomEglise }) => (
  <div className="flex h-full flex-col border-r bg-white text-slate-700">
    <button
      type="button"
      onClick={() => onNavigate('/')}
      className="flex items-center gap-3 px-5 pt-6 pb-5 text-left"
    >
      <img src="/logo-icc.png" alt="ICC" className="h-10 w-10 rounded-md object-cover" />
      <div className="min-w-0">
        <p className="text-sm font-bold leading-tight tracking-tight text-slate-900">{nomEglise}</p>
        <p className="truncate text-xs text-slate-400">MyChurchApp</p>
      </div>
    </button>

    <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4 scrollbar-hide" aria-label="Navigation principale">
      {groups.map((group) => (
        <div key={group.key}>
          <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {group.label}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = decodeURIComponent(pathname) === decodeURIComponent(item.path);
              return (
                <li key={`${item.path}-${item.label}`}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.path)}
                    data-testid={`nav-${item.path.replace(/\//g, '-').replace(/^-/, '')}`}
                    className={cn(
                      'group flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                      active
                        ? 'bg-primary/[0.08] text-primary font-semibold'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    )}
                  >
                    <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-primary' : 'opacity-80')} />
                    <span className="truncate">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      <div>
        <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Général</p>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <LayoutGrid className="h-4 w-4 opacity-80" />
          Tous les départements
        </button>
      </div>
    </nav>

    <div className="border-t p-3 safe-bottom">
      <div className="flex items-center gap-3 rounded-md bg-slate-50 p-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-semibold uppercase text-white">
          {(user?.nom || user?.username || '?').slice(0, 2)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">{user?.nom || user?.username}</p>
          <p className="truncate text-xs text-slate-400">
            {user?.niveau ? LIBELLES_NIVEAUX[user.niveau] : user?.acces === 'ville' ? 'Accès ville' : getRoleLabel(user?.role)}{user?.city && user?.acces !== 'complet' ? ` · ${user.city}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          title="Déconnexion"
          data-testid="logout-button"
          className="rounded-md p-2 text-slate-400 hover:bg-slate-200 hover:text-slate-900"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </div>
  </div>
);

const Layout = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getUser();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { cities } = useCities();
  const { selectedCity, setSelectedCity } = useSelectedCity();

  const canSelectCity = user?.role && ['super_admin', 'pasteur'].includes(user.role);
  const activeDepartment = localStorage.getItem('selected_department');
  const isImpersonating = localStorage.getItem('is_impersonating') === 'true';

  const eglise = useEglise();
  const groups = useMemo(
    () => (user?.niveau === 'stars' ? menuStars(user) : user?.acces === 'ville'
      ? menuAccesVille(user, location.pathname)
      : groupBySection(filterNavItems(buildNavItems(user), user, activeDepartment)))
      // Modules désactivés pour cette église : leurs pages disparaissent du menu
      .map((g) => ({ ...g, items: g.items.filter((i) => moduleActif(eglise, moduleDeLaPage(i.path)) && !(i.path === '/import-donnees' && eglise && !eglise.principale) && !(i.path === '/matrice-competences/gestion' && eglise?.principale)) }))
      .filter((g) => g.items.length),
    [user?.role, user?.city, user?.assigned_fi_id, user?.acces, user?.niveau, user?.modules, activeDepartment, location.pathname, eglise]
  );

  useEffect(() => {
    let cancelled = false;
    const loadNotifications = async () => {
      try {
        const notifs = await getNotifications();
        if (cancelled || !Array.isArray(notifs)) return;
        setNotifications(notifs);
        setUnreadCount(notifs.filter((n) => !n.read).length);
      } catch {
        // silencieux : les notifications ne doivent jamais bloquer la page
      }
    };
    loadNotifications();
    const interval = setInterval(loadNotifications, 30000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleMarkAsRead = async (notificationId) => {
    try {
      await markNotificationRead(notificationId);
      setNotifications((prev) => prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // silencieux
    }
  };

  const stopImpersonating = () => {
    const originalUser = localStorage.getItem('original_user');
    if (originalUser) localStorage.setItem('user', originalUser);
    localStorage.removeItem('original_user');
    localStorage.removeItem('is_impersonating');
    navigate('/gestion-acces');
    window.location.reload();
  };

  const sidebarProps = {
    user,
    groups,
    pathname: location.pathname,
    onNavigate: (p) => navigate(p),
    onLogout: logout,
  };

  // Pages internes : sans session, retour à la connexion (au lieu d'une page qui plante)
  if (!user) return <Navigate to="/login" replace state={{ returnTo: location.pathname + location.search }} />;

  return (
    <div className="min-h-screen bg-background">
      {/* Barre latérale desktop */}
      <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">
        <SidebarContent nomEglise={eglise.nom} {...sidebarProps} />
      </aside>

      {/* Barre latérale mobile */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 border-0 p-0 [&>button]:text-slate-500">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SidebarContent nomEglise={eglise.nom} {...sidebarProps} />
        </SheetContent>
      </Sheet>

      <div className="lg:pl-64">
        {/* Barre du haut */}
        <header className="no-print sticky top-0 z-30 border-b bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-3 sm:px-6 lg:px-8">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Ouvrir le menu"
            >
              <Menu className="h-5 w-5" />
            </Button>

            <Button variant="ghost" size="sm" onClick={() => navigate(-1)} title="Retour à la page précédente">
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Retour</span>
            </Button>

            <div className="hidden min-w-0 items-center gap-2 md:flex">
              <Church className="h-4 w-4 text-primary" />
              <span className="truncate text-sm font-semibold">
                {eglise.nom}{!canSelectCity && user?.city ? ` · ${user.city}` : ''}
              </span>
            </div>

            <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
              {canSelectCity && (
                <Select value={selectedCity} onValueChange={setSelectedCity}>
                  <SelectTrigger className="h-9 w-[140px] border-primary/20 bg-accent/60 text-xs sm:w-[190px] sm:text-sm">
                    <MapPin className="mr-1 h-4 w-4 shrink-0 text-primary" />
                    <SelectValue placeholder="Ville" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Toutes les villes</SelectItem>
                    {cities
                      .filter((c, i, all) => c.name && c.name.trim() !== '' && all.findIndex((x) => x.name === c.name) === i)
                      .sort((a, b) => a.name.localeCompare(b.name))
                      .map((c) => (
                        <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              )}

              {isImpersonating && (
                <Button
                  onClick={stopImpersonating}
                  variant="outline"
                  size="sm"
                  className="border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                >
                  <UserX className="h-4 w-4" />
                  <span className="hidden sm:inline">Revenir à mon compte</span>
                </Button>
              )}

              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
                    <Bell className="h-5 w-5" />
                    {unreadCount > 0 && (
                      <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-white">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-80 p-0">
                  <div className="border-b px-4 py-3">
                    <h3 className="text-sm font-semibold">Notifications</h3>
                  </div>
                  <div className="max-h-96 space-y-1 overflow-y-auto p-2">
                    {notifications.length === 0 ? (
                      <p className="px-2 py-6 text-center text-sm text-muted-foreground">Aucune notification</p>
                    ) : (
                      notifications.slice(0, 10).map((notif) => (
                        <button
                          type="button"
                          key={notif.id}
                          className={cn(
                            'w-full rounded-lg p-3 text-left text-sm transition-colors',
                            !notif.read ? 'bg-accent hover:bg-accent/80' : 'hover:bg-muted'
                          )}
                          onClick={() => !notif.read && handleMarkAsRead(notif.id)}
                        >
                          <p className="mb-1 text-xs text-muted-foreground">
                            {notif.created_at ? new Date(notif.created_at).toLocaleString('fr-FR') : ''}
                          </p>
                          <p>{notif.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                  <div className="border-t p-2">
                    <Button variant="ghost" size="sm" className="w-full" onClick={() => navigate('/notifications')}>
                      Voir toutes les notifications
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>

              <Button variant="ghost" size="icon" onClick={() => navigate('/')} title="Accueil" className="hidden sm:inline-flex">
                <Home className="h-5 w-5" />
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-3 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</main>
      </div>
    </div>
  );
};

export default Layout;
