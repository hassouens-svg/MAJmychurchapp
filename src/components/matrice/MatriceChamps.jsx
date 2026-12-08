import React, { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { compresserImage } from '../../lib/images';

const API = import.meta.env.VITE_BACKEND_URL || '';

export const MATRICE_EXPLICATION =
  "L'église regorge de compétences. La Matrice de compétence est notre annuaire des métiers, études et savoir-faire : " +
  "un étudiant peut y trouver quelqu'un de son domaine pour être conseillé, un membre peut demander de l'aide, " +
  "et pour une activité on sait vers qui se tourner (besoin d'un plombier ? il y en a un à l'église).";

export const MATRICE_VIDE = {
  domaine: '', metier: '', situation: '', description: '', photo: '', telephone: '', email: '',
  afficher_contact: false, consentement: false,
};

let optionsCache = null;
export function useMatriceOptions() {
  const [options, setOptions] = useState(optionsCache || { domaines: [], situations: [], villes: [] });
  useEffect(() => {
    if (optionsCache) return;
    fetch(`${API}/api/competences/options`).then((r) => r.json()).then((o) => { optionsCache = o; setOptions(o); }).catch(() => {});
  }, []);
  return options;
}

export const champ = 'h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-[15px] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15';
export const etiquette = 'mb-1.5 block text-sm font-medium text-slate-700';

/** Champs de la Matrice de compétence (formulaire direct et rubrique du recensement des STARS). */
export default function MatriceChamps({ value, onChange }) {
  const { domaines, situations } = useMatriceOptions();
  const fichier = useRef(null);
  const [photoErreur, setPhotoErreur] = useState('');
  const set = (k, v) => onChange({ ...value, [k]: v });

  const choisirPhoto = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setPhotoErreur('');
    try { set('photo', await compresserImage(f, { max: 640, qualite: 0.8 })); } catch { setPhotoErreur('Cette image ne peut pas être lue.'); }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="m-domaine" className={etiquette}>Domaine *</label>
          <select id="m-domaine" className={champ} value={value.domaine} onChange={(e) => set('domaine', e.target.value)}>
            <option value="">Choisissez un domaine</option>
            {domaines.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="m-situation" className={etiquette}>Situation</label>
          <select id="m-situation" className={champ} value={value.situation} onChange={(e) => set('situation', e.target.value)}>
            <option value="">—</option>
            {situations.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="m-metier" className={etiquette}>Profession ou études *</label>
        <input id="m-metier" className={champ} maxLength={120} value={value.metier} onChange={(e) => set('metier', e.target.value)}
          placeholder="Ex. : infirmière, plombier, étudiant en droit (Master 1)…" />
      </div>
      <div>
        <label htmlFor="m-description" className={etiquette}>En quelques mots, ce que vous faites</label>
        <textarea id="m-description" rows={3} maxLength={600} value={value.description} onChange={(e) => set('description', e.target.value)}
          className={`${champ} h-auto py-2.5`} placeholder="Votre travail, vos spécialités, ce en quoi vous pouvez aider." />
      </div>

      <div className="flex items-center gap-4">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-slate-50">
          {value.photo
            ? <img src={value.photo} alt="Aperçu de la photo" className="h-full w-full object-cover" />
            : <Camera className="absolute inset-0 m-auto h-7 w-7 text-slate-300" />}
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium text-slate-700">Photo <span className="font-normal text-slate-400">(facultative)</span></p>
          <div className="flex gap-2">
            <button type="button" onClick={() => fichier.current?.click()} className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
              {value.photo ? 'Changer' : 'Ajouter une photo'}
            </button>
            {value.photo && (
              <button type="button" onClick={() => set('photo', '')} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-slate-500 hover:text-red-600">
                <X className="h-4 w-4" />Retirer
              </button>
            )}
          </div>
          {photoErreur && <p className="text-xs text-red-600">{photoErreur}</p>}
          <input ref={fichier} type="file" accept="image/*" className="hidden" onChange={choisirPhoto} data-testid="m-photo" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="m-tel" className={etiquette}>Téléphone <span className="font-normal text-slate-400">(facultatif)</span></label>
          <input id="m-tel" type="tel" className={champ} maxLength={30} value={value.telephone} onChange={(e) => set('telephone', e.target.value)} placeholder="06 12 34 56 78" />
        </div>
        <div>
          <label htmlFor="m-email" className={etiquette}>E-mail <span className="font-normal text-slate-400">(facultatif)</span></label>
          <input id="m-email" type="email" className={champ} maxLength={120} value={value.email} onChange={(e) => set('email', e.target.value)} placeholder="prenom.nom@exemple.fr" />
        </div>
      </div>

      <div className="space-y-2.5 rounded-lg bg-slate-50 p-3.5">
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-700">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-teal-600" checked={value.afficher_contact}
            onChange={(e) => set('afficher_contact', e.target.checked)} data-testid="m-afficher-contact" />
          <span>J'accepte que mon téléphone et mon e-mail soient visibles sur la page de la Matrice, pour qu'on puisse me contacter.</span>
        </label>
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-700">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-teal-600" checked={value.consentement}
            onChange={(e) => set('consentement', e.target.checked)} data-testid="m-consentement" />
          <span>J'accepte d'apparaître sur la page de la Matrice de compétence (nom, prénom, photo, métier), partagée par lien avec les membres de l'église. *</span>
        </label>
      </div>
    </div>
  );
}

/** Contrôle avant envoi ; renvoie un message d'erreur ou null. */
export function erreurMatrice(v) {
  if (!v.domaine) return 'Choisissez un domaine pour la Matrice de compétence.';
  if (!v.metier.trim()) return 'Indiquez votre profession ou vos études.';
  if (v.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email.trim())) return 'Adresse e-mail invalide.';
  if (!v.consentement) return "Cochez la case d'accord pour apparaître dans la Matrice de compétence.";
  return null;
}

export const corpsMatrice = (v) => ({
  ...v, situation: v.situation || null, photo: v.photo || null,
  telephone: v.telephone.trim() || null, email: v.email.trim() || null,
});
