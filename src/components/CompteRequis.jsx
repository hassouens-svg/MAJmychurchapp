import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Loader2, LockKeyhole, LogOut } from 'lucide-react';
import { currentAccount, gateInfo, leaveAccount, loginAccount } from '../lib/session';

export const ROLES = {
  SUPER_ADMIN: ['super_admin'],
  DIRECTION: ['super_admin', 'pasteur'],
  BERGERS: ['super_admin', 'pasteur', 'responsable_eglise'],
};

const LIBELLES = {
  super_admin: 'Administrateur', pasteur: 'Pasteur', responsable_eglise: "Berger d'Église",
};

/**
 * Droits des accès de la porte d'entrée (même règle que le serveur, utils/auth.py) :
 * - accès complet (« Administrateur ») : tout, administration comprise ;
 * - accès ville : les modules seulement ; le tableau de bord et l'espace des Bergers d'Église demandent un compte.
 */
export function accesSessionAutorise(roles) {
  const g = gateInfo();
  if (!g) return false;
  return g.acces !== 'ville' && g.acces !== 'compte';
}

/**
 * Espace protégé : ouvert directement aux accès autorisés de la porte d'entrée ;
 * sinon il faut se connecter avec un compte dont le rôle est autorisé (administration : superadmin).
 */
export default function CompteRequis({ roles = ROLES.SUPER_ADMIN, titre = 'Espace protégé', children }) {
  const compte = currentAccount();
  // Accès STARS : seulement ses modules ; le pilotage est réservé aux Key Users
  if (compte?.niveau === 'stars') return <HorsAcces titre={titre} />;
  if (compte ? roles.includes(compte.role) : accesSessionAutorise(roles)) return children;
  return <ConnexionCompte roles={roles} titre={titre} compte={compte} />;
}

function ConnexionCompte({ roles, titre, compte }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) { setError('Saisissez votre identifiant et votre mot de passe.'); return; }
    setLoading(true); setError('');
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password, city: 'auto' }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setError(d.detail || 'Connexion impossible.'); return; }
      if (!roles.includes(d.user?.role)) {
        setError(`Ce compte (${LIBELLES[d.user?.role] || d.user?.role}) n'a pas accès à cet espace.`);
        return;
      }
      loginAccount(d.token, d.user);
      window.location.reload();
    } catch {
      setError('Connexion impossible. Vérifiez votre réseau.');
    } finally { setLoading(false); }
  };

  const field = 'h-11 w-full rounded-md border border-slate-200 bg-white px-3.5 text-[15px] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[hsl(var(--primary))] focus:ring-4 focus:ring-[hsl(var(--primary)/0.12)]';

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f6fa] px-4 py-10">
      <main className="w-full max-w-[400px] animate-fade-in-up">
        <button type="button" onClick={() => navigate('/')} className="mb-5 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" />Retour aux modules
        </button>
        <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-[0_12px_40px_-18px_rgba(16,24,40,0.25)] sm:p-7">
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-md bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))]">
              <LockKeyhole className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-lg font-semibold leading-tight text-slate-900">{titre}</h1>
              <p className="text-sm text-slate-500">Accès réservé : {roles.map((r) => LIBELLES[r] || r).join(', ')}</p>
            </div>
          </div>

          {compte && (
            <div className="mb-4 flex items-center justify-between gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
              <span>Connecté en tant que <b>{compte.username}</b>, sans accès à cet espace.</span>
              <button type="button" onClick={() => leaveAccount(window.location.pathname)} className="inline-flex shrink-0 items-center gap-1 font-medium hover:underline">
                <LogOut className="h-3.5 w-3.5" />Quitter
              </button>
            </div>
          )}

          <form onSubmit={submit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="c-user" className="text-sm font-medium text-slate-700">Identifiant</label>
              <input id="c-user" autoComplete="username" autoCapitalize="none" className={field} value={username} onChange={(e) => setUsername(e.target.value)} placeholder="nom d'utilisateur" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="c-pass" className="text-sm font-medium text-slate-700">Mot de passe</label>
              <div className="relative">
                <input id="c-pass" type={show ? 'text' : 'password'} autoComplete="current-password" className={`${field} pr-11`} value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" onClick={() => setShow((x) => !x)} aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-2 text-slate-400 hover:text-slate-700">
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[hsl(var(--primary))] text-[15px] font-medium text-white shadow-sm transition hover:brightness-110 disabled:opacity-60">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}Se connecter
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

export function HorsAcces({ titre }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f6fa] px-4">
      <div className="max-w-md rounded-lg border bg-white p-6 text-center shadow-sm">
        <LockKeyhole className="mx-auto h-8 w-8 text-slate-400" />
        <h1 className="mt-3 text-lg font-semibold text-slate-900">{titre}</h1>
        <p className="mt-2 text-sm text-slate-600">Cette page ne fait pas partie de votre accès STARS. Demandez au Key User de votre ville si vous en avez besoin.</p>
        <a href="/" className="mt-5 inline-flex h-10 items-center gap-2 rounded-md bg-[hsl(var(--primary))] px-4 text-sm font-medium text-white"><ArrowLeft className="h-4 w-4" />Mes modules</a>
      </div>
    </div>
  );
}
