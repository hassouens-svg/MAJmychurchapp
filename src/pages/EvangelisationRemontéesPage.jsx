import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { toast } from 'sonner';
import { 
  Heart, MapPin, Church, Users, Home, Plus, Trash2, Send, 
  CheckCircle, XCircle, ArrowRight, Check
} from 'lucide-react';

const EvangelisationRemontéesPage = () => {
  const [step, setStep] = useState(1); // 1: Ville, 2: Type, 3: Formulaire, 4: Succès
  const [cities, setCities] = useState([]);
  const [bergeries, setBergeries] = useState([]);
  const [famillesImpact, setFamillesImpact] = useState([]);
  const [famillesDisciple, setFamillesDisciple] = useState([]); // Familles de Disciple
  const [groupesDisciple, setGroupesDisciple] = useState([]); // Groupes de Disciple (faiseurs)
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Données du formulaire
  const [selectedCity, setSelectedCity] = useState('');
  const [typeEvangelisation, setTypeEvangelisation] = useState('');
  const [typeBergerie, setTypeBergerie] = useState('');
  const [selectedBergerie, setSelectedBergerie] = useState({ id: '', nom: '' });
  const [selectedFamille, setSelectedFamille] = useState({ id: '', nom: '' });
  const [selectedFamilleDisciple, setSelectedFamilleDisciple] = useState({ id: '', nom: '' }); // Famille de Disciple sélectionnée
  const [selectedGroupeDisciple, setSelectedGroupeDisciple] = useState({ id: '', nom: '' }); // Groupe de Disciple sélectionné
  
  const [formData, setFormData] = useState({
    date_evangelisation: new Date().toISOString().split('T')[0],
    nombre_gagneurs_ames: 0,
    nombre_personnes_evangelisees: 0,
    nombre_personnes_receptifs: 0,
    nombre_prieres_salut: 0,
    nombre_guerisons: 0,
    personnes: []
  });

  const [nouvellePersonne, setNouvellePersonne] = useState({
    nom: '',
    prenom: '',
    contact: '',
    priere_salut: false,
    commentaire: ''
  });

  useEffect(() => {
    loadCities();
  }, []);

  useEffect(() => {
    if (selectedCity) {
      loadBergeries();
      loadFamillesImpact();
      loadFamillesDisciple();
    }
  }, [selectedCity]);

  // Charger les groupes de disciple quand une famille est sélectionnée
  useEffect(() => {
    if (selectedFamilleDisciple.id) {
      loadGroupesDisciple(selectedFamilleDisciple.id);
    } else {
      setGroupesDisciple([]);
    }
  }, [selectedFamilleDisciple.id]);

  const loadCities = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/public/cities`);
      if (response.ok) {
        const data = await response.json();
        setCities(data);
      }
    } catch (error) {
      console.error('Error loading cities:', error);
    }
  };

  const loadBergeries = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/public/bergeries/${encodeURIComponent(selectedCity)}`
      );
      if (response.ok) {
        const data = await response.json();
        setBergeries(data);
      }
    } catch (error) {
      console.error('Error loading bergeries:', error);
    }
  };

  const loadFamillesImpact = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/public/familles/${encodeURIComponent(selectedCity)}`
      );
      if (response.ok) {
        const data = await response.json();
        setFamillesImpact(data);
      }
    } catch (error) {
      console.error('Error loading familles:', error);
    }
  };

  // Charger les Familles de Disciple pour une ville
  const loadFamillesDisciple = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/discipolat/familles/${encodeURIComponent(selectedCity)}`
      );
      if (response.ok) {
        const data = await response.json();
        setFamillesDisciple(data.familles || []);
      }
    } catch (error) {
      console.error('Error loading familles disciple:', error);
    }
  };

  // Charger les Groupes de Disciple (Faiseurs) pour une famille
  const loadGroupesDisciple = async (familleId) => {
    try {
      // Charger tous les faiseurs de la ville
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/api/discipolat/faiseurs/${encodeURIComponent(selectedCity)}`
      );
      if (response.ok) {
        const data = await response.json();
        // Filtrer par famille_disciple_id
        const groupesFamille = (data.faiseurs || []).filter(f => f.famille_disciple_id === familleId);
        setGroupesDisciple(groupesFamille);
      }
    } catch (error) {
      console.error('Error loading groupes disciple:', error);
    }
  };

  const bergeriesFiltrees = useMemo(() => {
    if (!typeBergerie) return [];
    return bergeries.filter(b => b.type === typeBergerie);
  }, [bergeries, typeBergerie]);

  // Efficacité évangélisation = (Nb Réceptifs / Nb Évangélisés) * 100
  const efficacite = useMemo(() => {
    if (formData.nombre_personnes_evangelisees > 0) {
      return ((formData.nombre_personnes_receptifs / formData.nombre_personnes_evangelisees) * 100).toFixed(1);
    }
    return 0;
  }, [formData.nombre_personnes_evangelisees, formData.nombre_personnes_receptifs]);

  // Efficacité prières du salut = (Nb Prières du salut / Nb Gagneurs d'âmes) * 100
  const efficacitePrieres = useMemo(() => {
    if (formData.nombre_gagneurs_ames > 0) {
      return ((formData.nombre_prieres_salut / formData.nombre_gagneurs_ames) * 100).toFixed(1);
    }
    return 0;
  }, [formData.nombre_gagneurs_ames, formData.nombre_prieres_salut]);

  const addPersonne = () => {
    if (!nouvellePersonne.prenom) {
      toast.error('Veuillez renseigner au moins le prénom');
      return;
    }
    setFormData(prev => ({
      ...prev,
      personnes: [...prev.personnes, { ...nouvellePersonne }]
    }));
    setNouvellePersonne({ nom: '', prenom: '', contact: '', priere_salut: false, commentaire: '' });
  };

  const removePersonne = (index) => {
    setFormData(prev => ({
      ...prev,
      personnes: prev.personnes.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const submitData = {
        ville: selectedCity,
        type_evangelisation: typeEvangelisation,
        type_bergerie: typeBergerie || null,
        bergerie_id: selectedBergerie.id || null,
        bergerie_nom: selectedBergerie.nom || null,
        famille_impact_id: selectedFamille.id || null,
        famille_impact_nom: selectedFamille.nom || null,
        // Nouvelles données pour Famille de Disciple
        famille_disciple_id: selectedFamilleDisciple.id || null,
        famille_disciple_nom: selectedFamilleDisciple.nom || null,
        groupe_disciple_id: selectedGroupeDisciple.id || null,
        groupe_disciple_nom: selectedGroupeDisciple.nom || null,
        ...formData
      };

      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/evangelisation/public/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(submitData)
      });

      if (response.ok) {
        setStep(4);
        toast.success('Données envoyées avec succès !');
      } else {
        throw new Error('Erreur');
      }
    } catch (error) {
      toast.error('Erreur lors de l\'envoi');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAll = () => {
    setStep(1);
    setSelectedCity('');
    setTypeEvangelisation('');
    setTypeBergerie('');
    setSelectedBergerie({ id: '', nom: '' });
    setSelectedFamille({ id: '', nom: '' });
    setFormData({
      date_evangelisation: new Date().toISOString().split('T')[0],
      nombre_gagneurs_ames: 0,
      nombre_personnes_evangelisees: 0,
      nombre_nouvelles_naissances: 0,
      personnes: []
    });
  };

  // Étape 1: Sélection de la ville
  if (step === 1) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-slate-100 py-8 px-4">
        <div className="max-w-lg mx-auto">
          <div className="text-center mb-8">
            <Heart className="h-16 w-16 mx-auto text-blue-700 mb-4" />
            <h1 className="text-2xl font-bold text-gray-800">Remontées Évangélisation</h1>
            <p className="text-gray-600 mt-2">Partagez vos fruits d&apos;évangélisation</p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-blue-700" />
                Étape 1 : Sélectionnez votre ville
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Select value={selectedCity} onValueChange={setSelectedCity}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Choisir une ville" />
                </SelectTrigger>
                <SelectContent>
                  {cities.map(city => (
                    <SelectItem key={city.id} value={city.name}>
                      {city.name} {city.country && `(${city.country})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button 
                className="w-full mt-4 bg-blue-700 hover:bg-blue-800"
                disabled={!selectedCity}
                onClick={() => setStep(2)}
              >
                Continuer <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Étape 2: Type d'évangélisation
  if (step === 2) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-slate-100 py-8 px-4">
        <div className="max-w-lg mx-auto">
          <div className="text-center mb-8">
            <Heart className="h-16 w-16 mx-auto text-blue-700 mb-4" />
            <h1 className="text-2xl font-bold text-gray-800">Remontées Évangélisation</h1>
            <p className="text-gray-600 mt-2">{selectedCity}</p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Étape 2 : Type d&apos;évangélisation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button
                variant={typeEvangelisation === 'eglise' ? 'default' : 'outline'}
                className={`w-full h-16 justify-start text-left ${typeEvangelisation === 'eglise' ? 'bg-blue-700' : ''}`}
                onClick={() => setTypeEvangelisation('eglise')}
              >
                <Church className="h-6 w-6 mr-3" />
                <div>
                  <div className="font-semibold">Évangélisation Église</div>
                  <div className="text-sm opacity-80">Sortie d&apos;évangélisation de l&apos;église</div>
                </div>
              </Button>

              <Button
                variant={typeEvangelisation === 'bergerie' ? 'default' : 'outline'}
                className={`w-full h-16 justify-start text-left ${typeEvangelisation === 'bergerie' ? 'bg-indigo-700' : ''}`}
                onClick={() => setTypeEvangelisation('bergerie')}
              >
                <Users className="h-6 w-6 mr-3" />
                <div>
                  <div className="font-semibold">Évangélisation Famille de Disciple</div>
                  <div className="text-sm opacity-80">Dans le cadre de votre bergerie</div>
                </div>
              </Button>

              <Button
                variant={typeEvangelisation === 'famille_impact' ? 'default' : 'outline'}
                className={`w-full h-16 justify-start text-left ${typeEvangelisation === 'famille_impact' ? 'bg-violet-700' : ''}`}
                onClick={() => setTypeEvangelisation('famille_impact')}
              >
                <Home className="h-6 w-6 mr-3" />
                <div>
                  <div className="font-semibold">Évangélisation Famille d&apos;Impact</div>
                  <div className="text-sm opacity-80">Dans le cadre de votre famille d&apos;impact</div>
                </div>
              </Button>

              {/* Sélection bergerie si type bergerie */}
              {typeEvangelisation === 'bergerie' && (
                <div className="p-4 bg-indigo-50 rounded-lg space-y-3">
                  <Label>Type de bergerie</Label>
                  <Select value={typeBergerie} onValueChange={(v) => { 
                    setTypeBergerie(v); 
                    setSelectedBergerie({ id: '', nom: '' }); 
                    setSelectedFamilleDisciple({ id: '', nom: '' });
                    setSelectedGroupeDisciple({ id: '', nom: '' });
                  }}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choisir le type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="promotion">Promotion (mois)</SelectItem>
                      <SelectItem value="groupe_disciple">Famille de Disciple</SelectItem>
                    </SelectContent>
                  </Select>

                  {/* Si type Promotion */}
                  {typeBergerie === 'promotion' && (
                    <>
                      <Label>Votre bergerie (Promotion)</Label>
                      <Select 
                        value={selectedBergerie.id} 
                        onValueChange={(v) => {
                          const b = bergeriesFiltrees.find(x => x.id === v);
                          setSelectedBergerie({ id: v, nom: b?.nom || '' });
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Choisir votre bergerie" />
                        </SelectTrigger>
                        <SelectContent>
                          {bergeriesFiltrees.map(b => (
                            <SelectItem key={b.id} value={b.id}>{b.nom}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </>
                  )}

                  {/* Si type Famille de Disciple - Flux en cascade */}
                  {typeBergerie === 'groupe_disciple' && (
                    <>
                      {/* Étape 1: Sélectionner la Famille de Disciple */}
                      <Label>1. Famille de Disciple</Label>
                      <Select 
                        value={selectedFamilleDisciple.id} 
                        onValueChange={(v) => {
                          const f = famillesDisciple.find(x => x.id === v);
                          setSelectedFamilleDisciple({ id: v, nom: f?.nom || '' });
                          setSelectedGroupeDisciple({ id: '', nom: '' }); // Reset groupe
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Choisir la famille de disciple" />
                        </SelectTrigger>
                        <SelectContent>
                          {famillesDisciple.length === 0 ? (
                            <SelectItem value="none" disabled>Aucune famille disponible</SelectItem>
                          ) : (
                            famillesDisciple.map(f => (
                              <SelectItem key={f.id} value={f.id}>{f.nom}</SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>

                      {/* Étape 2: Sélectionner le Groupe de Disciple (après famille) */}
                      {selectedFamilleDisciple.id && (
                        <>
                          <Label>2. Groupe de Disciple (Faiseur)</Label>
                          <Select 
                            value={selectedGroupeDisciple.id} 
                            onValueChange={(v) => {
                              const g = groupesDisciple.find(x => x.id === v);
                              setSelectedGroupeDisciple({ id: v, nom: g?.nom || '' });
                              // Aussi mettre à jour selectedBergerie pour compatibilité
                              setSelectedBergerie({ id: v, nom: g?.nom || '' });
                            }}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Choisir votre groupe de disciple" />
                            </SelectTrigger>
                            <SelectContent>
                              {groupesDisciple.length === 0 ? (
                                <SelectItem value="none" disabled>Aucun groupe dans cette famille</SelectItem>
                              ) : (
                                groupesDisciple.map(g => (
                                  <SelectItem key={g.id} value={g.id}>{g.nom} ({g.effectif || g.membres_count || 0} membres)</SelectItem>
                                ))
                              )}
                            </SelectContent>
                          </Select>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Sélection famille si type famille */}
              {typeEvangelisation === 'famille_impact' && (
                <div className="p-4 bg-violet-50 rounded-lg space-y-3">
                  <Label>Votre Famille d&apos;Impact</Label>
                  <Select 
                    value={selectedFamille.id} 
                    onValueChange={(v) => {
                      const f = famillesImpact.find(x => x.id === v);
                      setSelectedFamille({ id: v, nom: f?.nom || '' });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choisir votre famille" />
                    </SelectTrigger>
                    <SelectContent>
                      {famillesImpact.length === 0 ? (
                        <SelectItem value="none" disabled>Aucune famille disponible</SelectItem>
                      ) : (
                        famillesImpact.map(f => (
                          <SelectItem key={f.id} value={f.id}>{f.nom}</SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="flex gap-2 pt-4">
                <Button variant="outline" onClick={() => setStep(1)} className="flex-1">
                  Retour
                </Button>
                <Button 
                  className="flex-1 bg-blue-700 hover:bg-blue-800"
                  disabled={
                    !typeEvangelisation || 
                    (typeEvangelisation === 'bergerie' && !selectedBergerie.id) ||
                    (typeEvangelisation === 'famille_impact' && !selectedFamille.id)
                  }
                  onClick={() => setStep(3)}
                >
                  Continuer <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Étape 3: Formulaire de saisie
  if (step === 3) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-slate-100 py-8 px-4">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-6">
            <Heart className="h-12 w-12 mx-auto text-blue-700 mb-2" />
            <h1 className="text-xl font-bold text-gray-800">Saisie des données</h1>
            <p className="text-gray-600 text-sm">
              {selectedCity} - {typeEvangelisation === 'eglise' ? 'Église' : 
                typeEvangelisation === 'bergerie' ? `Famille de Disciple: ${selectedBergerie.nom}` : 
                `Famille: ${selectedFamille.nom}`}
            </p>
          </div>

          <Card>
            <CardContent className="pt-6 space-y-4">
              {/* Champs principaux */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Date de l&apos;évangélisation</Label>
                  <Input
                    type="date"
                    value={formData.date_evangelisation}
                    onChange={(e) => setFormData(prev => ({ ...prev, date_evangelisation: e.target.value }))}
                  />
                </div>
                <div>
                  <Label>Nb Gagneurs d&apos;âmes</Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.nombre_gagneurs_ames}
                    onChange={(e) => setFormData(prev => ({ ...prev, nombre_gagneurs_ames: parseInt(e.target.value) || 0 }))}
                  />
                </div>
                <div>
                  <Label>Nb Évangélisés</Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.nombre_personnes_evangelisees}
                    onChange={(e) => setFormData(prev => ({ ...prev, nombre_personnes_evangelisees: parseInt(e.target.value) || 0 }))}
                  />
                </div>
                <div>
                  <Label>Nb Réceptifs</Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.nombre_personnes_receptifs}
                    onChange={(e) => setFormData(prev => ({ ...prev, nombre_personnes_receptifs: parseInt(e.target.value) || 0 }))}
                  />
                </div>
                <div>
                  <Label>Nb Prières du salut</Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.nombre_prieres_salut}
                    onChange={(e) => setFormData(prev => ({ ...prev, nombre_prieres_salut: parseInt(e.target.value) || 0 }))}
                  />
                </div>
                <div>
                  <Label>Nb Guérisons</Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.nombre_guerisons}
                    onChange={(e) => setFormData(prev => ({ ...prev, nombre_guerisons: parseInt(e.target.value) || 0 }))}
                  />
                </div>
              </div>

              {/* Efficacités */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-blue-50 rounded-lg text-center">
                  <Label className="block mb-2 text-sm">Efficacité évangélisation</Label>
                  <div className={`text-2xl font-bold ${
                    parseFloat(efficacite) >= 50 ? 'text-green-600' : 
                    parseFloat(efficacite) >= 25 ? 'text-yellow-600' : 
                    'text-red-500'
                  }`}>
                    {efficacite}%
                  </div>
                </div>
                <div className="p-4 bg-indigo-50 rounded-lg text-center">
                  <Label className="block mb-2 text-sm">Efficacité prières du salut</Label>
                  <div className={`text-2xl font-bold ${
                    parseFloat(efficacitePrieres) >= 50 ? 'text-green-600' : 
                    parseFloat(efficacitePrieres) >= 25 ? 'text-yellow-600' : 
                    'text-red-500'
                  }`}>
                    {efficacitePrieres}%
                  </div>
                </div>
              </div>

              {/* Ajout de personnes */}
              <div className="border-t pt-4">
                <h4 className="font-medium mb-3 flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Personnes évangélisées
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-2">
                  <Input
                    placeholder="Nom"
                    value={nouvellePersonne.nom}
                    onChange={(e) => setNouvellePersonne(prev => ({ ...prev, nom: e.target.value }))}
                  />
                  <Input
                    placeholder="Prénom"
                    value={nouvellePersonne.prenom}
                    onChange={(e) => setNouvellePersonne(prev => ({ ...prev, prenom: e.target.value }))}
                  />
                  <Input
                    placeholder="Contact"
                    value={nouvellePersonne.contact}
                    onChange={(e) => setNouvellePersonne(prev => ({ ...prev, contact: e.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-3">
                  <Select 
                    value={nouvellePersonne.priere_salut ? "oui" : "non"} 
                    onValueChange={(v) => setNouvellePersonne(prev => ({ ...prev, priere_salut: v === "oui" }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Prière salut ?" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="oui">Prière salut: Oui</SelectItem>
                      <SelectItem value="non">Prière salut: Non</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    placeholder="Commentaire"
                    value={nouvellePersonne.commentaire}
                    onChange={(e) => setNouvellePersonne(prev => ({ ...prev, commentaire: e.target.value }))}
                  />
                  <Button onClick={addPersonne} variant="outline" className="border-blue-300">
                    <Plus className="h-4 w-4 mr-2" />
                    Ajouter
                  </Button>
                </div>

                {formData.personnes.length > 0 && (
                  <div className="border rounded-lg overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-blue-50">
                          <TableHead>Nom</TableHead>
                          <TableHead>Prénom</TableHead>
                          <TableHead>Contact</TableHead>
                          <TableHead>Prière salut</TableHead>
                          <TableHead>Commentaire</TableHead>
                          <TableHead className="w-10"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {formData.personnes.map((p, idx) => (
                          <TableRow key={idx}>
                            <TableCell>{p.nom}</TableCell>
                            <TableCell>{p.prenom}</TableCell>
                            <TableCell>{p.contact || '-'}</TableCell>
                            <TableCell>
                              {p.priere_salut ? <CheckCircle className="h-4 w-4 text-green-600" /> : <XCircle className="h-4 w-4 text-gray-400" />}
                            </TableCell>
                            <TableCell className="text-sm text-gray-600">{p.commentaire || '-'}</TableCell>
                            <TableCell>
                              <Button size="sm" variant="ghost" onClick={() => removePersonne(idx)} className="text-red-500 h-8 w-8 p-0">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>

              {/* Boutons */}
              <div className="flex gap-2 pt-4">
                <Button variant="outline" onClick={() => setStep(2)} className="flex-1">
                  Retour
                </Button>
                <Button 
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="flex-1 bg-blue-700 hover:bg-blue-800"
                >
                  {submitting ? 'Envoi...' : (
                    <>
                      <Send className="h-4 w-4 mr-2" />
                      Envoyer
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Étape 4: Succès
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-slate-100 flex items-center justify-center py-8 px-4">
      <div className="max-w-md w-full text-center">
        <div className="bg-white rounded-full w-24 h-24 mx-auto mb-6 flex items-center justify-center shadow-lg">
          <Check className="h-12 w-12 text-blue-700" />
        </div>
        <h1 className="text-2xl font-bold text-gray-800 mb-2">Merci !</h1>
        <p className="text-gray-600 mb-6">
          Vos données d&apos;évangélisation ont été enregistrées avec succès.
          <br />
          Que Dieu continue de bénir votre ministère !
        </p>
        <Button onClick={resetAll} className="bg-blue-700 hover:bg-blue-800">
          Nouvelle saisie
        </Button>
      </div>
    </div>
  );
};

export default EvangelisationRemontéesPage;
