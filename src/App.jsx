import React, { Suspense, lazy, useEffect } from 'react';
import PageLoader from './components/PageLoader';
import NotFoundPage from './pages/NotFoundPage';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { CitiesProvider } from './contexts/CitiesContext';
import { SelectedCityProvider } from './contexts/SelectedCityContext';
import { AuthProvider } from './contexts/AuthContext';
const HomePage = lazy(() => import('./pages/HomePage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const VisitorsPage = lazy(() => import('./pages/VisitorsPage'));
const VisitorsTablePage = lazy(() => import('./pages/VisitorsTablePage'));
const VisitorDetailPage = lazy(() => import('./pages/VisitorDetailPage'));
const MarquerPresencesPage = lazy(() => import('./pages/MarquerPresencesPage'));
const ReferentsPage = lazy(() => import('./pages/ReferentsPage'));
const CitiesPage = lazy(() => import('./pages/CitiesPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const StoppedVisitorsPage = lazy(() => import('./pages/StoppedVisitorsPage'));
const DeletedVisitorsPage = lazy(() => import('./pages/DeletedVisitorsPage'));
const DynamiqueEvangelisationPage = lazy(() => import('./pages/DynamiqueEvangelisationPage'));
const EvangelisationWorkspacePage = lazy(() => import('./pages/EvangelisationWorkspacePage'));
const EvangelisationRemontéesPage = lazy(() => import('./pages/EvangelisationRemontéesPage'));
const SecteursPage = lazy(() => import('./pages/SecteursPage'));
const DashboardSuperviseurPromosPage = lazy(() => import('./pages/DashboardSuperviseurPromosPage'));
const DashboardResponsableSecteurPage = lazy(() => import('./pages/DashboardResponsableSecteurPage'));
const MarquerPresenceBergersPage = lazy(() => import('./pages/MarquerPresenceBergersPage'));
const HistoriquePresenceBergersPage = lazy(() => import('./pages/HistoriquePresenceBergersPage'));
const TrouverMaFIPage = lazy(() => import('./pages/TrouverMaFIPage'));
const IntroductionFIPage = lazy(() => import('./pages/IntroductionFIPage'));
const DashboardSuperAdminCompletPage = lazy(() => import('./pages/DashboardSuperAdminCompletPage'));
const GestionPermissionsDashboardPage = lazy(() => import('./pages/GestionPermissionsDashboardPage'));
const CulteStatsPage = lazy(() => import('./pages/CulteStatsPage'));
const AccesSpecifiquesPage = lazy(() => import('./pages/AccesSpecifiquesPage'));
const AccesBergersEglisePage = lazy(() => import('./pages/AccesBergersEglisePage'));
const BergersEglisePublicDashboardPage = lazy(() => import('./pages/BergersEglisePublicDashboardPage'));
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
const SelectBergeriePage = lazy(() => import('./pages/SelectBergeriePage'));
const BergerieDashboardPage = lazy(() => import('./pages/BergerieDashboardPage'));
const SuiviDisciplesPage = lazy(() => import('./pages/SuiviDisciplesPage'));
const ReproductionPage = lazy(() => import('./pages/ReproductionPage'));
// Public Bergerie Pages (identical UI to authenticated)
const PublicBergerieDashboardPage = lazy(() => import('./pages/PublicBergerieDashboardPage'));
const PublicBergerieVisitorsPage = lazy(() => import('./pages/PublicBergerieVisitorsPage'));
const PublicBergerieVisitorsTablePage = lazy(() => import('./pages/PublicBergerieVisitorsTablePage'));
const PublicBergerieSuiviDisciplesPage = lazy(() => import('./pages/PublicBergerieSuiviDisciplesPage'));
const PublicBergerieReproductionPage = lazy(() => import('./pages/PublicBergerieReproductionPage'));
const PublicBergerieMarquerPresencesPage = lazy(() => import('./pages/PublicBergerieMarquerPresencesPage'));
const PublicBergerieVisitorDetailPage = lazy(() => import('./pages/PublicBergerieVisitorDetailPage'));
const BergeriesPublicPage = lazy(() => import('./pages/BergeriesPublicPage'));
const PCNCPage = lazy(() => import('./pages/PCNCPage'));
const SelectVilleStarsPage = lazy(() => import('./pages/SelectVilleStarsPage'));
const SelectVilleBergersEglisePage = lazy(() => import('./pages/SelectVilleBergersEglisePage'));
const BergeriesChoixPage = lazy(() => import('./pages/BergeriesChoixPage'));
const BergeriesDisciplesPage = lazy(() => import('./pages/BergeriesDisciplesPage'));
const BergerieDiscipleDetailPage = lazy(() => import('./pages/BergerieDiscipleDetailPage'));
const MembreBergerieDetailPage = lazy(() => import('./pages/MembreBergerieDetailPage'));
const StrategiesBergeriePage = lazy(() => import('./pages/StrategiesBergeriePage'));
const ComptesRendusBergeriePage = lazy(() => import('./pages/ComptesRendusBergeriePage'));
const EJPPage = lazy(() => import('./pages/EJPPage'));
const EJPCultesPage = lazy(() => import('./pages/EJPCultesPage'));
const EJPPlanningExhortationPage = lazy(() => import('./pages/EJPPlanningExhortationPage'));
const AccesBergeriesAdminPage = lazy(() => import('./pages/AccesBergeriesAdminPage'));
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
        <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/my-presents" element={<MyPresentsPage />} />
          <Route path="/introduction-fi" element={<IntroductionFIPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/visitors" element={<VisitorsPage />} />
          <Route path="/visitors-table" element={<VisitorsTablePage />} />
          <Route path="/visitor/:id" element={<VisitorDetailPage />} />
          <Route path="/marquer-presences" element={<MarquerPresencesPage />} />
          <Route path="/referents" element={<ReferentsPage />} />
          <Route path="/cities" element={<CitiesPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/stopped-visitors" element={<StoppedVisitorsPage />} />
          <Route path="/deleted-visitors" element={<DeletedVisitorsPage />} />

          
          {/* Dynamique Évangélisation Routes (public - no auth) */}
          <Route path="/dynamique-evangelisation" element={<DynamiqueEvangelisationPage />} />
          <Route path="/evangelisation/workspace/:ville" element={<EvangelisationWorkspacePage />} />
          <Route path="/evangelisation/remontees" element={<EvangelisationRemontéesPage />} />
          <Route path="/vue-evangelisation" element={<VueEvangelisationDashboardPage />} />
          
          {/* Familles d'Impact Routes - NOUVEAU MODULE */}
          <Route path="/familles-impact" element={<FamillesImpactSelectVillePage />} />
          <Route path="/familles-impact/dashboard" element={<FIDashboardPage />} />
          <Route path="/familles-impact/dashboard/:ville" element={<FIDashboardPage />} />
          <Route path="/familles-impact/:ville" element={<FamillesImpactListePage />} />
          <Route path="/familles-impact/:ville/:fiId" element={<FamilleImpactDetailNewPage />} />
          <Route path="/fi/recensement" element={<FIRecensementPage />} />
          <Route path="/fi/remontees" element={<FIRemonteesPage />} />
          <Route path="/trouver-ma-fi" element={<TrouverMaFIPage />} />
          
          {/* Legacy FI routes - redirect to new module */}
          <Route path="/familles-impact/secteurs" element={<SecteursPage />} />
          <Route path="/dashboard-superviseur-promos" element={<DashboardSuperviseurPromosPage />} />
          <Route path="/berger-presences" element={<MarquerPresenceBergersPage />} />
          <Route path="/berger-presences/historique" element={<HistoriquePresenceBergersPage />} />
          
          {/* BERGERIES - Page de choix (Promotions vs Groupes de disciples) */}
          <Route path="/bergeries" element={<BergeriesChoixPage />} />
          <Route path="/bergeries-choix" element={<BergeriesChoixPage />} />
          <Route path="/bergeries/strategies" element={<StrategiesBergeriePage />} />
          <Route path="/bergeries-promotions" element={<BergeriesPublicPage />} />
          <Route path="/bergeries-select" element={<SelectBergeriePage />} />
          <Route path="/bergeries-dashboard" element={<SelectBergeriePage />} />
          <Route path="/comptes-rendus-bergerie" element={<ComptesRendusBergeriePage />} />
          
          {/* DISCIPOLAT - Familles de Disciple & Faiseurs de Disciple */}
          <Route path="/discipolat/presence" element={<PresenceCultePage />} />
          <Route path="/discipolat" element={<DiscipolatPage />} />
          <Route path="/discipolat/:ville" element={<DiscipolatPage />} />
          
          {/* MPI - Ministère de la Prière et de l'Intercession */}
          <Route path="/mpi" element={<MPIPage />} />
          
          {/* BERGERIES - Groupes de Disciples */}
          <Route path="/bergeries-disciples" element={<BergeriesDisciplesPage />} />
          <Route path="/bergerie-disciple/:id" element={<BergerieDiscipleDetailPage />} />
          <Route path="/bergeries-disciples/:bergerieId/membre/:membreId" element={<MembreBergerieDetailPage />} />
          
          {/* EJP - Église des Jeunes Prodiges */}
          <Route path="/ejp" element={<EJPPage />} />
          <Route path="/ejp/cultes" element={<EJPCultesPage />} />
          <Route path="/ejp/planning-exhortation" element={<EJPPlanningExhortationPage />} />
          
          {/* Accès Admin aux Bergeries (Superadmin/Pasteur) */}
          <Route path="/admin/bergeries" element={<AccesBergeriesAdminPage />} />
          <Route path="/admin/bergerie/dashboard" element={<BergerieDashboardPage />} />
          
          {/* Public Bergerie Routes - UI identique à l'authentifié */}
          <Route path="/bergerie/dashboard" element={<PublicBergerieDashboardPage />} />
          <Route path="/bergerie/visitors" element={<PublicBergerieVisitorsPage />} />
          <Route path="/bergerie/visitor/:id" element={<PublicBergerieVisitorDetailPage />} />
          <Route path="/bergerie/visitors-table" element={<PublicBergerieVisitorsTablePage />} />
          <Route path="/bergerie/suivi-disciples" element={<PublicBergerieSuiviDisciplesPage />} />
          <Route path="/bergerie/reproduction" element={<PublicBergerieReproductionPage />} />
          <Route path="/bergerie/marquer-presences" element={<PublicBergerieMarquerPresencesPage />} />
          
          {/* Legacy routes - redirect to new public routes */}
          <Route path="/suivi-disciples" element={<SuiviDisciplesPage />} />
          <Route path="/reproduction" element={<ReproductionPage />} />
          
          {/* PCNC - Parcours de Croissance */}
          <Route path="/pcnc" element={<PCNCPage />} />
          <Route path="/pcnc/:classeId" element={<PCNCPage />} />
          
          {/* Ministère des Stars - Sélecteur de ville public */}
          <Route path="/select-ville-stars" element={<SelectVilleStarsPage />} />
          
          {/* Accès Bergers Église - Sélecteur de ville public */}
          <Route path="/select-ville-bergers-eglise" element={<SelectVilleBergersEglisePage />} />
          
          <Route path="/familles-impact/dashboard-responsable-secteur" element={<DashboardResponsableSecteurPage />} />
          <Route path="/dashboard-pasteur" element={<DashboardSuperAdminCompletPage />} />
          {/* Redirection : Ancienne page -> Nouvelle page complète */}
          <Route path="/dashboard-superadmin" element={<DashboardSuperAdminCompletPage />} />
          <Route path="/dashboard-superadmin-complet" element={<DashboardSuperAdminCompletPage />} />
          <Route path="/gestion-permissions-dashboard" element={<GestionPermissionsDashboardPage />} />
          <Route path="/culte-stats" element={<CulteStatsPage />} />
          <Route path="/acces-specifiques" element={<AccesSpecifiquesPage />} />
          <Route path="/acces-bergers-eglise" element={<AccesBergersEglisePage />} />
          <Route path="/acces-bergers-eglise/dashboard" element={<BergersEglisePublicDashboardPage />} />
          <Route path="/select-department" element={<SelectDepartmentPage />} />
          <Route path="/select-account" element={<SelectAccountPage />} />
          <Route path="/select-ville" element={<SelectVillePage />} />
          <Route path="/gestion-acces" element={<GestionAccesPage />} />
          <Route path="/attribution-pilotes" element={<AttributionPilotesPage />} />
          <Route path="/admin-data" element={<AdminDataPage />} />
          <Route path="/affectation-responsables-secteur" element={<AffectationResponsablesSecteurPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          
          
          {/* Ministère des STARS */}
          <Route path="/ministere-stars-login" element={<MinistereStarsLoginPage />} />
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
          <Route path="/admin/database" element={<DatabaseExplorerPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
      </SelectedCityProvider>
      </CitiesProvider>
      </AuthProvider>
    </div>
  );
}

export default App;
