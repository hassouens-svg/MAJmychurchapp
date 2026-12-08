import React, { createContext, useState, useEffect, useContext } from 'react';
import { getCities } from '../utils/api';
import { gateInfo } from '../lib/session';

const CitiesContext = createContext();

export const CitiesProvider = ({ children }) => {
  const [cities, setCities] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(false);

  const loadCities = async () => {
    if (loaded || loading) return; // Prevent duplicate loads
    
    // Don't load if not authenticated
    const token = localStorage.getItem('token');
    if (!token) {
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      const citiesData = await getCities();
      // Une ville peut exister en double dans l'ancienne base : on ne garde qu'une entrée par nom
      let liste = (citiesData || []).filter((c, i, all) => all.findIndex((x) => x.name === c.name) === i);
      // Accès ville : l'application ne propose que la ville choisie
      const g = gateInfo();
      if (g?.acces === 'ville' && g.ville) liste = liste.filter((c) => c.name === g.ville);
      setCities(liste);
      setLoaded(true);
    } catch (err) {
      console.error('Error loading cities:', err);
      setError(err.message || 'Erreur lors du chargement des villes');
      // Pas de message global : chaque page qui a besoin des villes affiche sa propre erreur
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCities();
  }, []); // Load once on mount

  return (
    <CitiesContext.Provider value={{ cities, loading, error, loadCities }}>
      {children}
    </CitiesContext.Provider>
  );
};

export const useCities = () => {
  const context = useContext(CitiesContext);
  if (!context) {
    throw new Error('useCities must be used within a CitiesProvider');
  }
  return context;
};
