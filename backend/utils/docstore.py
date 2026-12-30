"""
Base de documents compatible avec l'API de Motor (MongoDB asynchrone), stockée dans Supabase.

Chaque collection est une table Supabase (id, ville, data jsonb). Pour chaque opération :
  1. on lit dans Supabase les documents candidats (présélection par égalités simples, faite en SQL) ;
  2. on exécute la requête MongoDB d'origine en mémoire avec mongomock (même comportement que MongoDB) ;
  3. on réécrit dans Supabase uniquement les documents ajoutés, modifiés ou supprimés.

Ainsi tout le code des routeurs reste inchangé. Les fonctions SQL appelées (mca_*) sont définies dans
supabase/migrations/20261208000000_fonctions_application.sql.
"""
from __future__ import annotations

import asyncio
import contextvars
import copy
import json
import os
import time
import uuid
from datetime import date, datetime
from types import SimpleNamespace

import httpx
import mongomock


# --------------------------------------------------------------------------- stockage

class SupabaseBackend:
    """Appelle les fonctions SQL mca_* par l'API REST de Supabase (clé secrète, côté serveur uniquement)."""

    def __init__(self, url: str, key: str):
        self.base = url.rstrip('/') + '/rest/v1/rpc/'
        self.headers = {'apikey': key, 'Content-Type': 'application/json', 'Accept': 'application/json'}
        if key.startswith('eyJ'):  # ancienne clé service_role (JWT)
            self.headers['Authorization'] = f'Bearer {key}'
        self._client: httpx.AsyncClient | None = None

    async def _rpc(self, fn: str, payload: dict):
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(timeout=60)
        r = await self._client.post(self.base + fn, headers=self.headers, content=json.dumps(payload, default=_json_default))
        if r.status_code >= 400:
            raise RuntimeError(f'Supabase {fn} {r.status_code}: {r.text[:300]}')
        return r.json() if r.content else None

    async def find(self, table, crit):
        return await self._rpc('mca_find', {'tbl': table, 'crit': crit}) or []

    async def upsert(self, table, rows):
        for i in range(0, len(rows), 500):
            await self._rpc('mca_upsert', {'tbl': table, 'rows': rows[i:i + 500]})

    async def delete(self, table, ids):
        await self._rpc('mca_delete', {'tbl': table, 'ids': ids})

    async def tables(self):
        return await self._rpc('mca_tables', {}) or []


class MemoryBackend:
    """Même interface, en mémoire (tests et démonstration)."""

    def __init__(self):
        self.data: dict[str, dict[str, dict]] = {}

    @staticmethod
    def _match(doc, rid, crit):
        for k, v in crit.items():
            if k == '_id':
                if rid != v:
                    return False
                continue
            x = doc.get(k)
            if not (x == v or (isinstance(x, list) and v in x)):
                return False
        return True

    async def find(self, table, crit):
        rows = self.data.get(table, {})
        return [[rid, json.loads(json.dumps(d))] for rid, d in sorted(rows.items()) if self._match(d, rid, crit)]

    async def upsert(self, table, rows):
        t = self.data.setdefault(table, {})
        for rid, d in rows:
            t[rid] = json.loads(json.dumps(d, default=_json_default))

    async def delete(self, table, ids):
        t = self.data.get(table, {})
        for i in ids:
            t.pop(i, None)

    async def tables(self):
        return sorted(self.data)


# --------------------------------------------------------------------------- cache par requête

# Pendant une requête HTTP, une collection lue plusieurs fois est chargée en entier une seule fois
# (les pages qui comptent les membres FI par FI, par exemple, évitent ainsi des dizaines d'allers-retours).
_request_cache: contextvars.ContextVar = contextvars.ContextVar('docstore_cache', default=None)


# --------------------------------------------------------------------------- espaces (plusieurs églises)

# Préfixe des tables de l'église servie par la requête en cours. Vide = l'église d'origine (ICC BFC-Italie) :
# ses tables gardent exactement leur nom actuel. Une autre église a ses propres tables « e_<code>__<collection> »,
# le registre de l'espace Hyper Admin est dans « hyper__<collection> ».
_espace: contextvars.ContextVar = contextvars.ContextVar('docstore_espace', default='')


def prefixe_eglise(code) -> str:
    return f'e_{code}__' if code else ''


def espace_courant() -> str:
    return _espace.get()


def entrer_espace(prefixe: str):
    return _espace.set(prefixe or '')


def sortir_espace(token):
    _espace.reset(token)


def _est_autre_espace(table: str) -> bool:
    return table.startswith('hyper__') or (table.startswith('e_') and '__' in table)


# Registre de l'espace Hyper Admin (églises, réglages) : lu à chaque requête pour savoir quelle église est servie.
# Il est gardé quelques secondes en mémoire de l'instance ; toute écriture faite ici le rafraîchit aussitôt.
_TABLES_REGISTRE = ('hyper__eglises', 'hyper__parametres')
_REGISTRE_TTL = 15.0
_registre_cache: dict = {}


def _registre_lire(table):
    e = _registre_cache.get(table)
    if e and time.monotonic() - e[0] < _REGISTRE_TTL:
        return e[1]
    return None


def start_request_cache():
    return _request_cache.set({'full': {}, 'hits': {}})


def end_request_cache(token):
    _request_cache.reset(token)


# --------------------------------------------------------------------------- utilitaires

def _json_default(o):
    if isinstance(o, (datetime, date)):
        return o.isoformat()
    if isinstance(o, (set, tuple)):
        return list(o)
    return str(o)


def _to_json(doc: dict) -> dict:
    """Document prêt pour JSONB (dates en texte ISO, sans _id)."""
    clean = {k: v for k, v in doc.items() if k != '_id'}
    return json.loads(json.dumps(clean, default=_json_default))


def _pushdown(filt) -> dict:
    """Égalités simples du filtre, utilisables en SQL pour réduire les documents lus (jamais plus strict que MongoDB)."""
    crit = {}
    if not isinstance(filt, dict):
        return crit
    for k, v in filt.items():
        if k.startswith('$') or '.' in k:
            continue
        if k == '_id' and isinstance(v, str):
            crit[k] = v
        elif k != '_id' and isinstance(v, (str, bool, int, float)):
            crit[k] = v
    return crit


def _new_id(doc: dict) -> str:
    for key in ('_id', 'id'):
        v = doc.get(key)
        if isinstance(v, str) and v:
            return v
    return str(uuid.uuid4())


class _Work:
    """Collection mongomock temporaire chargée depuis Supabase, avec la photo des documents avant opération."""

    def __init__(self, rows):
        self.coll = mongomock.MongoClient().db.c
        docs = []
        for rid, d in rows:
            d = dict(d)
            d['_id'] = rid
            docs.append(d)
        if docs:
            self.coll.insert_many(docs)
        self.before = {d['_id']: d for d in docs}

    def changes(self):
        after = {}
        for d in self.coll.find({}):
            rid = d['_id']
            if not isinstance(rid, str):  # upsert MongoDB : identifiant généré
                rid = _new_id({k: v for k, v in d.items() if k != '_id'})
            after[rid] = d
        upserts = [[rid, _to_json(d)] for rid, d in after.items() if rid not in self.before or _to_json(d) != _to_json(self.before[rid])]
        deletes = [rid for rid in self.before if rid not in after]
        return upserts, deletes


# --------------------------------------------------------------------------- API façon Motor

class Cursor:
    def __init__(self, coll: 'Collection', filt=None, projection=None, aggregate=None, **kwargs):
        self._coll, self._filt, self._proj, self._pipeline = coll, filt or {}, projection, aggregate
        self._sort, self._skip, self._limit = kwargs.get('sort'), kwargs.get('skip', 0), kwargs.get('limit', 0)
        self._items = None

    def sort(self, key, direction=None):
        self._sort = key if isinstance(key, list) else [(key, direction if direction is not None else 1)]
        return self

    def skip(self, n):
        self._skip = n
        return self

    def limit(self, n):
        self._limit = n
        return self

    async def _run(self):
        if self._items is not None:
            return self._items
        if self._pipeline is not None:
            first = self._pipeline[0].get('$match', {}) if self._pipeline else {}
            work = _Work(await self._coll._load(first))
            self._items = list(work.coll.aggregate(copy.deepcopy(self._pipeline)))
        else:
            work = _Work(await self._coll._load(self._filt))
            cur = work.coll.find(copy.deepcopy(self._filt), self._proj)
            if self._sort:
                cur = cur.sort(self._sort)
            if self._skip:
                cur = cur.skip(self._skip)
            if self._limit:
                cur = cur.limit(self._limit)
            self._items = list(cur)
        return self._items

    async def to_list(self, length=None):
        items = await self._run()
        return items[:length] if length else list(items)

    def __aiter__(self):
        async def gen():
            for item in await self._run():
                yield item
        return gen()


class Collection:
    def __init__(self, store: 'DocumentStore', name: str):
        self._store, self.name = store, name

    @property
    def _t(self) -> str:
        return _espace.get() + self.name

    async def _load(self, filt):
        if self._t in _TABLES_REGISTRE:
            rows = _registre_lire(self._t)
            if rows is None:
                rows = await self._store.backend.find(self._t, {})
                _registre_cache[self._t] = (time.monotonic(), rows)
            return rows
        cache = _request_cache.get()
        if cache is None:
            return await self._store.backend.find(self._t, _pushdown(filt))
        if self._t in cache['full']:
            return cache['full'][self._t]  # mongomock applique ensuite le filtre complet
        hits = cache['hits'][self._t] = cache['hits'].get(self._t, 0) + 1
        if hits >= 2:
            rows = await self._store.backend.find(self._t, {})
            cache['full'][self._t] = rows
            return rows
        return await self._store.backend.find(self._t, _pushdown(filt))

    def _invalidate(self):
        _registre_cache.pop(self._t, None)
        cache = _request_cache.get()
        if cache is not None:
            cache['full'].pop(self._t, None)

    def _reporter(self, upserts, deletes):
        """Écrit aussi dans la copie gardée pour la requête : les lectures suivantes évitent un aller-retour."""
        _registre_cache.pop(self._t, None)
        cache = _request_cache.get()
        if cache is None or self._t not in cache['full']:
            return
        lignes = {rid: d for rid, d in cache['full'][self._t]}
        for rid, d in upserts:
            lignes[rid] = json.loads(json.dumps(d))
        for rid in deletes:
            lignes.pop(rid, None)
        cache['full'][self._t] = [[rid, lignes[rid]] for rid in sorted(lignes)]

    async def _apply(self, work: _Work):
        upserts, deletes = work.changes()
        if upserts:
            await self._store.backend.upsert(self._t, upserts)
        if deletes:
            await self._store.backend.delete(self._t, deletes)
        self._reporter(upserts, deletes)

    # lecture
    def find(self, filter=None, projection=None, **kwargs):
        return Cursor(self, filter, projection, **kwargs)

    async def find_one(self, filter=None, projection=None, *args, **kwargs):
        if filter is not None and not isinstance(filter, dict):
            filter = {'_id': filter}
        work = _Work(await self._load(filter or {}))
        return work.coll.find_one(copy.deepcopy(filter or {}), projection, *args, **kwargs)

    async def count_documents(self, filter=None, **kwargs):
        work = _Work(await self._load(filter or {}))
        return work.coll.count_documents(copy.deepcopy(filter or {}), **kwargs)

    async def estimated_document_count(self, **kwargs):
        return await self.count_documents({})

    async def distinct(self, key, filter=None, **kwargs):
        work = _Work(await self._load(filter or {}))
        return work.coll.distinct(key, copy.deepcopy(filter or {}))

    def aggregate(self, pipeline, **kwargs):
        return Cursor(self, aggregate=list(pipeline))

    # écriture
    async def insert_one(self, document, **kwargs):
        rid = _new_id(document)
        document['_id'] = rid  # comme Motor, le document reçoit son _id
        ligne = [rid, _to_json(document)]
        await self._store.backend.upsert(self._t, [ligne])
        self._reporter([ligne], [])
        return SimpleNamespace(inserted_id=rid, acknowledged=True)

    async def insert_many(self, documents, **kwargs):
        rows, ids = [], []
        for d in documents:
            rid = _new_id(d)
            d['_id'] = rid
            ids.append(rid)
            rows.append([rid, _to_json(d)])
        if rows:
            await self._store.backend.upsert(self._t, rows)
        self._reporter(rows, [])
        return SimpleNamespace(inserted_ids=ids, acknowledged=True)

    async def _write(self, method, filter, *args, **kwargs):
        work = _Work(await self._load(filter or {}))
        result = getattr(work.coll, method)(copy.deepcopy(filter or {}), *[copy.deepcopy(a) for a in args], **kwargs)
        await self._apply(work)
        return result

    async def update_one(self, filter, update, upsert=False, **kwargs):
        return await self._write('update_one', filter, update, upsert=upsert)

    async def update_many(self, filter, update, upsert=False, **kwargs):
        return await self._write('update_many', filter, update, upsert=upsert)

    async def replace_one(self, filter, replacement, upsert=False, **kwargs):
        return await self._write('replace_one', filter, replacement, upsert=upsert)

    async def delete_one(self, filter, **kwargs):
        return await self._write('delete_one', filter)

    async def delete_many(self, filter, **kwargs):
        return await self._write('delete_many', filter)

    async def find_one_and_update(self, filter, update, projection=None, upsert=False, return_document=False, **kwargs):
        return await self._write('find_one_and_update', filter, update, projection=projection, upsert=upsert,
                                 return_document=return_document)

    async def find_one_and_delete(self, filter, projection=None, **kwargs):
        return await self._write('find_one_and_delete', filter, projection=projection)

    async def create_index(self, *args, **kwargs):
        return None

    async def drop(self):
        rows = await self._load({})
        if rows:
            await self._store.backend.delete(self._t, [r[0] for r in rows])
        self._invalidate()


class DocumentStore:
    """Remplace `client[DB_NAME]` de Motor : db.visitors, db['visitors'], db.list_collection_names()…"""

    def __init__(self, backend):
        self.backend = backend
        self._collections: dict[str, Collection] = {}

    def __getitem__(self, name) -> Collection:
        if name not in self._collections:
            self._collections[name] = Collection(self, name)
        return self._collections[name]

    def __getattr__(self, name) -> Collection:
        if name.startswith('_'):
            raise AttributeError(name)
        return self[name]

    def get_collection(self, name):
        return self[name]

    async def precharger(self, *names):
        """Charge plusieurs collections entières en parallèle dans le cache de la requête (pages qui en lisent beaucoup)."""
        cache = _request_cache.get()
        if cache is None:
            return
        todo = [_espace.get() + n for n in dict.fromkeys(names) if _espace.get() + n not in cache['full']]
        rows = await asyncio.gather(*(self.backend.find(n, {}) for n in todo))
        cache['full'].update(zip(todo, rows))

    async def list_collection_names(self, **kwargs):
        # Chaque église ne voit que ses propres collections
        p, tables = _espace.get(), await self.backend.tables()
        if not p:
            return [t for t in tables if not _est_autre_espace(t)]
        return [t[len(p):] for t in tables if t.startswith(p)]

    async def command(self, *args, **kwargs):
        return {'ok': 1}


class _NoClient:
    def close(self):
        pass


def make_store():
    url = os.environ.get('SUPABASE_URL', '').strip()
    key = (os.environ.get('SUPABASE_SECRET_KEY') or os.environ.get('SUPABASE_SERVICE_ROLE_KEY') or '').strip()
    if os.environ.get('DOCSTORE') == 'memory':
        return DocumentStore(MemoryBackend()), _NoClient()
    if url and key:
        return DocumentStore(SupabaseBackend(url, key)), _NoClient()
    return None, None
