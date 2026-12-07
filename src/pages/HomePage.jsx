import React from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Users, TrendingUp, UserCheck, Shield, Church, Heart, Star, BookOpen, QrCode, LogIn, UserPlus, ChevronRight } from 'lucide-react';
import ChatbotAudrey from '../components/ChatbotAudrey';

const HomePage = () => {
  const navigate = useNavigate();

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

  const handleDepartmentChoice = (deptId) => {
    if (deptId === 'acces-specifiques') {
      navigate('/acces-specifiques');
      return;
    }

    // EJP - Église des Jeunes Prodiges
    if (deptId === 'ejp') {
      navigate('/ejp');
      return;
    }

    // MPI - Ministère de la Prière et de l'Intercession
    if (deptId === 'mpi') {
      navigate('/mpi');
      return;
    }
    
    // BERGERIES - Accès direct sans connexion (sélecteur de ville uniquement)
    if (deptId === 'promotions') {
      navigate('/bergeries');
      return;
    }
    
    // ACCÈS BERGERS ÉGLISE - Page de connexion directe
    if (deptId === 'acces-bergers-eglise') {
      navigate('/acces-bergers-eglise');
      return;
    }

    // MINISTÈRE DES STARS - Sélecteur de ville uniquement (sans connexion)
    if (deptId === 'ministere-stars') {
      navigate('/select-ville-stars');
      return;
    }

    // PCNC - Parcours de Croissance
    if (deptId === 'pcnc') {
      navigate('/pcnc');
      return;
    }

    // Évangélisation est public - pas besoin de connexion
    if (deptId === 'evangelisation') {
      navigate('/dynamique-evangelisation');
      return;
    }

    // FAMILLES D'IMPACT - Accès public direct
    if (deptId === 'familles-impact') {
      navigate('/familles-impact');
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      toast.error('Veuillez vous connecter');
      navigate('/login');
      return;
    }

    localStorage.setItem('selected_role', deptId);
    
    if (deptId === 'accueil') {
      navigate('/visitors');
    }
  };

  const departments = [
    {
      id: 'accueil',
      title: 'Accueil et Intégration',
      description: 'Consultation de la liste des nouveaux arrivants',
      icon: UserCheck,
      color: 'from-blue-400 to-blue-600'
    },
    {
      id: 'promotions',
      title: 'Promotions & Discipolat',
      subtitle: '',
      description: '',
      icon: TrendingUp,
      color: 'from-purple-400 to-purple-600'
    },
    {
      id: 'familles-impact',
      title: 'Familles d\'Impact',
      description: 'Gestion des cellules de prière et suivi des membres',
      icon: Users,
      color: 'from-green-400 to-green-600'
    },
    {
      id: 'mpi',
      title: 'MPI',
      subtitle: 'Ministère de la Prière',
      description: 'Programmes et planning de prière',
      icon: BookOpen,
      color: 'from-amber-400 to-orange-600'
    },
    {
      id: 'acces-specifiques',
      title: 'Accès Spécifiques',
      description: 'Tableau de bord Pasteur et Super Admin',
      icon: Shield,
      color: 'from-red-400 to-red-600'
    },
    {
      id: 'acces-bergers-eglise',
      title: 'Accès Bergers d\'Église',
      description: 'Responsables d\'Église - Gestion complète de votre ville',
      icon: Shield,
      color: 'from-purple-400 to-pink-600'
    },
    {
      id: 'evangelisation',
      title: 'Dynamique d\'Évangélisation',
      description: 'Enregistrement des activités d\'évangélisation',
      icon: Heart,
      color: 'from-red-400 to-pink-600'
    },
    {
      id: 'ministere-stars',
      title: 'Ministère des STARS',
      description: 'Suivi et bien-être des stars de l\'église',
      icon: Star,
      color: 'from-yellow-400 to-orange-500'
    }
  ];

  const isLoggedIn = !!localStorage.getItem('token');

  return (
    <div className="relative min-h-screen overflow-hidden bg-brand-gradient text-white">
      {/* Bannière défilante 2026 */}
      <div className="relative z-20 border-b border-white/10 bg-white/5 py-2 text-sm backdrop-blur">
        <div className="overflow-hidden whitespace-nowrap">
          <div className="inline-block animate-marquee">
            {[0, 1].map((k) => (
              <span key={k} className="text-white/90">
                <span className="mx-8"><strong>2026, Année du Discipolat</strong></span>
                <span className="mx-8 text-white/40">•</span>
                <span className="mx-8">Objectif <span className="font-bold text-amber-300">1000</span> disciples affermis du Christ en Bourgogne-Franche-Comté</span>
                <span className="mx-8 text-white/40">•</span>
                <span className="mx-8"><strong>La BFC pour Christ</strong></span>
                <span className="mx-8 text-white/40">•</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Barre du haut */}
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <div className="flex items-center gap-3">
          <img src="/logo-icc.png" alt="ICC" className="h-10 w-10 rounded-xl bg-white p-1 object-contain shadow-lg" />
          <div className="leading-tight">
            <p className="font-semibold tracking-tight">ICC BFC-Italie</p>
            <p className="text-xs text-white/60">MyChurchApp</p>
          </div>
        </div>
        <Button
          onClick={() => navigate(isLoggedIn ? '/select-account' : '/login')}
          className="bg-white text-[hsl(252_55%_20%)] shadow-lg hover:bg-white/90"
          data-testid="login-link-home"
        >
          <LogIn className="h-4 w-4" />
          {isLoggedIn ? 'Mon espace' : 'Se connecter'}
        </Button>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        {/* Hero */}
        <section className="animate-fade-in-up py-8 text-center sm:py-12">
          <div className="mx-auto mb-6 flex h-28 w-28 items-center justify-center rounded-[2rem] bg-white shadow-2xl shadow-black/30 sm:h-32 sm:w-32">
            <img src="/logo-icc.png" alt="Logo ICC" className="h-20 w-20 object-contain sm:h-24 sm:w-24" />
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">ICC BFC-Italie</h1>
          <p className="mx-auto mt-3 max-w-xl text-base text-white/70 sm:text-lg text-balance">
            Impact Centre Chrétien — Bourgogne-Franche-Comté et Italie
          </p>
        </section>

        {/* Départements */}
        <section className="animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
          <h2 className="mb-5 text-center text-sm font-semibold uppercase tracking-widest text-white/60">
            Choisissez votre département
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            {departments.map((dept) => {
              const Icon = dept.icon;
              return (
                <button
                  type="button"
                  key={dept.id}
                  onClick={() => handleDepartmentChoice(dept.id)}
                  data-testid={`dept-card-${dept.id}`}
                  className="group flex items-center gap-4 rounded-2xl bg-white p-4 text-left text-slate-900 shadow-xl shadow-black/20 transition-all hover:-translate-y-0.5 hover:shadow-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-white/40 sm:flex-col sm:items-start sm:p-5"
                >
                  <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${dept.color} shadow-md transition-transform group-hover:scale-105`}>
                    <Icon className="h-6 w-6 text-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold leading-snug">{dept.title}</h3>
                    {dept.subtitle && <p className="text-xs text-slate-500">{dept.subtitle}</p>}
                    {dept.description && <p className="mt-1 text-sm leading-snug text-slate-500">{dept.description}</p>}
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 sm:hidden" />
                </button>
              );
            })}
          </div>
        </section>

        {/* Raccourcis */}
        <section className="mt-6 grid gap-3 sm:grid-cols-3 sm:gap-4 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
          <button
            type="button"
            onClick={() => navigate('/register')}
            data-testid="register-link-home"
            className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 text-left backdrop-blur transition-colors hover:bg-white/15"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400/20"><UserPlus className="h-5 w-5 text-emerald-300" /></div>
            <div>
              <p className="font-semibold">Nouveau à l'église ?</p>
              <p className="text-sm text-white/60">Inscrivez-vous ici</p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => navigate('/my-presents')}
            data-testid="my-presents-link-home"
            className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 text-left backdrop-blur transition-colors hover:bg-white/15"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-400/20"><QrCode className="h-5 w-5 text-indigo-200" /></div>
            <div>
              <p className="font-semibold">My Presents</p>
              <p className="text-sm text-white/60">Badgeage des Stars</p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => navigate('/ejp')}
            className="flex items-center gap-4 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-600 p-4 text-left shadow-lg transition-transform hover:-translate-y-0.5"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/20"><Star className="h-5 w-5" /></div>
            <div>
              <p className="font-semibold">EJP</p>
              <p className="text-sm text-white/80">Église des Jeunes Prodiges</p>
            </div>
          </button>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/10 px-4 py-8 text-center">
        <div className="mx-auto max-w-3xl space-y-2">
          <div className="flex items-center justify-center gap-2">
            <Church className="h-4 w-4 text-white/70" />
            <span className="text-sm font-semibold">ICC BFC-Italie</span>
          </div>
          <p className="text-sm leading-relaxed text-white/60">
            Application développée par <strong className="text-white/80">Impact Centre Chrétien — Campus de Dijon</strong> pour la gestion des
            départements, sous la supervision du <strong className="text-white/80">Pasteur Narcisse HAMY</strong>.
          </p>
          <p className="text-xs text-white/40">© {new Date().getFullYear()} ICC BFC-Italie</p>
        </div>
      </footer>

      <ChatbotAudrey />
    </div>
  );
};

export default HomePage;
