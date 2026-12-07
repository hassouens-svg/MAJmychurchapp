"""Build project documentation (README + one file per module) and a zip of the full source code."""
import ast
import io
import os
import re
import zipfile
import logging
from datetime import datetime, timezone
from utils.project_docs import PROJECT_INTRO, MODULES

logger = logging.getLogger(__name__)

APP_ROOT = "/app"
SNAPSHOT_PATH = "icc-hub/code-export/latest.zip"
FRONTEND_FILES = ["package.json", "yarn.lock", "craco.config.js", "tailwind.config.js", "postcss.config.js", "components.json", "jsconfig.json"]
FRONTEND_DIRS = ["src", "public", "plugins"]
BACKEND_FILES = ["server.py", "requirements.txt"]
BACKEND_DIRS = ["routers", "models", "utils"]
SKIP_DIRS = {"__pycache__", "node_modules", "uploads", ".git"}


def sources_available() -> bool:
    return os.path.isdir(f"{APP_ROOT}/frontend/src") and os.path.isfile(f"{APP_ROOT}/frontend/src/App.js")


def _endpoints(router_file: str) -> list:
    path = f"{APP_ROOT}/backend/routers/{router_file}"
    if not os.path.isfile(path):
        return []
    out = []
    for node in ast.parse(open(path, encoding="utf-8").read()).body:
        if not isinstance(node, (ast.AsyncFunctionDef, ast.FunctionDef)):
            continue
        for dec in node.decorator_list:
            if isinstance(dec, ast.Call) and getattr(dec.func, "attr", "") in ("get", "post", "put", "delete", "patch") and dec.args:
                doc = " ".join((ast.get_docstring(node) or "").split())
                out.append((dec.func.attr.upper(), "/api" + dec.args[0].value, node.name, doc))
    return out


def _routes() -> dict:
    app_js = open(f"{APP_ROOT}/frontend/src/App.js", encoding="utf-8").read()
    routes = {}
    for path, comp in re.findall(r'path="([^"]*)" element={<(\w+)', app_js):
        routes.setdefault(comp, []).append(path)
    return routes


def _env_keys(path: str) -> list:
    if not os.path.isfile(path):
        return []
    return [line.split("=", 1)[0].strip() for line in open(path) if "=" in line and not line.startswith("#")]


def build_docs() -> dict:
    routes = _routes()
    now = datetime.now(timezone.utc).strftime("%d/%m/%Y %H:%M UTC")
    files = {}
    readme = [PROJECT_INTRO, f"\n_Documentation générée le {now}._\n", "\n## Modules\n"]
    for m in MODULES:
        readme.append(f"- [{m['nom']}](docs/modules/{m['slug']}.md)")
    for m in MODULES:
        lines = [f"# {m['nom']}\n", "## Fonctionnement et logique métier\n", m["description"], "\n## Pages (frontend)\n",
                 "| Page | Route(s) | Fichier |", "|---|---|---|"]
        for p in m["pages"]:
            lines.append(f"| {p} | {', '.join(routes.get(p, [])) or '(composant interne)'} | frontend/src/pages/{p}.jsx |")
        lines += ["\n## API (backend)\n"]
        for r in m["routers"]:
            lines += [f"\n### backend/routers/{r}\n", "| Méthode | Route | Fonction | Description |", "|---|---|---|---|"]
            for method, path, fn, doc in _endpoints(r):
                lines.append(f"| {method} | `{path}` | {fn} | {doc.replace('|', '/')} |")
        if m["collections"]:
            lines += ["\n## Collections MongoDB\n"] + [f"- `{c}`" for c in m["collections"]]
        content = "\n".join(lines) + "\n"
        files[f"docs/modules/{m['slug']}.md"] = content
        readme.append("\n---\n\n" + content.replace("# ", "## ", 1))
    readme.append("""
---

## Recréer le projet
1. Frontend : `cd frontend && yarn install && yarn start` (définir `REACT_APP_BACKEND_URL`).
2. Backend : `cd backend && pip install -r requirements.txt && uvicorn server:app --host 0.0.0.0 --port 8001`
   (définir les variables de `backend/.env.example`).
3. MongoDB : importer l'export complet JSON (Super Admin → Base de données → Export complet JSON) collection par collection.
4. Les modèles de données Pydantic sont dans `backend/models/schemas.py`.
""")
    files["README_COMPLET.md"] = "\n".join(readme)
    files["frontend/.env.example"] = "\n".join(f"{k}=" for k in _env_keys(f"{APP_ROOT}/frontend/.env")) + "\n"
    files["backend/.env.example"] = "\n".join(f"{k}=" for k in _env_keys(f"{APP_ROOT}/backend/.env")) + "\n"
    return files


def _add_tree(zf: zipfile.ZipFile, base: str, arc_base: str):
    for root, dirs, names in os.walk(base):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for n in names:
            if n == ".env" or ".backup" in n or n.endswith(".pyc"):
                continue
            full = os.path.join(root, n)
            zf.write(full, os.path.join(arc_base, os.path.relpath(full, base)))


def build_code_zip() -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in FRONTEND_FILES:
            if os.path.isfile(f"{APP_ROOT}/frontend/{f}"):
                zf.write(f"{APP_ROOT}/frontend/{f}", f"frontend/{f}")
        for d in FRONTEND_DIRS:
            _add_tree(zf, f"{APP_ROOT}/frontend/{d}", f"frontend/{d}")
        for f in BACKEND_FILES:
            if os.path.isfile(f"{APP_ROOT}/backend/{f}"):
                zf.write(f"{APP_ROOT}/backend/{f}", f"backend/{f}")
        for d in BACKEND_DIRS:
            _add_tree(zf, f"{APP_ROOT}/backend/{d}", f"backend/{d}")
        for path, content in build_docs().items():
            zf.writestr(path, content)
    return buf.getvalue()


def read_readme_from_zip(data: bytes) -> str:
    with zipfile.ZipFile(io.BytesIO(data)) as zf:
        return zf.read("README_COMPLET.md").decode("utf-8")
