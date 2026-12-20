import React from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Activity, BookOpen, CalendarDays, Heart, Sparkles, LogOut, MapPin, ScrollText, Shield, Star, TrendingUp, UserCheck, UserPlus, Users, UploadCloud, UserCog,
} from 'lucide-react';
import { logout } from '../utils/api';
import { changeCity, currentAccount, gateInfo, leaveAccount } from '../lib/session';
import BandeauDefilant from '../components/BandeauDefilant';
import EvenementsDialog from '../components/EvenementsDialog';
import { moduleActif, useEglise } from '../lib/eglise';

const HomePage = () => {
  const navigate = useNavigate();
  const compte = currentAccount();
  const acces = gateInfo();
  const villeAcces = acces?.acces === 'ville' ? acces.ville : null;
  // Administrateur : l'accès complet de la porte d'entrée, ou un compte super administrateur
  const isSuperAdmin = compte ? compte.role === 'super_admin' : acces?.acces === 'complet';
  const eglise = useEglise();
  const [evenementsOuverts, setEvenementsOuverts] = React.useState(false);

  // Cacher le splash screen dès que la page est montée
  React.useEffect(() => {
    if (window.hideSplashScreen) {
      window.hideSplashScreen();
    }
  }, []);

  // Charger anniversaires et événements en arrière-plan (sans bloquer)
  React.useEffect(() => {
    const loadNotifications = async () => {
      try {
        // Charger en parallèle
        const anniversairesRes = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/stars/anniversaires`).catch(() => null);
        
        // Traiter anniversaires (délai de 3s après le chargement de la page)
        if (anniversairesRes?.ok) {
          const anniversaires = await anniversairesRes.json();
          if (anniversaires?.length > 0) {
            setTimeout(() => {
              anniversaires.slice(0, 3).forEach((anniv, idx) => {
                setTimeout(() => {
                  const villePrefix = anniv.ville ? `${anniv.ville}: ` : '';
                  const nomComplet = `${anniv.prenom} ${anniv.nom || ''}`.trim();
                  const msg = anniv.days_until === 0 
                    ? `🎂 Aujourd'hui : ${villePrefix}${nomComplet}`
                    : `🎂 Dans ${anniv.days_until} jour${anniv.days_until > 1 ? 's' : ''} : ${villePrefix}${nomComplet}`;
                  toast.info(msg, { duration: 4000 });
                }, idx * 2000);
              });
            }, 3000);
          }
        }
        
      } catch (error) {
        console.error('Erreur chargement notifications:', error);
      }
    };
    
    // Charger les notifications après un court délai pour ne pas bloquer le rendu initial
    const timer = setTimeout(loadNotifications, 500);
    return () => clearTimeout(timer);
  }, []);

  const departments = [
    { id: 'accueil', path: '/visitors', title: 'Accueil et Intégration', text: 'Consultation de la liste des nouveaux arrivants', icon: UserCheck, tone: 'from-blue-400 to-blue-600' },
    { id: 'promotions', path: '/bergeries', title: 'Promotions & Discipolat', icon: TrendingUp, tone: 'from-purple-400 to-purple-600' },
    { id: 'familles-impact', path: '/familles-impact', title: "Familles d'Impact", text: 'Gestion des cellules de prière et suivi des membres', icon: Users, tone: 'from-green-400 to-green-600' },
    { id: 'mpi', path: '/mpi', title: 'MPI', sub: 'Ministère de la Prière', text: 'Programmes et planning de prière', icon: BookOpen, tone: 'from-amber-400 to-orange-600' },
    { id: 'tableau-de-bord', path: '/tableau-de-bord', title: 'Tableau de bord', text: 'Direction : tous les modules, base des fidèles', icon: Shield, tone: 'from-red-400 to-red-600' },
    { id: 'bergers-eglise', path: '/select-ville-bergers-eglise', title: "Accès Bergers d'Église", text: "Responsables d'Église - Gestion complète de votre ville", icon: Shield, tone: 'from-fuchsia-400 to-pink-600' },
    { id: 'evangelisation', path: '/dynamique-evangelisation', title: "Dynamique d'Évangélisation", text: "Enregistrement des activités d'évangélisation", icon: Heart, tone: 'from-rose-400 to-pink-600' },
    { id: 'ministere-stars', path: '/select-ville-stars', title: 'Ministère des STARS', text: "Suivi et bien-être des stars de l'église", icon: Star, tone: 'from-yellow-400 to-orange-500' },
    { id: 'matrice', path: '/matrice-competences', title: 'Matrice de compétence', text: "Les métiers et talents de l'église", icon: Sparkles, tone: 'from-teal-400 to-cyan-600' },
    // Événements et planning de My Events Church (église couplée dans l'espace Hyper Admin)
    ...(eglise.evenements ? [{ id: 'evenements', title: "Événements de l'église", text: 'Prochains événements et planning des activités', icon: CalendarDays, tone: 'from-indigo-400 to-violet-600', ouvrir: () => setEvenementsOuverts(true) }] : []),
    // Accès ville : modules uniquement ; le tableau de bord passe par « Accès Bergers d'Église » avec un compte
  ].filter((d) => !(villeAcces && !compte && d.id === 'tableau-de-bord'))
    // Modules désactivés pour cette église (espace Hyper Admin)
    .filter((d) => moduleActif(eglise, { accueil: 'accueil', matrice: 'matrice' }[d.id] || d.id))
    .filter((d) => !(d.id === 'matrice' && eglise?.principale)); // l'église mère : sur le site public (Nos compétences)

  return (
    <div className="flex min-h-screen flex-col bg-[linear-gradient(135deg,#25368a_0%,#2f3590_45%,#4b2a8c_100%)] text-white">
      <BandeauDefilant canEdit={isSuperAdmin} />

      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-4 sm:px-8">
        <div className="flex items-center gap-3">
          <img src="/logo-icc.png" alt="" className="h-9 w-9 rounded-md object-cover shadow-md" />
          <div className="leading-tight">
            <p className="text-[15px] font-semibold tracking-tight">MyChurchApp</p>
            <p className="text-xs text-white/65">{eglise.nom}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {villeAcces && !compte && (
            <button type="button" onClick={changeCity} title="Changer de ville" data-testid="changer-ville"
              className="inline-flex h-9 items-center gap-2 rounded-md border border-white/25 bg-white/10 px-3 text-sm font-medium transition hover:bg-white/20">
              <MapPin className="h-4 w-4" /><span>{villeAcces}</span><span className="hidden text-white/60 sm:inline">· changer</span>
            </button>
          )}
          {(compte || isSuperAdmin) && (
            <>
              {isSuperAdmin && (
                <>
                  <button type="button" onClick={() => navigate('/utilisation')} title="Fréquentation, fonctions utilisées, erreurs"
                    className="inline-flex h-9 items-center gap-2 rounded-md border border-white/25 bg-white/10 px-3 text-sm font-medium transition hover:bg-white/20">
                    <Activity className="h-4 w-4" /><span className="hidden md:inline">Utilisation</span>
                  </button>
                  <button type="button" onClick={() => navigate('/journaux')} title="Journal des connexions et modifications"
                    className="inline-flex h-9 items-center gap-2 rounded-md border border-white/25 bg-white/10 px-3 text-sm font-medium transition hover:bg-white/20">
                    <ScrollText className="h-4 w-4" /><span className="hidden md:inline">Journaux</span>
                  </button>
                  <button type="button" onClick={() => navigate('/import-donnees')} title="Envoyer un fichier de données"
                    className="inline-flex h-9 items-center gap-2 rounded-md border border-white/25 bg-white/10 px-3 text-sm font-medium transition hover:bg-white/20">
                    <UploadCloud className="h-4 w-4" /><span className="hidden md:inline">Import</span>
                  </button>
                </>
              )}
              {compte && (
              <button type="button" onClick={() => leaveAccount('/')} title="Quitter ce compte (l'application reste ouverte)"
                className="inline-flex h-9 items-center gap-2 rounded-md border border-white/25 bg-white/10 px-3 text-sm font-medium transition hover:bg-white/20">
                <UserCog className="h-4 w-4" /><span className="hidden sm:inline">{compte.username} · quitter</span>
              </button>
              )}
            </>
          )}
          <button type="button" onClick={logout}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-white/25 bg-white/10 px-3 text-sm font-medium transition hover:bg-white/20">
            <LogOut className="h-4 w-4" /><span className="hidden sm:inline">Se déconnecter</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-14 sm:px-8">
        <section className="flex flex-col items-center pb-8 pt-4 text-center animate-fade-in-up sm:pb-10">
          <img src="/logo-icc.png" alt="Logo Impact Centre Chrétien" className="logo-tile mb-5 h-20 w-20 rounded-xl object-cover shadow-[0_14px_34px_-12px_rgba(0,0,0,0.55)]" />
          <h1 className="text-[34px] font-extrabold uppercase leading-tight tracking-tight sm:text-[56px]">{eglise.nom}</h1>
          {eglise.principale && <p className="mt-2 text-[15px] text-white/85 sm:text-[20px]">Impact Centre Chrétien - Bourgogne-Franche-Comté et Italie</p>}
          <h2 className="mt-8 text-[20px] font-bold sm:mt-12 sm:text-[28px]">Choisissez votre département</h2>
        </section>

        <section aria-label="Départements" className="animate-fade-in-up" style={{ animationDelay: '0.08s' }}>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {departments.map((d) => {
              const Icon = d.icon;
              return (
                <button key={d.id} type="button" onClick={() => (d.ouvrir ? d.ouvrir() : navigate(d.path))} data-testid={`dept-card-${d.id}`}
                  className="group flex min-h-[190px] flex-col items-center rounded-[14px] bg-[#f4f4f8] px-3 pb-5 pt-5 text-center text-slate-900 shadow-[0_10px_30px_-10px_rgba(10,10,50,0.45)] transition duration-200 hover:-translate-y-1 hover:bg-white hover:shadow-[0_18px_40px_-12px_rgba(10,10,50,0.55)] focus:outline-none focus-visible:ring-4 focus-visible:ring-white/50 sm:min-h-[248px] sm:px-6 sm:pt-6">
                  <span className={`flex h-14 w-14 items-center justify-center rounded-[14px] bg-gradient-to-br ${d.tone} text-white shadow-md transition-transform duration-200 group-hover:scale-105 sm:h-20 sm:w-20`}>
                    <Icon className="h-7 w-7 sm:h-10 sm:w-10" strokeWidth={2} />
                  </span>
                  <span className="mt-4 text-[16px] font-bold leading-snug sm:mt-5 sm:text-[22px]">{d.title}</span>
                  {d.sub && <span className="mt-1 text-[12px] italic text-slate-500 sm:text-[14px]">{d.sub}</span>}
                  {d.text && <span className="mt-2 text-[13px] leading-relaxed text-slate-600 sm:text-[17px]">{d.text}</span>}
                </button>
              );
            })}
          </div>
        </section>

        <section className="mt-10 flex flex-col items-center gap-3 text-center animate-fade-in-up" style={{ animationDelay: '0.12s' }}>
          <button type="button" onClick={() => navigate('/register')} data-testid="nouveau-arrivant"
            className="inline-flex h-12 items-center gap-2 rounded-[12px] bg-white px-7 text-[16px] font-semibold text-[#2f3590] shadow-[0_10px_30px_-10px_rgba(10,10,50,0.55)] transition hover:-translate-y-0.5 hover:bg-[#f4f4f8] sm:h-14 sm:text-[18px]">
            <UserPlus className="h-5 w-5" />Nouveau à l'église ?
          </button>
          <p className="text-sm text-white/70">Laissez-nous vos coordonnées, nous prendrons contact avec vous.</p>
          <a href="/guide-utilisation.pdf" download="Guide-MyChurchApp.pdf" data-testid="telecharger-guide"
            className="mt-3 inline-flex h-11 items-center gap-2 rounded-[12px] border border-white/30 px-5 text-[15px] font-medium text-white transition hover:bg-white/10">
            <BookOpen className="h-4 w-4" />Télécharger le guide d'utilisation
          </a>
        </section>
      </main>

      <EvenementsDialog open={evenementsOuverts} onOpenChange={setEvenementsOuverts} nomEglise={eglise.nom} />

      <footer className="border-t border-white/10 px-5 py-7 text-center">
        <div className="mx-auto max-w-3xl space-y-1.5">
          <p className="inline-flex items-center gap-2 text-sm font-semibold"><Heart className="h-4 w-4 text-white/70" />MyChurchApp</p>
          <p className="text-[13px] leading-relaxed text-white/65">
            Application web de gestion d'église développée par <span className="text-white/90">Impact Centre Chrétien Dijon</span>,
            sous la supervision du <span className="text-white/90">Pasteur Narcisse HAMY</span>.
          </p>
          <p className="text-xs text-white/45">
            © {new Date().getFullYear()} {eglise.nom}
          </p>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;
