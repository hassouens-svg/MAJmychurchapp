import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  AlertTriangle, CheckCircle2, Eye, Mail, Plus, Save, Send, Trash2,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { Button } from '../components/ui/button';
import { Switch } from '../components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';

const API = import.meta.env.VITE_BACKEND_URL || '';
const appel = async (chemin, options = {}) => {
  const r = await fetch(`${API}/api${chemin}`, {
    ...options, headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}`, 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof d.detail === 'string' ? d.detail : 'Action impossible.');
  return d;
};
const champ = 'h-10 rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30';

function CarteType({ t, villes, jours, envoiConfigure, onApercu, onSauve }) {
  const [c, setC] = useState({ actif: t.actif, destinataires: t.destinataires, jour: t.jour });
  const [email, setEmail] = useState('');
  const [ville, setVille] = useState('');
  const [sauve, setSauve] = useState(false);
  const modifie = JSON.stringify(c) !== JSON.stringify({ actif: t.actif, destinataires: t.destinataires, jour: t.jour });

  const ajouter = () => {
    const e = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { toast.error('Adresse e-mail invalide.'); return; }
    if (c.destinataires.some((d) => d.email === e && (d.ville || '') === ville)) return;
    setC({ ...c, destinataires: [...c.destinataires, { email: e, ville: ville || null }] }); setEmail('');
  };
  const enregistrer = async (suite = c) => {
    setSauve(true);
    try { await appel(`/mails/config/${t.id}`, { method: 'PUT', body: JSON.stringify(suite) }); toast.success('Réglages enregistrés.'); onSauve(); } catch (err) { toast.error(err.message); } finally { setSauve(false); }
  };
  const tester = async () => {
    const a = window.prompt("Adresse qui recevra l'e-mail de test :", c.destinataires[0]?.email || '');
    if (!a) return;
    try { await appel(`/mails/test/${t.id}`, { method: 'POST', body: JSON.stringify({ email: a }) }); toast.success(`E-mail de test envoyé à ${a}.`); onSauve(); } catch (err) { toast.error(err.message); }
  };

  return (
    <section className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5" data-testid={`mail-${t.id}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Mail className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">{t.titre}</h3>
          <p className="text-sm text-muted-foreground">{t.description}</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <span className={c.actif ? 'text-emerald-700' : 'text-muted-foreground'}>{c.actif ? 'Activé' : 'Désactivé'}</span>
          <Switch checked={c.actif} onCheckedChange={(v) => { const s = { ...c, actif: v }; setC(s); enregistrer(s); }} aria-label={`Activer ${t.titre}`} data-testid={`activer-${t.id}`} />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">Envoi :</span>
        {t.frequence === 'quotidien' ? <span className="font-medium">chaque soir (s'il y a de nouveaux arrivants)</span> : (
          <>
            <span className="font-medium">chaque</span>
            <select className={`${champ} h-9`} value={c.jour} onChange={(e) => setC({ ...c, jour: Number(e.target.value) })} aria-label="Jour d'envoi">
              {jours.map((j, i) => <option key={j} value={i}>{j}</option>)}
            </select>
          </>
        )}
      </div>

      <div className="mt-4">
        <p className="mb-2 text-sm font-medium">Destinataires ({c.destinataires.length})</p>
        <div className="flex flex-wrap gap-2">
          {c.destinataires.map((d) => (
            <span key={`${d.email}-${d.ville}`} className="inline-flex items-center gap-1.5 rounded-full border bg-muted/40 py-1 pl-3 pr-1 text-sm">
              {d.email}<span className="text-xs text-muted-foreground">· {d.ville || 'toutes les villes'}</span>
              <button type="button" aria-label={`Retirer ${d.email}`} onClick={() => setC({ ...c, destinataires: c.destinataires.filter((x) => x !== d) })}
                className="rounded-full p-1 text-muted-foreground hover:bg-red-50 hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>
            </span>
          ))}
          {!c.destinataires.length && <span className="text-sm text-muted-foreground">Aucun destinataire pour l'instant.</span>}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <input type="email" className={`${champ} min-w-0 flex-[1_1_220px]`} placeholder="prenom.nom@exemple.fr" value={email} onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ajouter(); } }} data-testid={`email-${t.id}`} />
          <select className={champ} value={ville} onChange={(e) => setVille(e.target.value)} aria-label="Ville du destinataire">
            <option value="">Toutes les villes</option>
            {villes.map((v) => <option key={v} value={v}>{v} seulement</option>)}
          </select>
          <Button type="button" variant="outline" onClick={ajouter} data-testid={`ajouter-${t.id}`}><Plus className="mr-1.5 h-4 w-4" />Ajouter</Button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
        <Button type="button" onClick={() => enregistrer()} disabled={!modifie || sauve} data-testid={`enregistrer-${t.id}`}><Save className="mr-1.5 h-4 w-4" />Enregistrer</Button>
        <Button type="button" variant="outline" onClick={() => onApercu(t)}><Eye className="mr-1.5 h-4 w-4" />Aperçu</Button>
        <Button type="button" variant="outline" onClick={tester} disabled={!envoiConfigure} title={envoiConfigure ? '' : "L'envoi n'est pas encore configuré"}><Send className="mr-1.5 h-4 w-4" />Envoyer un test</Button>
        {modifie && <span className="self-center text-xs text-amber-700">Modifications non enregistrées</span>}
      </div>
    </section>
  );
}

/** E-mails automatiques (Administrateur) : activer chaque type et choisir ses destinataires. */
export default function EmailsPage() {
  const [config, setConfig] = useState(null);
  const [historique, setHistorique] = useState([]);
  const [apercu, setApercu] = useState(null);
  const [recharge, setRecharge] = useState(0);

  useEffect(() => {
    appel('/mails/config').then(setConfig).catch((e) => toast.error(e.message));
    appel('/mails/historique').then(setHistorique).catch(() => {});
  }, [recharge]);

  const ouvrirApercu = async (t, ville = '') => {
    setApercu({ t, ville, chargement: true });
    try { const d = await appel(`/mails/apercu/${t.id}${ville ? `?ville=${encodeURIComponent(ville)}` : ''}`); setApercu({ t, ville, ...d }); } catch (e) { toast.error(e.message); setApercu(null); }
  };

  return (
    <AppShell>
      <div className="space-y-5 animate-fade-in">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">E-mails automatiques</h1>
          <p className="text-sm text-muted-foreground">Activez chaque e-mail et choisissez qui le reçoit. Un destinataire peut être limité à une ville.</p>
        </div>

        {config && (
          config.envoi_configure && config.planification ? (
            <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4 shrink-0" />Envoi opérationnel depuis {config.expediteur}, {config.heure}.</p>
          ) : (
            <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="envoi-non-configure">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>L'envoi n'est pas encore branché{!config.envoi_configure ? " (service d'e-mails : clé et adresse d'expédition)" : ''}{!config.planification ? ' (envoi automatique quotidien)' : ''}. Vous pouvez déjà tout régler et voir les aperçus ; les e-mails partiront dès que ce sera branché.</span>
            </p>
          )
        )}

        {!config && <div className="h-64 animate-pulse rounded-2xl bg-muted" />}
        <div className="grid gap-4 2xl:grid-cols-2">
          {config?.types.map((t) => (
            <CarteType key={`${t.id}-${recharge}`} t={t} villes={config.villes} jours={config.jours} envoiConfigure={config.envoi_configure}
              onApercu={ouvrirApercu} onSauve={() => setRecharge((x) => x + 1)} />
          ))}
        </div>

        <section className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
          <h2 className="font-semibold">Derniers envois</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="py-2">Quand</th><th>E-mail</th><th>Destinataires</th><th>Statut</th></tr></thead>
              <tbody className="divide-y">
                {historique.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2 pr-3 whitespace-nowrap">{new Date(e.le).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</td>
                    <td className="pr-3">{e.sujet}</td>
                    <td className="pr-3">{e.destinataires}</td>
                    <td>{e.statut === 'ok' ? <span className="text-emerald-700">Envoyé</span> : <span className="text-red-700">{e.detail || 'Erreurs'}</span>}</td>
                  </tr>
                ))}
                {!historique.length && <tr><td colSpan={4} className="py-6 text-center text-muted-foreground">Aucun e-mail envoyé pour l'instant.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <Dialog open={!!apercu} onOpenChange={(o) => !o && setApercu(null)}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>Aperçu : {apercu?.t.titre}</DialogTitle></DialogHeader>
          {apercu && (
            <div className="space-y-3">
              <select className={champ} value={apercu.ville} onChange={(e) => ouvrirApercu(apercu.t, e.target.value)} aria-label="Ville de l'aperçu">
                <option value="">Toutes les villes</option>
                {config?.villes.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
              {apercu.chargement ? <div className="h-96 animate-pulse rounded-lg bg-muted" /> : apercu.vide ? (
                <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Rien à envoyer aujourd'hui pour cet e-mail : il ne part que lorsqu'il y a quelque chose à signaler.</p>
              ) : (
                <>
                  <p className="text-sm"><span className="text-muted-foreground">Objet :</span> <b>{apercu.sujet}</b></p>
                  <iframe title="Aperçu de l'e-mail" srcDoc={apercu.html} sandbox="" className="h-[60vh] w-full rounded-lg border bg-white" />
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
