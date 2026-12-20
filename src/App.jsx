import React, { Suspense, lazy, useEffect } from 'react';
import PageLoader from './components/PageLoader';
import NotFoundPage from './pages/NotFoundPage';
import VilleDirecte from './components/VilleDirecte';
import CompteRequis, { ROLES } from './components/CompteRequis';
import RoleHome from './components/RoleHome';
import AccessGate from './components/AccessGate';
import { SuiviUsage } from './lib/usage';
import { codePublic, codeSession } from './lib/eglise';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

/** Une fois connecté au compte superadmin, retour à l'accueil (boutons d'administration en haut). */
const EspaceSuperadmin = () => <Navigate to="/" replace />;
import { CitiesProvider } from './contexts/CitiesContext';
import { SelectedCityProvider } from './contexts/SelectedCityContext';
import { AuthProvider } from './contexts/AuthContext';
const HomePage = lazy(() => import('./pages/HomePage'));
const ImportFichiersPage = lazy(() => import('./pages/ImportFichiersPage'));
const JournauxPage = lazy(() => import('./pages/JournauxPage'));
const UtilisationPage = lazy(() => import('./pages/UtilisationPage'));
const EmailsPage = lazy(() => import('./pages/EmailsPage'));
const EvenementsAdminPage = lazy(() => import('./pages/EvenementsAdminPage'));
const HyperAdminPage = lazy(() => import('./pages/HyperAdminPage'));
const SitePublicPage = lazy(() => import('./pages/SitePublicPage'));
const FidelesPage = lazy(() => import('./pages/FidelesPage'));
const MatriceCompetencesPage = lazy(() => import('./pages/MatriceCompetencesPage'));
const MatriceFormulairePage = lazy(() => import('./pages/MatriceFormulairePage'));
const MatriceGestionPage = lazy(() => import('./pages/MatriceGestionPage'));
const StarsPlanningPage = lazy(() => import('./pages/StarsPlanningPage'));
const StarsAgendaPage = lazy(() => import('./pages/StarsAgendaPage'));
const FIAffectationsPage = lazy(() => import('./pages/FIAffectationsPage'));
const PromotionsPage = lazy(() => import('./pages/PromotionsPage'));
const PromotionDetailPage = lazy(() => import('./pages/PromotionDetailPage'));
const PromotionPersonnePage = lazy(() => import('./pages/PromotionPersonnePage'));
const TableauDeBordPage = lazy(() => import('./pages/TableauDeBordPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const VisitorsPage = lazy(() => import('./pages/VisitorsPage'));
const VisitorDetailPage = lazy(() => import('./pages/VisitorDetailPage'));
const ReferentsPage = lazy(() => import('./pages/ReferentsPage'));
const CitiesPage = lazy(() => import('./pages/CitiesPage'));
const DynamiqueEvangelisationPage = lazy(() => import('./pages/DynamiqueEvangelisationPage'));
const EvangelisationWorkspacePage = lazy(() => import('./pages/EvangelisationWorkspacePage'));
const EvangelisationRemontéesPage = lazy(() => import('./pages/EvangelisationRemontéesPage'));
const SecteursPage = lazy(() => import('./pages/SecteursPage'));
const DashboardResponsableSecteurPage = lazy(() => import('./pages/DashboardResponsableSecteurPage'));
const TrouverMaFIPage = lazy(() => import('./pages/TrouverMaFIPage'));
const IntroductionFIPage = lazy(() => import('./pages/IntroductionFIPage'));
const CulteStatsPage = lazy(() => import('./pages/CulteStatsPage'));
const AccesSpecifiquesPage = lazy(() => import('./pages/AccesSpecifiquesPage'));
const AccesBergersEglisePage = lazy(() => import('./pages/AccesBergersEglisePage'));
const SelectDepartmentPage = lazy(() => import('./pages/SelectDepartmentPage'));
const SelectAccountPage = lazy(() => import('./pages/SelectAccountPage'));
const GestionAccesPage = lazy(() => import('./pages/GestionAccesPage'));
const AttributionPilotesPage = lazy(() => import('./pages/AttributionPilotesPage'));
const SelectVillePage = lazy(() => import('./pages/SelectVillePage'));
const AdminDataPage = lazy(() => import('./pages/AdminDataPage'));
const AffectationResponsablesSecteurPage = lazy(() => import('./pages/AffectationResponsablesSecteurPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const MinistereStarsLoginPage = lazy(() => import('./pages/MinistereStarsLoginPage'));
const MinistereStarsDashboardPage = lazy(() => import('./pages/MinistereStarsDashboardPage'));
const MinistereStarsDepartementPage = lazy(() => import('./pages/MinistereStarsDepartementPage'));
const RecensementStarsPage = lazy(() => import('./pages/RecensementStarsPage'));
const RecensementStarsMerciPage = lazy(() => import('./pages/RecensementStarsMerciPage'));
const RemonteeStarsPage = lazy(() => import('./pages/RemonteeStarsPage'));
const AdminRemonteesPage = lazy(() => import('./pages/AdminRemonteesPage'));
// Public Bergerie Pages (identical UI to authenticated)
const SelectVilleStarsPage = lazy(() => import('./pages/SelectVilleStarsPage'));
const SelectVilleBergersEglisePage = lazy(() => import('./pages/SelectVilleBergersEglisePage'));
const BergeriesChoixPage = lazy(() => import('./pages/BergeriesChoixPage'));
const BergeriesDisciplesPage = lazy(() => import('./pages/BergeriesDisciplesPage'));
const BergerieDiscipleDetailPage = lazy(() => import('./pages/BergerieDiscipleDetailPage'));
const MembreBergerieDetailPage = lazy(() => import('./pages/MembreBergerieDetailPage'));
const AgendaDepartementPage = lazy(() => import('./pages/AgendaDepartementPage'));
const AgendaPublicFormPage = lazy(() => import('./pages/AgendaPublicFormPage'));
const VueEvangelisationDashboardPage = lazy(() => import('./pages/VueEvangelisationDashboardPage'));
const DatabaseExplorerPage = lazy(() => import('./pages/DatabaseExplorerPage'));
// Nouveau module FI
const FamillesImpactSelectVillePage = lazy(() => import('./pages/FamillesImpactSelectVillePage'));
const FamillesImpactListePage = lazy(() => import('./pages/FamillesImpactListePage'));
const FamilleImpactDetailNewPage = lazy(() => import('./pages/FamilleImpactDetailNewPage'));
const FIRecensementPage = lazy(() => import('./pages/FIRecensementPage'));
const FIRemonteesPage = lazy(() => import('./pages/FIRemonteesPage'));
const FIDashboardPage = lazy(() => import('./pages/FIDashboardPage'));
// Module Discipolat (Familles de Disciple & Faiseurs de Disciple)
const DiscipolatPage = lazy(() => import('./pages/DiscipolatPage'));
const PresenceCultePage = lazy(() => import('./pages/PresenceCultePage'));
const MyPresentsPage = lazy(() => import('./pages/MyPresentsPage'));
// Module MPI (Ministère de la Prière et de l'Intercession)
const MPIPage = lazy(() => import('./pages/MPIPage'));

/** Pages publiques de la Matrice : pour l'église mère, elles sont sur le site public (« Nos compétences »). */
function VersSiteSiOrigine({ cible, children }) {
  if (codeSession() || codePublic()) return children;
  return <Navigate to={cible} replace />;
}

function App() {
  // Hide splash screen when app is mounted
  useEffect(() => {
    if (window.hideSplashScreen) {
      window.hideSplashScreen();
    }
  }, []);

  return (
    <div className="App">
      <AuthProvider>
      <CitiesProvider>
        <SelectedCityProvider>
        <BrowserRouter>
        <SuiviUsage />
        <Suspense fallback={<PageLoader />}>
        <AccessGate>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/my-presents" element={<MyPresentsPage />} />
          <Route path="/introduction-fi" element={<IntroductionFIPage />} />
          <Route path="/visitors" element={<VisitorsPage />} />
          <Route path="/visitor/:id" element={<VisitorDetailPage />} />
          <Route path="/referents" element={<ReferentsPage />} />
          <Route path="/cities" element={<CompteRequis roles={ROLES.SUPER_ADMIN} titre="Gestion des villes"><CitiesPage /></CompteRequis>} />

          
          {/* Dynamique Évangélisation Routes (public - no auth) */}
          <Route path="/dynamique-evangelisation" element={<VilleDirecte vers={(v) => `/evangelisation/workspace/${v}`}><DynamiqueEvangelisationPage /></VilleDirecte>} />
          <Route path="/evangelisation/workspace/:ville" element={<EvangelisationWorkspacePage />} />
          <Route path="/evangelisation/remontees" element={<EvangelisationRemontéesPage />} />
          <Route path="/vue-evangelisation" element={<VueEvangelisationDashboardPage />} />
          
          {/* Familles d'Impact Routes - NOUVEAU MODULE */}
          <Route path="/familles-impact" element={<VilleDirecte vers={(v) => `/familles-impact/${v}`}><FamillesImpactSelectVillePage /></VilleDirecte>} />
          <Route path="/familles-impact/dashboard" element={<VilleDirecte vers={(v) => `/familles-impact/dashboard/${v}`}><FIDashboardPage /></VilleDirecte>} />
          <Route path="/familles-impact/dashboard/:ville" element={<FIDashboardPage />} />
          <Route path="/familles-impact/:ville" element={<FamillesImpactListePage />} />
          <Route path="/familles-impact/:ville/:fiId" element={<FamilleImpactDetailNewPage />} />
          <Route path="/fi/recensement" element={<FIRecensementPage />} />
          <Route path="/fi/remontees" element={<FIRemonteesPage />} />
          <Route path="/trouver-ma-fi" element={<TrouverMaFIPage />} />
          
          {/* Legacy FI routes - redirect to new module */}
          <Route path="/familles-impact/secteurs" element={<SecteursPage />} />
          
          {/* BERGERIES - Page de choix (Promotions vs Groupes de disciples) */}
          <Route path="/bergeries" element={<BergeriesChoixPage />} />
          <Route path="/bergeries-choix" element={<BergeriesChoixPage />} />
          
          {/* DISCIPOLAT - Familles de Disciple & Faiseurs de Disciple */}
          <Route path="/discipolat/presence" element={<PresenceCultePage />} />
          <Route path="/discipolat" element={<VilleDirecte vers={(v) => `/discipolat/${v}`}><DiscipolatPage /></VilleDirecte>} />
          <Route path="/discipolat/:ville" element={<DiscipolatPage />} />
          
          {/* MPI - Ministère de la Prière et de l'Intercession */}
          <Route path="/mpi" element={<MPIPage />} />
          
          {/* BERGERIES - Groupes de Disciples */}
          <Route path="/bergeries-disciples" element={<BergeriesDisciplesPage />} />
          <Route path="/bergerie-disciple/:id" element={<BergerieDiscipleDetailPage />} />
          <Route path="/bergeries-disciples/:bergerieId/membre/:membreId" element={<MembreBergerieDetailPage />} />
          
          {/* Ministère des Stars - Sélecteur de ville public */}
          <Route path="/select-ville-stars" element={<VilleDirecte vers={(v) => `/ministere-stars/dashboard?ville=${v}`}><SelectVilleStarsPage /></VilleDirecte>} />
          
          {/* Accès Bergers Église - Sélecteur de ville public */}
          <Route path="/select-ville-bergers-eglise" element={<CompteRequis roles={ROLES.BERGERS} titre="Accès Bergers d'Église"><VilleDirecte vers={(v) => `/tableau-de-bord?ville=${v}`}><SelectVilleBergersEglisePage /></VilleDirecte></CompteRequis>} />
          
          <Route path="/familles-impact/dashboard-responsable-secteur" element={<DashboardResponsableSecteurPage />} />
          <Route path="/culte-stats" element={<CulteStatsPage />} />
          <Route path="/acces-specifiques" element={<CompteRequis roles={ROLES.DIRECTION} titre="Accès spécifiques"><AccesSpecifiquesPage /></CompteRequis>} />
          <Route path="/acces-bergers-eglise" element={<CompteRequis roles={ROLES.BERGERS} titre="Accès Bergers d'Église"><AccesBergersEglisePage /></CompteRequis>} />
          <Route path="/select-department" element={<SelectDepartmentPage />} />
          <Route path="/select-account" element={<SelectAccountPage />} />
          <Route path="/select-ville" element={<SelectVillePage />} />
          <Route path="/gestion-acces" element={<CompteRequis roles={ROLES.SUPER_ADMIN} titre="Gestion des accès"><GestionAccesPage /></CompteRequis>} />
          <Route path="/attribution-pilotes" element={<CompteRequis roles={ROLES.SUPER_ADMIN} titre="Attribution des pilotes"><AttributionPilotesPage /></CompteRequis>} />
          <Route path="/admin-data" element={<CompteRequis roles={ROLES.SUPER_ADMIN} titre="Gestion des données"><AdminDataPage /></CompteRequis>} />
          <Route path="/affectation-responsables-secteur" element={<CompteRequis roles={ROLES.SUPER_ADMIN} titre="Responsables de secteur"><AffectationResponsablesSecteurPage /></CompteRequis>} />
          <Route path="/notifications" element={<CompteRequis roles={ROLES.SUPER_ADMIN} titre="Notifications"><NotificationsPage /></CompteRequis>} />
          
          
          {/* Ministère des STARS */}
          <Route path="/ministere-stars-login" element={<MinistereStarsLoginPage />} />
          <Route path="/ministere-stars/planning" element={<StarsPlanningPage />} />
          <Route path="/ministere-stars/agenda" element={<StarsAgendaPage />} />
          <Route path="/ministere-stars/dashboard" element={<MinistereStarsDashboardPage />} />
          <Route path="/ministere-stars/:ville" element={<MinistereStarsDashboardPage />} />
          <Route path="/ministere-stars/departement/:departement" element={<MinistereStarsDepartementPage />} />
          <Route path="/recensement-stars" element={<RecensementStarsPage />} />
          <Route path="/recensement-stars/merci" element={<RecensementStarsMerciPage />} />
          <Route path="/remontee-stars" element={<RemonteeStarsPage />} />
          <Route path="/admin/remontees-stars" element={<AdminRemonteesPage />} />
          
          {/* Agenda Annuel des Départements */}
          <Route path="/agenda-departement/:departement" element={<AgendaDepartementPage />} />
          <Route path="/agenda-public" element={<AgendaPublicFormPage />} />
          
          {/* Database Explorer - Super Admin Only */}
          <Route path="/admin/database" element={<CompteRequis roles={ROLES.SUPER_ADMIN} titre="Base de données"><DatabaseExplorerPage /></CompteRequis>} />
          <Route path="/hyper-admin" element={<HyperAdminPage />} />
          <Route path="/site" element={<SitePublicPage />} />
          <Route path="/site/*" element={<SitePublicPage />} />
          <Route path="/evenements-gestion" element={<CompteRequis roles={ROLES.SUPER_ADMIN} titre="Événements"><EvenementsAdminPage /></CompteRequis>} />
          <Route path="/emails" element={<CompteRequis roles={ROLES.SUPER_ADMIN} titre="E-mails automatiques"><EmailsPage /></CompteRequis>} />
          <Route path="/utilisation" element={<CompteRequis roles={ROLES.SUPER_ADMIN} titre="Utilisation de l'application"><UtilisationPage /></CompteRequis>} />
          <Route path="/fideles" element={<CompteRequis roles={ROLES.BERGERS} titre="Base des fidèles"><FidelesPage /></CompteRequis>} />
          <Route path="/matrice-competences" element={<VersSiteSiOrigine cible="/site/competences"><MatriceCompetencesPage /></VersSiteSiOrigine>} />
          <Route path="/matrice-competences/ajouter" element={<VersSiteSiOrigine cible="/site/competences#ajouter"><MatriceFormulairePage /></VersSiteSiOrigine>} />
          <Route path="/matrice-competences/gestion" element={<CompteRequis roles={ROLES.BERGERS} titre="Gestion de la Matrice de compétence"><MatriceGestionPage /></CompteRequis>} />
          <Route path="/journaux" element={<CompteRequis roles={ROLES.SUPER_ADMIN} titre="Journaux"><JournauxPage /></CompteRequis>} />
          <Route path="/espace-superadmin" element={<CompteRequis roles={ROLES.SUPER_ADMIN} titre="Espace superadmin"><EspaceSuperadmin /></CompteRequis>} />
          <Route path="/import-donnees" element={<CompteRequis roles={ROLES.SUPER_ADMIN} titre="Import de fichiers"><ImportFichiersPage /></CompteRequis>} />
          <Route path="/familles-impact/affectations" element={<FIAffectationsPage />} />
          <Route path="/tableau-de-bord" element={<CompteRequis roles={ROLES.BERGERS} titre="Tableau de bord"><TableauDeBordPage /></CompteRequis>} />
          <Route path="/promotions" element={<VilleDirecte vers={(v) => `/promotions/${v}`}><PromotionsPage /></VilleDirecte>} />
          <Route path="/promotions/personne/:id" element={<PromotionPersonnePage />} />
          <Route path="/promotions/:ville" element={<PromotionsPage />} />
          <Route path="/promotions/:ville/:mois" element={<PromotionDetailPage />} />
          <Route path="/dashboard" element={<RoleHome />} />
          {/* Anciennes adresses (favoris, liens partagés) redirigées vers les nouvelles pages */}
          <Route path="/dashboard-pasteur" element={<Navigate to="/tableau-de-bord" replace />} />
          <Route path="/dashboard-superadmin" element={<Navigate to="/tableau-de-bord" replace />} />
          <Route path="/dashboard-superadmin-complet" element={<Navigate to="/tableau-de-bord" replace />} />
          <Route path="/gestion-permissions-dashboard" element={<Navigate to="/tableau-de-bord" replace />} />
          <Route path="/acces-bergers-eglise/dashboard" element={<Navigate to="/tableau-de-bord" replace />} />
          <Route path="/analytics" element={<Navigate to="/tableau-de-bord?vue=accueil" replace />} />
          <Route path="/dashboard-superviseur-promos" element={<Navigate to="/promotions" replace />} />
          <Route path="/bergeries-promotions" element={<Navigate to="/promotions" replace />} />
          <Route path="/bergeries-select" element={<Navigate to="/promotions" replace />} />
          <Route path="/bergeries-dashboard" element={<Navigate to="/promotions" replace />} />
          <Route path="/bergerie/*" element={<Navigate to="/promotions" replace />} />
          <Route path="/admin/bergeries" element={<Navigate to="/promotions" replace />} />
          <Route path="/admin/bergerie/*" element={<Navigate to="/promotions" replace />} />
          <Route path="/suivi-disciples" element={<Navigate to="/promotions" replace />} />
          <Route path="/reproduction" element={<Navigate to="/promotions" replace />} />
          <Route path="/comptes-rendus-bergerie" element={<Navigate to="/promotions" replace />} />
          <Route path="/bergeries/strategies" element={<Navigate to="/promotions" replace />} />
          <Route path="/berger-presences/*" element={<Navigate to="/promotions" replace />} />
          <Route path="/berger-presences" element={<Navigate to="/promotions" replace />} />
          <Route path="/visitors-table" element={<Navigate to="/visitors" replace />} />
          <Route path="/marquer-presences" element={<Navigate to="/visitors" replace />} />
          <Route path="/stopped-visitors" element={<Navigate to="/visitors" replace />} />
          <Route path="/deleted-visitors" element={<Navigate to="/visitors" replace />} />
          <Route path="/ejp/*" element={<Navigate to="/" replace />} />
          <Route path="/ejp" element={<Navigate to="/" replace />} />
          <Route path="/pcnc/*" element={<Navigate to="/" replace />} />
          <Route path="/pcnc" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        </AccessGate>
        </Suspense>
      </BrowserRouter>
      </SelectedCityProvider>
      </CitiesProvider>
      </AuthProvider>
    </div>
  );
}

export default App;
