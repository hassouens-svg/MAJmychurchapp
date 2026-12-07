-- =============================================================================
-- MyChurchApp — Fonctions utilisées par le serveur de l'application
--
-- À exécuter UNE fois dans Supabase : SQL Editor → New query → coller → Run.
--
-- Le serveur garde la logique MongoDB d'origine : chaque collection est une table
-- (id texte, ville, document complet en JSONB), créée automatiquement au premier usage.
-- Ces fonctions s'exécutent avec les droits du propriétaire (security definer) pour pouvoir créer
-- les tables, mais ne sont appelables qu'avec la clé secrète (rôle service_role), jamais depuis le navigateur.
-- =============================================================================

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Nom de collection autorisé (évite toute injection SQL)
create or replace function public.mca_nom_valide(tbl text) returns boolean
language sql immutable as $$ select tbl ~ '^[a-z_][a-z0-9_]{0,62}$' $$;

-- Crée la table d'une collection si elle n'existe pas encore
create or replace function public.mca_ensure(tbl text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.mca_nom_valide(tbl) then raise exception 'Nom de collection invalide: %', tbl; end if;
  if to_regclass(format('public.%I', tbl)) is not null then return; end if;
  execute format('create table public.%I (
      id          text primary key,
      ville       text generated always as (coalesce(data->>''ville'', data->>''city'')) stored,
      data        jsonb not null,
      created_at  timestamptz not null default now(),
      updated_at  timestamptz not null default now())', tbl);
  execute format('create index %I on public.%I (ville)', tbl || '_ville_idx', tbl);
  execute format('create index %I on public.%I using gin (data jsonb_path_ops)', tbl || '_data_gin', tbl);
  execute format('alter table public.%I enable row level security', tbl);
  execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', tbl || '_updated_at', tbl);
end $$;

-- Lit les documents d'une collection. crit = égalités simples {champ: valeur} pour présélectionner
-- (une valeur égale OU contenue dans un tableau, comme MongoDB). Renvoie [[id, document], …].
create or replace function public.mca_find(tbl text, crit jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  cond text := 'true';
  k text;
  v jsonb;
  res jsonb;
begin
  if not public.mca_nom_valide(tbl) then raise exception 'Nom de collection invalide: %', tbl; end if;
  if to_regclass(format('public.%I', tbl)) is null then return '[]'::jsonb; end if;
  for k, v in select * from jsonb_each(coalesce(crit, '{}'::jsonb)) loop
    if k = '_id' then
      cond := cond || format(' and id = %L', v #>> '{}');
    else
      cond := cond || format(' and (data->%1$L = %2$L::jsonb or (jsonb_typeof(data->%1$L) = ''array'' and data->%1$L @> jsonb_build_array(%2$L::jsonb)))', k, v::text);
    end if;
  end loop;
  execute format('select coalesce(jsonb_agg(jsonb_build_array(id, data) order by id), ''[]''::jsonb) from public.%I where %s', tbl, cond)
    into res;
  return res;
end $$;

-- Écrit (insère ou remplace) des documents : rows = [[id, document], …]
create or replace function public.mca_upsert(tbl text, rows jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  perform public.mca_ensure(tbl);
  execute format(
    'insert into public.%I (id, data) select r->>0, r->1 from jsonb_array_elements($1) r
     on conflict (id) do update set data = excluded.data', tbl) using rows;
  get diagnostics n = row_count;
  return n;
end $$;

-- Supprime des documents par identifiant
create or replace function public.mca_delete(tbl text, ids text[]) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.mca_nom_valide(tbl) then raise exception 'Nom de collection invalide: %', tbl; end if;
  if to_regclass(format('public.%I', tbl)) is null then return 0; end if;
  execute format('delete from public.%I where id = any($1)', tbl) using ids;
  get diagnostics n = row_count;
  return n;
end $$;

-- Liste des collections existantes
create or replace function public.mca_tables() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(c.table_name::text order by c.table_name), '{}')
  from information_schema.columns c
  where c.table_schema = 'public' and c.column_name = 'data' and c.data_type = 'jsonb'
$$;

-- Réservé au serveur (clé secrète) : ni le public ni les utilisateurs connectés
revoke all on function public.mca_ensure(text), public.mca_find(text, jsonb), public.mca_upsert(text, jsonb),
  public.mca_delete(text, text[]), public.mca_tables() from public, anon, authenticated;
grant execute on function public.mca_ensure(text), public.mca_find(text, jsonb), public.mca_upsert(text, jsonb),
  public.mca_delete(text, text[]), public.mca_tables() to service_role;
