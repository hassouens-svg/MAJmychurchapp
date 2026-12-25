import React, { useMemo } from 'react';
import Layout from '../components/Layout';
import GestionAcces from '../components/GestionAcces';
import { getUser } from '../utils/api';

const API = import.meta.env.VITE_BACKEND_URL || '';

async function appel(chemin, options = {}) {
  const r = await fetch(`${API}/api/acces${chemin}`, {
    ...options, headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}`, 'Content-Type': 'application/json' },
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof d.detail === 'string' ? d.detail : 'Action impossible.');
  return d;
}

/** Gestion des accès Key User et STARS (Key User : sa ville ; Administrateur et Hyper Admin : toutes les villes). */
export default function AccesPage() {
  const user = getUser();
  const api = useMemo(() => ({
    liste: () => appel('/comptes'),
    creer: (corps) => appel('/comptes', { method: 'POST', body: JSON.stringify(corps) }),
    maj: (id, corps) => appel(`/comptes/${id}`, { method: 'PUT', body: JSON.stringify(corps) }),
    mdp: (id) => appel(`/comptes/${id}/mot-de-passe`, { method: 'POST' }),
    supprimer: (id) => appel(`/comptes/${id}`, { method: 'DELETE' }),
  }), []);
  return (
    <Layout>
      <div className="mx-auto max-w-4xl space-y-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Gestion des accès</h1>
          <p className="mt-1 text-sm text-slate-600">
            Les <b>Key Users</b> voient et gèrent tout pour leur ville. Les accès <b>STARS</b> ne voient que les modules choisis.
            Chaque personne reçoit ses identifiants par e-mail.
          </p>
        </div>
        <GestionAcces api={api} moi={user?.id} />
      </div>
    </Layout>
  );
}
