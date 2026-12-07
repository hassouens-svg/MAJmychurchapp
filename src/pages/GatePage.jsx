import React, { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { openSession } from '../lib/session';

/** Écran d'accès : sobre, une seule connexion pour toute l'application. */
export default function GatePage({ onOpen }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [captcha, setCaptcha] = useState({ image: '', token: '' });
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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
      if (!r.ok) { setError(data.detail || 'Connexion impossible.'); loadCaptcha(); return; }
      openSession(data.token);
      onOpen?.();
    } catch { setError('Connexion impossible. Vérifiez votre réseau.'); } finally { setLoading(false); }
  };

  const field = 'h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-[15px] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[hsl(var(--primary))] focus:ring-4 focus:ring-[hsl(var(--primary)/0.12)]';

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f7f7fb] px-4 py-10">
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-[hsl(var(--primary)/0.10)] blur-3xl" />
      <main className="relative w-full max-w-[400px] animate-fade-in-up">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="logo-orbit mb-6"><div className="logo-disc"><img src="/logo-icc.png" alt="Impact Centre Chrétien" /></div></div>
          <h1 className="text-[28px] font-semibold tracking-tight text-slate-900">MyChurchApp</h1>
          <p className="mt-1.5 text-[15px] text-slate-500">Application web de gestion d'église</p>
        </div>

        <form onSubmit={submit} className="space-y-4 rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-[0_20px_60px_-20px_rgba(40,30,110,0.25)] backdrop-blur sm:p-7" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="g-email" className="text-sm font-medium text-slate-700">Identifiant</label>
            <input id="g-email" type="email" autoComplete="username" inputMode="email" className={field} placeholder="adresse e-mail"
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
              <div className="flex h-14 flex-1 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                {captcha.image ? <img src={captcha.image} alt="Code de vérification à recopier" className="h-14 w-auto select-none" draggable={false} /> : <Loader2 className="h-5 w-5 animate-spin text-slate-400" />}
              </div>
              <button type="button" onClick={loadCaptcha} aria-label="Nouveau code" className="flex h-14 w-12 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800">
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
            <input id="g-code" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={5} placeholder="Recopiez les 5 caractères"
              className={`${field} uppercase tracking-[0.3em] placeholder:normal-case placeholder:tracking-normal`} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </div>

          {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

          <button type="submit" disabled={loading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[hsl(var(--primary))] text-[15px] font-medium text-white shadow-lg shadow-[hsl(var(--primary)/0.3)] transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            Se connecter
          </button>
        </form>

        <p className="mt-8 text-center text-xs leading-relaxed text-slate-400">
          Développée par <span className="font-medium text-slate-500">Impact Centre Chrétien Dijon</span>
        </p>
      </main>
    </div>
  );
}
