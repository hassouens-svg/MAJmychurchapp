"""Fonction Vercel : sert toute l'API FastAPI (/api/*) du dossier backend/, branchée sur Supabase."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'backend'))

from server import app  # noqa: E402,F401
