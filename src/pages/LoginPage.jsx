import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { login, isAuthenticated } from '../utils/api';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Eye, EyeOff, Loader2, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';

const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Récupérer l'URL de retour et le username pré-rempli depuis le state
  const returnTo = location.state?.returnTo;
  const prefillUsername = location.state?.prefillUsername;

  useEffect(() => {
    if (prefillUsername) {
      setUsername(prefillUsername);
    }
  }, [prefillUsername]);

  useEffect(() => {
    if (isAuthenticated()) {
      navigate(returnTo || '/dashboard');
    }
  }, [navigate, returnTo]);

  const handleLogin = async (e) => {
    e.preventDefault();
    
    if (!username || !password) {
      toast.error('Veuillez remplir tous les champs');
      return;
    }

    setLoading(true);
    try {
      // La ville est déjà attribuée au compte, pas besoin de la sélectionner
      const result = await login(username, password, 'auto', null);
      
      toast.success('Connexion réussie!');
      
      // Clear session storage
      sessionStorage.removeItem('selectedCity');
      sessionStorage.removeItem('selectedDepartment');
      
      // PRIORITY 1: Use returnTo from location state if exists
      if (returnTo) {
        navigate(returnTo);
        return;
      }
      
      // Check if there's a redirect destination stored
      const redirectAfterLogin = sessionStorage.getItem('redirectAfterLogin');
      sessionStorage.removeItem('redirectAfterLogin');
      
      // PRIORITY 2: Use redirectAfterLogin if it exists
      if (redirectAfterLogin) {
        navigate(redirectAfterLogin);
        return;
      }
      
      // Default navigation based on role
      const role = result.user.role;
      
      if (role === 'super_admin') {
        navigate('/select-account');
      } else if (role === 'pasteur') {
        navigate('/select-account');
      } else if (role === 'superviseur_promos') {
        navigate('/dashboard-superviseur-promos');
      } else if (role === 'responsable_eglise') {
        navigate('/dashboard');
      } else if (role === 'berger' || role === 'promotions') {
        navigate('/dashboard');
      } else if (role === 'accueil') {
        navigate('/visitors');
      } else if (role === 'star' || role === 'respo_departement') {
        navigate('/ministere-stars/dashboard');
      } else {
        navigate('/dashboard');
      }
      
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Identifiants incorrects');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Panneau identité (desktop) */}
      <div className="relative hidden overflow-hidden bg-brand-gradient p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <img src="/logo-icc.png" alt="ICC" className="h-11 w-11 rounded-xl bg-white p-1 object-contain" />
          <span className="text-lg font-semibold tracking-tight">ICC BFC-Italie</span>
        </div>
        <div className="max-w-md space-y-4">
          <p className="text-sm font-medium uppercase tracking-widest text-white/60">2026 · Année du Discipolat</p>
          <h2 className="text-4xl font-bold leading-tight text-balance">
            Accueillir, suivre et affermir chaque disciple.
          </h2>
          <p className="text-white/70">
            Promotions, Familles d'Impact, évangélisation, prière et ministère des Stars : tout le suivi de l'église au même endroit.
          </p>
        </div>
        <p className="text-xs text-white/50">Impact Centre Chrétien · Bourgogne-Franche-Comté &amp; Italie</p>
      </div>

      {/* Formulaire */}
      <div className="flex items-center justify-center bg-background p-4 sm:p-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center text-center lg:items-start lg:text-left">
            <img src="/logo-icc.png" alt="ICC" className="mb-4 h-16 w-16 rounded-2xl bg-white p-1.5 object-contain shadow-md lg:hidden" />
            <h1 className="text-2xl font-bold tracking-tight">Connexion</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Connectez-vous avec l'identifiant fourni par votre responsable.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Nom d'utilisateur</Label>
              <Input
                id="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="ex. berger_septembre"
                data-testid="username-input"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Mot de passe</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pr-10"
                  data-testid="password-input"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={loading} data-testid="login-button">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {loading ? 'Connexion…' : 'Se connecter'}
            </Button>
          </form>

          <div className="mt-8 flex flex-col items-center gap-2 text-sm">
            <Button variant="ghost" size="sm" onClick={() => navigate('/')}>
              <ArrowLeft className="h-4 w-4" /> Retour à l'accueil
            </Button>
            <p className="text-muted-foreground">
              Nouveau à l'église ?{' '}
              <button type="button" className="font-medium text-primary hover:underline" onClick={() => navigate('/register')}>
                S'inscrire ici
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
