import React from 'react';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { AGE_RANGES, ARRIVAL_CHANNELS, CULTE_OPTIONS, VISITOR_TYPES } from '../lib/accueil';

const Chip = ({ active, onClick, children }) => (
  <button type="button" onClick={onClick}
    className={`rounded-full border px-3 py-1.5 text-sm transition ${active ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>
    {children}
  </button>
);

/** Champs du formulaire d'accueil (ajout et modification d'un nouvel arrivant). */
export default function VisitorForm({ value, onChange, cities = [], showCity = true }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  const toggleType = (t) => set('types', value.types?.includes(t) ? value.types.filter((x) => x !== t) : [...(value.types || []), t]);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5"><Label>Prénom *</Label><Input value={value.firstname || ''} onChange={(e) => set('firstname', e.target.value)} /></div>
      <div className="space-y-1.5"><Label>Nom</Label><Input value={value.lastname || ''} onChange={(e) => set('lastname', e.target.value)} /></div>
      <div className="space-y-1.5 sm:col-span-2"><Label>Type</Label>
        <div className="flex flex-wrap gap-2">{VISITOR_TYPES.map((t) => <Chip key={t} active={value.types?.includes(t)} onClick={() => toggleType(t)}>{t}</Chip>)}</div>
      </div>
      <div className="space-y-1.5"><Label>Téléphone</Label><Input type="tel" value={value.phone || ''} onChange={(e) => set('phone', e.target.value)} /></div>
      <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={value.email || ''} onChange={(e) => set('email', e.target.value)} /></div>
      <div className="space-y-1.5 sm:col-span-2"><Label>Adresse</Label><Input value={value.address || ''} onChange={(e) => set('address', e.target.value)} /></div>
      {showCity && (
        <div className="space-y-1.5"><Label>Ville ICC</Label>
          <Select value={value.city || ''} onValueChange={(v) => set('city', v)}>
            <SelectTrigger><SelectValue placeholder="Ville" /></SelectTrigger>
            <SelectContent>{cities.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      )}
      <div className="space-y-1.5"><Label>Date de visite</Label><Input type="date" value={value.visit_date || ''} onChange={(e) => set('visit_date', e.target.value)} /></div>
      <div className="space-y-1.5"><Label>Comment a-t-il connu ICC ?</Label>
        <Select value={value.arrival_channel || ''} onValueChange={(v) => set('arrival_channel', v)}>
          <SelectTrigger><SelectValue placeholder="Choisir" /></SelectTrigger>
          <SelectContent>{ARRIVAL_CHANNELS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5"><Label>Tranche d'âge</Label>
        <Select value={value.age_range || ''} onValueChange={(v) => set('age_range', v)}>
          <SelectTrigger><SelectValue placeholder="Choisir" /></SelectTrigger>
          <SelectContent>{AGE_RANGES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5 sm:col-span-2"><Label>Service</Label>
        <div className="flex flex-wrap gap-2">{CULTE_OPTIONS.map((c) => <Chip key={c} active={value.culte_type === c} onClick={() => set('culte_type', value.culte_type === c ? '' : c)}>{c}</Chip>)}</div>
      </div>
    </div>
  );
}
