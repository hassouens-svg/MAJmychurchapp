import React from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  BarChart3, BookOpen, ChevronRight, Church, Flame, Heart, LogOut, Star, TrendingUp, UserCheck, Users,
} from 'lucide-react';
import { getUser, logout } from '../utils/api';
import BandeauDefilant from '../components/BandeauDefilant';

const HomePage = () => {
  const navigate = useNavigate();
  const isSuperAdmin = getUser()?.role === 'super_admin';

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
    { id: 'accueil', path: '/visitors', title: 'Accueil & Intégration', text: 'Nouveaux arrivants et statistiques des cultes', icon: UserCheck, tone: 'from-sky-500 to-blue-600' },
    { id: 'promotions', path: '/bergeries', title: 'Promotions & Discipolat', text: 'Suivi des promos et des familles de disciples', icon: TrendingUp, tone: 'from-violet-500 to-purple-700' },
    { id: 'familles-impact', path: '/familles-impact', title: "Familles d'Impact", text: 'Cellules de maison, membres et réunions', icon: Users, tone: 'from-emerald-500 to-green-700' },
    { id: 'evangelisation', path: '/dynamique-evangelisation', title: 'Évangélisation', text: 'Sorties, âmes touchées et nouvelles naissances', icon: Flame, tone: 'from-rose-500 to-red-600' },
    { id: 'mpi', path: '/mpi', title: 'Prière (MPI)', text: 'Tour et chaîne de prière, planning', icon: BookOpen, tone: 'from-amber-500 to-orange-600' },
    { id: 'ministere-stars', path: '/select-ville-stars', title: 'Ministère des Stars', text: 'Serviteurs, départements et plannings', icon: Star, tone: 'from-yellow-400 to-amber-500' },
    { id: 'tableau-de-bord', path: '/tableau-de-bord', title: 'Tableau de bord', text: 'Toutes les analyses, église par église', icon: BarChart3, tone: 'from-indigo-500 to-indigo-700' },
    { id: 'bergers-eglise', path: '/select-ville-bergers-eglise', title: "Bergers d'Église", text: 'La vue complète de votre ville', icon: Church, tone: 'from-fuchsia-500 to-pink-600' },
  ];

  return (
    <div className="relative min-h-screen overflow-hidden bg-brand-gradient text-white">
      <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[480px] w-[480px] rounded-full bg-fuchsia-400/20 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -left-40 top-1/3 h-[420px] w-[420px] rounded-full bg-indigo-400/20 blur-3xl" />

      <BandeauDefilant canEdit={isSuperAdmin} />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
        <div className="flex items-center gap-3">
          <img src="/logo-icc.png" alt="" className="logo-blend sm" />
          <div className="leading-tight">
            <p className="text-[15px] font-semibold tracking-tight">MyChurchApp</p>
            <p className="text-xs text-white/60">ICC BFC-Italie</p>
          </div>
        </div>
        <button type="button" onClick={logout}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 text-sm font-medium backdrop-blur transition hover:bg-white/20 sm:px-4">
          <LogOut className="h-4 w-4" /><span className="hidden sm:inline">Se déconnecter</span>
        </button>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-5 pb-16 sm:px-8">
        <section className="flex flex-col items-center pb-8 pt-4 text-center animate-fade-in-up sm:pb-10 sm:pt-6">
          <img src="/logo-icc.png" alt="Logo Impact Centre Chrétien" className="logo-blend lg mb-3" />
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-white/60">Impact Centre Chrétien</p>
          <h1 className="mt-2 text-[34px] font-bold leading-tight tracking-tight sm:text-5xl">ICC BFC-Italie</h1>
          <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/70 text-balance sm:text-base">
            Bourgogne-Franche-Comté et Italie — choisissez un espace pour commencer.
          </p>
        </section>

        <section aria-labelledby="dept-title" className="animate-fade-in-up" style={{ animationDelay: '0.08s' }}>
          <h2 id="dept-title" className="sr-only">Départements</h2>
          <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2 sm:gap-3 lg:grid-cols-4">
            {departments.map((d) => {
              const Icon = d.icon;
              return (
                <button key={d.id} type="button" onClick={() => navigate(d.path)} data-testid={`dept-card-${d.id}`}
                  className="group flex items-center gap-3 rounded-xl bg-white px-3.5 py-3 text-left text-slate-900 shadow-[0_8px_22px_-12px_rgba(15,10,60,0.5)] ring-1 ring-black/5 transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-14px_rgba(15,10,60,0.6)] focus:outline-none focus-visible:ring-4 focus-visible:ring-white/50">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${d.tone} text-white shadow-sm`}>
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold leading-tight tracking-tight">{d.title}</span>
                    <span className="mt-0.5 block truncate text-[12px] leading-snug text-slate-500">{d.text}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500" />
                </button>
              );
            })}
          </div>
        </section>

      </main>

      <footer className="relative z-10 border-t border-white/10 px-5 py-8 text-center">
        <div className="mx-auto max-w-3xl space-y-1.5">
          <p className="inline-flex items-center gap-2 text-sm font-semibold"><Heart className="h-4 w-4 text-white/60" />MyChurchApp</p>
          <p className="text-[13px] leading-relaxed text-white/55">
            Application web de gestion d'église développée par <span className="text-white/80">Impact Centre Chrétien Dijon</span>,
            sous la supervision du <span className="text-white/80">Pasteur Narcisse HAMY</span>.
          </p>
          <p className="text-xs text-white/35">© {new Date().getFullYear()} ICC BFC-Italie</p>
        </div>
      </footer>

    </div>
  );
};

export default HomePage;
