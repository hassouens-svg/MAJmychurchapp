import React from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowUpRight, BarChart3, BookOpen, Church, Flame, Heart, LogOut, Star, TrendingUp, UserCheck, Users,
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
    { id: 'accueil', path: '/visitors', title: 'Accueil & Intégration', text: 'Nouveaux arrivants et statistiques des cultes', icon: UserCheck, tone: 'bg-sky-50 text-sky-600', bar: 'bg-sky-500' },
    { id: 'promotions', path: '/bergeries', title: 'Promotions & Discipolat', text: 'Suivi des promos et des familles de disciples', icon: TrendingUp, tone: 'bg-violet-50 text-violet-600', bar: 'bg-violet-500' },
    { id: 'familles-impact', path: '/familles-impact', title: "Familles d'Impact", text: 'Cellules de maison, membres et réunions', icon: Users, tone: 'bg-emerald-50 text-emerald-600', bar: 'bg-emerald-500' },
    { id: 'evangelisation', path: '/dynamique-evangelisation', title: 'Évangélisation', text: 'Sorties, âmes touchées et nouvelles naissances', icon: Flame, tone: 'bg-rose-50 text-rose-600', bar: 'bg-rose-500' },
    { id: 'mpi', path: '/mpi', title: 'Prière (MPI)', text: 'Tour et chaîne de prière, planning', icon: BookOpen, tone: 'bg-orange-50 text-orange-600', bar: 'bg-orange-500' },
    { id: 'ministere-stars', path: '/select-ville-stars', title: 'Ministère des Stars', text: 'Serviteurs, départements et plannings', icon: Star, tone: 'bg-amber-50 text-amber-600', bar: 'bg-amber-400' },
    { id: 'tableau-de-bord', path: '/tableau-de-bord', title: 'Tableau de bord', text: 'Toutes les analyses, église par église', icon: BarChart3, tone: 'bg-indigo-50 text-indigo-600', bar: 'bg-indigo-500' },
    { id: 'bergers-eglise', path: '/select-ville-bergers-eglise', title: "Bergers d'Église", text: 'La vue complète de votre ville', icon: Church, tone: 'bg-fuchsia-50 text-fuchsia-600', bar: 'bg-fuchsia-500' },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#f5f6fa] text-slate-900">
      <BandeauDefilant canEdit={isSuperAdmin} />

      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-8">
          <div className="flex items-center gap-3">
            <img src="/logo-icc.png" alt="" className="h-9 w-9 rounded-md object-cover" />
            <div className="leading-tight">
              <p className="text-[15px] font-semibold tracking-tight">MyChurchApp</p>
              <p className="text-xs text-slate-500">ICC BFC-Italie</p>
            </div>
          </div>
          <button type="button" onClick={logout}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50">
            <LogOut className="h-4 w-4" /><span className="hidden sm:inline">Se déconnecter</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-14 sm:px-8">
        <section className="relative flex flex-col items-center pb-8 pt-9 text-center animate-fade-in-up sm:pb-10 sm:pt-12">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-0 mx-auto h-56 max-w-2xl bg-[radial-gradient(closest-side,hsl(var(--primary)/0.10),transparent)]" />
          <img src="/logo-icc.png" alt="Logo Impact Centre Chrétien" className="logo-tile relative mb-5 h-[72px] w-[72px] rounded-lg object-cover shadow-[0_10px_30px_-12px_rgba(60,20,150,0.55)] sm:h-20 sm:w-20" />
          <p className="relative text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">Impact Centre Chrétien</p>
          <h1 className="relative mt-2 text-[30px] font-bold leading-tight tracking-tight text-slate-900 sm:text-[40px]">ICC BFC-Italie</h1>
          <p className="relative mt-2 max-w-md text-[15px] leading-relaxed text-slate-500 text-balance">
            Bourgogne-Franche-Comté et Italie — choisissez un espace pour commencer.
          </p>
        </section>

        <section aria-labelledby="dept-title" className="animate-fade-in-up" style={{ animationDelay: '0.08s' }}>
          <h2 id="dept-title" className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Espaces</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {departments.map((d) => {
              const Icon = d.icon;
              return (
                <button key={d.id} type="button" onClick={() => navigate(d.path)} data-testid={`dept-card-${d.id}`}
                  className="group relative flex min-h-[138px] flex-col overflow-hidden rounded-lg border border-slate-200 bg-white p-4 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_12px_28px_-14px_rgba(16,24,40,0.28)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 sm:min-h-[156px] sm:p-5">
                  <span aria-hidden className={`absolute inset-x-0 top-0 h-[3px] ${d.bar} opacity-80 transition group-hover:opacity-100`} />
                  <span className="flex items-start justify-between">
                    <span className={`flex h-10 w-10 items-center justify-center rounded-md ${d.tone}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-slate-600" />
                  </span>
                  <span className="mt-auto pt-4">
                    <span className="block text-[15px] font-semibold leading-snug tracking-tight">{d.title}</span>
                    <span className="mt-1 line-clamp-2 block text-[12.5px] leading-snug text-slate-500 sm:text-[13px]">{d.text}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white px-5 py-7 text-center">
        <div className="mx-auto max-w-3xl space-y-1.5">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800"><Heart className="h-4 w-4 text-primary" />MyChurchApp</p>
          <p className="text-[13px] leading-relaxed text-slate-500">
            Application web de gestion d'église développée par <span className="font-medium text-slate-700">Impact Centre Chrétien Dijon</span>,
            sous la supervision du <span className="font-medium text-slate-700">Pasteur Narcisse HAMY</span>.
          </p>
          <p className="text-xs text-slate-400">© {new Date().getFullYear()} ICC BFC-Italie</p>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;
