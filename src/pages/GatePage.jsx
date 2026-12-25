import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Building2, Eye, EyeOff, LayoutGrid, Loader2, RefreshCw, ShieldCheck, UserPlus, Wrench } from 'lucide-react';
import { openLoginSession } from '../lib/session';
import { homePathFor } from '../components/RoleHome';

/** Écran d'accès : sobre, une seule connexion pour toute l'application. */
export default function GatePage({ onOpen }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [captcha, setCaptcha] = useState({ image: '', token: '' });
  const [code, setCode] = useState('');
  const [error, setError] = useState(() => { try { const m = sessionStorage.getItem('gate_message'); sessionStorage.removeItem('gate_message'); return m || ''; } catch { return ''; } });
  const [loading, setLoading] = useState(false);
  const [hyper, setHyper] = useState(null); // Niveau 1 : choix de l'espace après connexion

  const loadCaptcha = useCallback(async () => {
    setCode('');
    try {
      const r = await fetch('/api/gate/captcha');
      setCaptcha(r.ok ? await r.json() : { image: '', token: '' });
      if (!r.ok) setError("Le service de connexion n'est pas disponible.");
    } catch { setError("Le service de connexion n'est pas joignable."); }
  }, []);

  useEffect(() => { if (window.hideSplashScreen) window.hideSplashScreen(); loadCaptcha(); }, [loadCaptcha]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email || !password || !code) { setError('Merci de remplir tous les champs.'); return; }
    setLoading(true);
    try {
      const r = await fetch('/api/gate/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, captcha: code, captchaToken: captcha.token }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.status === 401 && data.ticket) {
        // Pas un accès commun : compte personnel créé par le superadmin (ville et rôle attribués au compte)
        const rc = await fetch('/api/auth/connexion-site', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifiant: email, password, ticket: data.ticket }),
        });
        const dc = await rc.json().catch(() => ({}));
        if (!rc.ok) { setError(dc.detail || 'Identifiant ou mot de passe incorrect.'); loadCaptcha(); return; }
        if (dc.hyper) { setHyper(dc); return; }
        openLoginSession(dc.token, dc.user);
        onOpen?.();
        window.location.href = ['super_admin', 'pasteur'].includes(dc.user.role) ? '/' : homePathFor(dc.user);
        return;
      }
      if (!r.ok) { setError(data.detail || 'Connexion impossible.'); loadCaptcha(); return; }
      // Accès communs : l'Hyper Admin peut les avoir coupés
      if (data.acces === 'complet') {
        const rv = await fetch('/api/acces/moi', { headers: { Authorization: `Bearer ${data.token}` } }).catch(() => null);
        if (rv && rv.status === 401) { const dv = await rv.json().catch(() => ({})); setError(dv.detail || 'Cet accès a été désactivé.'); loadCaptcha(); return; }
      }
      openLoginSession(data.token);
      onOpen?.();
      // Rechargement complet : villes, filtres et menus repartent de l'accès choisi.
      // Accès complet (pasteur, direction) : directement le tableau de bord, toutes villes.
      if (data.acces === 'complet') window.location.href = '/tableau-de-bord';
      else window.location.reload();
    } catch { setError('Connexion impossible. Vérifiez votre réseau.'); } finally { setLoading(false); }
  };

  // Espace Technique : pilotage de la plateforme ; Espace Gestion : l'application, toutes les villes
  const ouvrirTechnique = () => {
    sessionStorage.setItem('hyper_token', hyper.token_technique);
    window.location.href = '/hyper-admin';
  };
  const ouvrirGestion = () => {
    sessionStorage.setItem('hyper_token', hyper.token_technique); // pour changer d'église depuis l'Espace Gestion
    openLoginSession(hyper.token_gestion);
    onOpen?.();
    window.location.href = '/tableau-de-bord';
  };

  if (hyper) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f6fa] px-4 py-10">
        <main className="w-full max-w-[640px] animate-fade-in-up" data-testid="choix-espace">
          <div className="mb-8 text-center">
            <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white"><ShieldCheck className="h-6 w-6" /></span>
            <h1 className="text-[26px] font-semibold tracking-tight text-slate-900">Bonjour, Hyper Admin</h1>
            <p className="mt-1.5 text-[15px] text-slate-500">Dans quel espace voulez-vous entrer ?</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <button type="button" onClick={ouvrirTechnique} data-testid="espace-technique"
              className="group flex flex-col items-start rounded-xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-slate-900 hover:shadow-md">
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-900 text-white"><Wrench className="h-5 w-5" /></span>
              <span className="mt-4 text-lg font-semibold text-slate-900">Espace Technique</span>
              <span className="mt-1.5 text-sm leading-relaxed text-slate-600">Églises, modules, accès Key User et STARS, site public, import de données, journal.</span>
            </button>
            <button type="button" onClick={ouvrirGestion} data-testid="espace-gestion"
              className="group flex flex-col items-start rounded-xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[hsl(var(--primary))] hover:shadow-md">
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-[hsl(var(--primary))] text-white"><LayoutGrid className="h-5 w-5" /></span>
              <span className="mt-4 text-lg font-semibold text-slate-900">Espace Gestion</span>
              <span className="mt-1.5 text-sm leading-relaxed text-slate-600">Toutes les villes, tous les tableaux de bord et tous les modules de l'église.</span>
            </button>
          </div>
          <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-slate-400"><Building2 className="h-3.5 w-3.5" />Dans l'Espace Gestion, vous pouvez passer d'une église à l'autre.</p>
        </main>
      </div>
    );
  }

  const field = 'h-11 w-full rounded-md border border-slate-200 bg-white px-3.5 text-[15px] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[hsl(var(--primary))] focus:ring-4 focus:ring-[hsl(var(--primary)/0.12)]';

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f5f6fa] px-4 py-10">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(closest-side,hsl(var(--primary)/0.10),transparent)]" />
      <main className="relative w-full max-w-[400px] animate-fade-in-up">
        <div className="mb-8 flex flex-col items-center text-center">
          <img src="/logo-icc.png" alt="Impact Centre Chrétien" className="logo-tile mb-6 h-[72px] w-[72px] rounded-lg object-cover shadow-[0_10px_30px_-12px_rgba(60,20,150,0.55)]" />
          <h1 className="text-[28px] font-semibold tracking-tight text-slate-900">MyChurchApp</h1>
          <p className="mt-1.5 text-[15px] text-slate-500">Application web de gestion d'église</p>
        </div>

        <form onSubmit={submit} className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-[0_12px_40px_-18px_rgba(16,24,40,0.25)] sm:p-7" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="g-email" className="text-sm font-medium text-slate-700">Identifiant</label>
            <input id="g-email" type="text" autoCapitalize="none" autoComplete="username" inputMode="email" className={field} placeholder="adresse e-mail ou identifiant"
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="g-pass" className="text-sm font-medium text-slate-700">Mot de passe</label>
            <div className="relative">
              <input id="g-pass" type={show ? 'text' : 'password'} autoComplete="current-password" className={`${field} pr-11`}
                value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:text-slate-700">
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="g-code" className="text-sm font-medium text-slate-700">Vérification</label>
            <div className="flex items-center gap-2">
              <div className="flex h-14 flex-1 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-50">
                {captcha.image ? <img src={captcha.image} alt="Code de vérification à recopier" className="h-14 w-auto select-none" draggable={false} /> : <Loader2 className="h-5 w-5 animate-spin text-slate-400" />}
              </div>
              <button type="button" onClick={loadCaptcha} aria-label="Nouveau code" className="flex h-14 w-12 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800">
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
            <input id="g-code" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={5} placeholder="Recopiez les 5 caractères"
              className={`${field} uppercase tracking-[0.3em] placeholder:normal-case placeholder:tracking-normal`} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </div>

          {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

          <button type="submit" disabled={loading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[hsl(var(--primary))] text-[15px] font-medium text-white shadow-sm transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            Se connecter
          </button>
        </form>

        <a href="/register" className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-md border border-slate-200 bg-white text-[15px] font-medium text-slate-700 transition hover:bg-slate-50">
          <UserPlus className="h-4 w-4" />Nouveau à l'église ? Inscrivez-vous
        </a>
        <a href="/guide-utilisation.pdf" download="Guide-MyChurchApp.pdf" data-testid="telecharger-guide"
          className="mt-3 flex items-center justify-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-800">
          <BookOpen className="h-4 w-4" />Télécharger le guide d'utilisation
        </a>

        <p className="mt-8 text-center text-xs leading-relaxed text-slate-400">
          Développée par <span className="font-medium text-slate-500">Impact Centre Chrétien Dijon</span>
        </p>
      </main>
    </div>
  );
}
