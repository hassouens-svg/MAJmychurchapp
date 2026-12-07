-- =============================================================================
-- MyChurchApp v2 — Schéma Supabase initial (reprise des données MongoDB)
--
-- Stratégie : 1 table par collection MongoDB, avec
--   * id        : identifiant d'origine (champ "id" UUID texte, sinon "_id")
--   * ville     : extraite automatiquement (champ "ville" ou "city") pour filtrer / sécuriser
--   * data      : le document complet en JSONB (AUCUNE perte de données)
-- Les colonnes typées (relations, index métiers) seront ajoutées module par module
-- lors du branchement de l'application sur Supabase.
--
-- Sécurité : RLS activé partout SANS politique = aucun accès public tant que
-- les règles par rôle / ville ne sont pas écrites. L'import utilise la clé
-- service_role (côté serveur uniquement, jamais dans le navigateur).
-- Le module « MyEventChurch » (événements / RSVP / projets) n'est pas repris.
-- =============================================================================

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;


create table if not exists public.agenda_presences (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists agenda_presences_ville_idx on public.agenda_presences (ville);
create index if not exists agenda_presences_data_gin on public.agenda_presences using gin (data jsonb_path_ops);
alter table public.agenda_presences enable row level security;
drop trigger if exists agenda_presences_updated_at on public.agenda_presences;
create trigger agenda_presences_updated_at before update on public.agenda_presences for each row execute function public.set_updated_at();

create table if not exists public.badges_stars (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists badges_stars_ville_idx on public.badges_stars (ville);
create index if not exists badges_stars_data_gin on public.badges_stars using gin (data jsonb_path_ops);
alter table public.badges_stars enable row level security;
drop trigger if exists badges_stars_updated_at on public.badges_stars;
create trigger badges_stars_updated_at before update on public.badges_stars for each row execute function public.set_updated_at();

create table if not exists public.berger_presences (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists berger_presences_ville_idx on public.berger_presences (ville);
create index if not exists berger_presences_data_gin on public.berger_presences using gin (data jsonb_path_ops);
alter table public.berger_presences enable row level security;
drop trigger if exists berger_presences_updated_at on public.berger_presences;
create trigger berger_presences_updated_at before update on public.berger_presences for each row execute function public.set_updated_at();

create table if not exists public.bergerie_contacts (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists bergerie_contacts_ville_idx on public.bergerie_contacts (ville);
create index if not exists bergerie_contacts_data_gin on public.bergerie_contacts using gin (data jsonb_path_ops);
alter table public.bergerie_contacts enable row level security;
drop trigger if exists bergerie_contacts_updated_at on public.bergerie_contacts;
create trigger bergerie_contacts_updated_at before update on public.bergerie_contacts for each row execute function public.set_updated_at();

create table if not exists public.bergerie_disciple_contacts (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists bergerie_disciple_contacts_ville_idx on public.bergerie_disciple_contacts (ville);
create index if not exists bergerie_disciple_contacts_data_gin on public.bergerie_disciple_contacts using gin (data jsonb_path_ops);
alter table public.bergerie_disciple_contacts enable row level security;
drop trigger if exists bergerie_disciple_contacts_updated_at on public.bergerie_disciple_contacts;
create trigger bergerie_disciple_contacts_updated_at before update on public.bergerie_disciple_contacts for each row execute function public.set_updated_at();

create table if not exists public.bergerie_disciples (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists bergerie_disciples_ville_idx on public.bergerie_disciples (ville);
create index if not exists bergerie_disciples_data_gin on public.bergerie_disciples using gin (data jsonb_path_ops);
alter table public.bergerie_disciples enable row level security;
drop trigger if exists bergerie_disciples_updated_at on public.bergerie_disciples;
create trigger bergerie_disciples_updated_at before update on public.bergerie_disciples for each row execute function public.set_updated_at();

create table if not exists public.bergerie_objectifs (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists bergerie_objectifs_ville_idx on public.bergerie_objectifs (ville);
create index if not exists bergerie_objectifs_data_gin on public.bergerie_objectifs using gin (data jsonb_path_ops);
alter table public.bergerie_objectifs enable row level security;
drop trigger if exists bergerie_objectifs_updated_at on public.bergerie_objectifs;
create trigger bergerie_objectifs_updated_at before update on public.bergerie_objectifs for each row execute function public.set_updated_at();

create table if not exists public.bergeries (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists bergeries_ville_idx on public.bergeries (ville);
create index if not exists bergeries_data_gin on public.bergeries using gin (data jsonb_path_ops);
alter table public.bergeries enable row level security;
drop trigger if exists bergeries_updated_at on public.bergeries;
create trigger bergeries_updated_at before update on public.bergeries for each row execute function public.set_updated_at();

create table if not exists public.bergeries_disciples (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists bergeries_disciples_ville_idx on public.bergeries_disciples (ville);
create index if not exists bergeries_disciples_data_gin on public.bergeries_disciples using gin (data jsonb_path_ops);
alter table public.bergeries_disciples enable row level security;
drop trigger if exists bergeries_disciples_updated_at on public.bergeries_disciples;
create trigger bergeries_disciples_updated_at before update on public.bergeries_disciples for each row execute function public.set_updated_at();

create table if not exists public.cities (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists cities_ville_idx on public.cities (ville);
create index if not exists cities_data_gin on public.cities using gin (data jsonb_path_ops);
alter table public.cities enable row level security;
drop trigger if exists cities_updated_at on public.cities;
create trigger cities_updated_at before update on public.cities for each row execute function public.set_updated_at();

create table if not exists public.comptes_rendus_bergerie (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists comptes_rendus_bergerie_ville_idx on public.comptes_rendus_bergerie (ville);
create index if not exists comptes_rendus_bergerie_data_gin on public.comptes_rendus_bergerie using gin (data jsonb_path_ops);
alter table public.comptes_rendus_bergerie enable row level security;
drop trigger if exists comptes_rendus_bergerie_updated_at on public.comptes_rendus_bergerie;
create trigger comptes_rendus_bergerie_updated_at before update on public.comptes_rendus_bergerie for each row execute function public.set_updated_at();

create table if not exists public.contacts_evangile (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists contacts_evangile_ville_idx on public.contacts_evangile (ville);
create index if not exists contacts_evangile_data_gin on public.contacts_evangile using gin (data jsonb_path_ops);
alter table public.contacts_evangile enable row level security;
drop trigger if exists contacts_evangile_updated_at on public.contacts_evangile;
create trigger contacts_evangile_updated_at before update on public.contacts_evangile for each row execute function public.set_updated_at();

create table if not exists public.culte_stats (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists culte_stats_ville_idx on public.culte_stats (ville);
create index if not exists culte_stats_data_gin on public.culte_stats using gin (data jsonb_path_ops);
alter table public.culte_stats enable row level security;
drop trigger if exists culte_stats_updated_at on public.culte_stats;
create trigger culte_stats_updated_at before update on public.culte_stats for each row execute function public.set_updated_at();

create table if not exists public.deleted_bergeries_disciples (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists deleted_bergeries_disciples_ville_idx on public.deleted_bergeries_disciples (ville);
create index if not exists deleted_bergeries_disciples_data_gin on public.deleted_bergeries_disciples using gin (data jsonb_path_ops);
alter table public.deleted_bergeries_disciples enable row level security;
drop trigger if exists deleted_bergeries_disciples_updated_at on public.deleted_bergeries_disciples;
create trigger deleted_bergeries_disciples_updated_at before update on public.deleted_bergeries_disciples for each row execute function public.set_updated_at();

create table if not exists public.ejp_cultes (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists ejp_cultes_ville_idx on public.ejp_cultes (ville);
create index if not exists ejp_cultes_data_gin on public.ejp_cultes using gin (data jsonb_path_ops);
alter table public.ejp_cultes enable row level security;
drop trigger if exists ejp_cultes_updated_at on public.ejp_cultes;
create trigger ejp_cultes_updated_at before update on public.ejp_cultes for each row execute function public.set_updated_at();

create table if not exists public.ejp_planning_exhortation (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists ejp_planning_exhortation_ville_idx on public.ejp_planning_exhortation (ville);
create index if not exists ejp_planning_exhortation_data_gin on public.ejp_planning_exhortation using gin (data jsonb_path_ops);
alter table public.ejp_planning_exhortation enable row level security;
drop trigger if exists ejp_planning_exhortation_updated_at on public.ejp_planning_exhortation;
create trigger ejp_planning_exhortation_updated_at before update on public.ejp_planning_exhortation for each row execute function public.set_updated_at();

create table if not exists public.evangelisation (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists evangelisation_ville_idx on public.evangelisation (ville);
create index if not exists evangelisation_data_gin on public.evangelisation using gin (data jsonb_path_ops);
alter table public.evangelisation enable row level security;
drop trigger if exists evangelisation_updated_at on public.evangelisation;
create trigger evangelisation_updated_at before update on public.evangelisation for each row execute function public.set_updated_at();

create table if not exists public.evangelisation_v2 (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists evangelisation_v2_ville_idx on public.evangelisation_v2 (ville);
create index if not exists evangelisation_v2_data_gin on public.evangelisation_v2 using gin (data jsonb_path_ops);
alter table public.evangelisation_v2 enable row level security;
drop trigger if exists evangelisation_v2_updated_at on public.evangelisation_v2;
create trigger evangelisation_v2_updated_at before update on public.evangelisation_v2 for each row execute function public.set_updated_at();

create table if not exists public.evangelisation_dates (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists evangelisation_dates_ville_idx on public.evangelisation_dates (ville);
create index if not exists evangelisation_dates_data_gin on public.evangelisation_dates using gin (data jsonb_path_ops);
alter table public.evangelisation_dates enable row level security;
drop trigger if exists evangelisation_dates_updated_at on public.evangelisation_dates;
create trigger evangelisation_dates_updated_at before update on public.evangelisation_dates for each row execute function public.set_updated_at();

create table if not exists public.familles_disciple (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists familles_disciple_ville_idx on public.familles_disciple (ville);
create index if not exists familles_disciple_data_gin on public.familles_disciple using gin (data jsonb_path_ops);
alter table public.familles_disciple enable row level security;
drop trigger if exists familles_disciple_updated_at on public.familles_disciple;
create trigger familles_disciple_updated_at before update on public.familles_disciple for each row execute function public.set_updated_at();

create table if not exists public.familles_impact (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists familles_impact_ville_idx on public.familles_impact (ville);
create index if not exists familles_impact_data_gin on public.familles_impact using gin (data jsonb_path_ops);
alter table public.familles_impact enable row level security;
drop trigger if exists familles_impact_updated_at on public.familles_impact;
create trigger familles_impact_updated_at before update on public.familles_impact for each row execute function public.set_updated_at();

create table if not exists public.fcm_tokens (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists fcm_tokens_ville_idx on public.fcm_tokens (ville);
create index if not exists fcm_tokens_data_gin on public.fcm_tokens using gin (data jsonb_path_ops);
alter table public.fcm_tokens enable row level security;
drop trigger if exists fcm_tokens_updated_at on public.fcm_tokens;
create trigger fcm_tokens_updated_at before update on public.fcm_tokens for each row execute function public.set_updated_at();

create table if not exists public.fi_membres (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists fi_membres_ville_idx on public.fi_membres (ville);
create index if not exists fi_membres_data_gin on public.fi_membres using gin (data jsonb_path_ops);
alter table public.fi_membres enable row level security;
drop trigger if exists fi_membres_updated_at on public.fi_membres;
create trigger fi_membres_updated_at before update on public.fi_membres for each row execute function public.set_updated_at();

create table if not exists public.fi_pilotes (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists fi_pilotes_ville_idx on public.fi_pilotes (ville);
create index if not exists fi_pilotes_data_gin on public.fi_pilotes using gin (data jsonb_path_ops);
alter table public.fi_pilotes enable row level security;
drop trigger if exists fi_pilotes_updated_at on public.fi_pilotes;
create trigger fi_pilotes_updated_at before update on public.fi_pilotes for each row execute function public.set_updated_at();

create table if not exists public.fi_presences (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists fi_presences_ville_idx on public.fi_presences (ville);
create index if not exists fi_presences_data_gin on public.fi_presences using gin (data jsonb_path_ops);
alter table public.fi_presences enable row level security;
drop trigger if exists fi_presences_updated_at on public.fi_presences;
create trigger fi_presences_updated_at before update on public.fi_presences for each row execute function public.set_updated_at();

create table if not exists public.files (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists files_ville_idx on public.files (ville);
create index if not exists files_data_gin on public.files using gin (data jsonb_path_ops);
alter table public.files enable row level security;
drop trigger if exists files_updated_at on public.files;
create trigger files_updated_at before update on public.files for each row execute function public.set_updated_at();

create table if not exists public.kpi_discipolat (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists kpi_discipolat_ville_idx on public.kpi_discipolat (ville);
create index if not exists kpi_discipolat_data_gin on public.kpi_discipolat using gin (data jsonb_path_ops);
alter table public.kpi_discipolat enable row level security;
drop trigger if exists kpi_discipolat_updated_at on public.kpi_discipolat;
create trigger kpi_discipolat_updated_at before update on public.kpi_discipolat for each row execute function public.set_updated_at();

create table if not exists public.kpi_membres_bergerie (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists kpi_membres_bergerie_ville_idx on public.kpi_membres_bergerie (ville);
create index if not exists kpi_membres_bergerie_data_gin on public.kpi_membres_bergerie using gin (data jsonb_path_ops);
alter table public.kpi_membres_bergerie enable row level security;
drop trigger if exists kpi_membres_bergerie_updated_at on public.kpi_membres_bergerie;
create trigger kpi_membres_bergerie_updated_at before update on public.kpi_membres_bergerie for each row execute function public.set_updated_at();

create table if not exists public.membres_disciples (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists membres_disciples_ville_idx on public.membres_disciples (ville);
create index if not exists membres_disciples_data_gin on public.membres_disciples using gin (data jsonb_path_ops);
alter table public.membres_disciples enable row level security;
drop trigger if exists membres_disciples_updated_at on public.membres_disciples;
create trigger membres_disciples_updated_at before update on public.membres_disciples for each row execute function public.set_updated_at();

create table if not exists public.membres_fi (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists membres_fi_ville_idx on public.membres_fi (ville);
create index if not exists membres_fi_data_gin on public.membres_fi using gin (data jsonb_path_ops);
alter table public.membres_fi enable row level security;
drop trigger if exists membres_fi_updated_at on public.membres_fi;
create trigger membres_fi_updated_at before update on public.membres_fi for each row execute function public.set_updated_at();

create table if not exists public.migrations (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists migrations_ville_idx on public.migrations (ville);
create index if not exists migrations_data_gin on public.migrations using gin (data jsonb_path_ops);
alter table public.migrations enable row level security;
drop trigger if exists migrations_updated_at on public.migrations;
create trigger migrations_updated_at before update on public.migrations for each row execute function public.set_updated_at();

create table if not exists public.mpi_chaine_priere (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists mpi_chaine_priere_ville_idx on public.mpi_chaine_priere (ville);
create index if not exists mpi_chaine_priere_data_gin on public.mpi_chaine_priere using gin (data jsonb_path_ops);
alter table public.mpi_chaine_priere enable row level security;
drop trigger if exists mpi_chaine_priere_updated_at on public.mpi_chaine_priere;
create trigger mpi_chaine_priere_updated_at before update on public.mpi_chaine_priere for each row execute function public.set_updated_at();

create table if not exists public.mpi_planning (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists mpi_planning_ville_idx on public.mpi_planning (ville);
create index if not exists mpi_planning_data_gin on public.mpi_planning using gin (data jsonb_path_ops);
alter table public.mpi_planning enable row level security;
drop trigger if exists mpi_planning_updated_at on public.mpi_planning;
create trigger mpi_planning_updated_at before update on public.mpi_planning for each row execute function public.set_updated_at();

create table if not exists public.mpi_programmes (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists mpi_programmes_ville_idx on public.mpi_programmes (ville);
create index if not exists mpi_programmes_data_gin on public.mpi_programmes using gin (data jsonb_path_ops);
alter table public.mpi_programmes enable row level security;
drop trigger if exists mpi_programmes_updated_at on public.mpi_programmes;
create trigger mpi_programmes_updated_at before update on public.mpi_programmes for each row execute function public.set_updated_at();

create table if not exists public.mpi_stats_prieres (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists mpi_stats_prieres_ville_idx on public.mpi_stats_prieres (ville);
create index if not exists mpi_stats_prieres_data_gin on public.mpi_stats_prieres using gin (data jsonb_path_ops);
alter table public.mpi_stats_prieres enable row level security;
drop trigger if exists mpi_stats_prieres_updated_at on public.mpi_stats_prieres;
create trigger mpi_stats_prieres_updated_at before update on public.mpi_stats_prieres for each row execute function public.set_updated_at();

create table if not exists public.notifications (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists notifications_ville_idx on public.notifications (ville);
create index if not exists notifications_data_gin on public.notifications using gin (data jsonb_path_ops);
alter table public.notifications enable row level security;
drop trigger if exists notifications_updated_at on public.notifications;
create trigger notifications_updated_at before update on public.notifications for each row execute function public.set_updated_at();

create table if not exists public.objectifs_multiplication (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists objectifs_multiplication_ville_idx on public.objectifs_multiplication (ville);
create index if not exists objectifs_multiplication_data_gin on public.objectifs_multiplication using gin (data jsonb_path_ops);
alter table public.objectifs_multiplication enable row level security;
drop trigger if exists objectifs_multiplication_updated_at on public.objectifs_multiplication;
create trigger objectifs_multiplication_updated_at before update on public.objectifs_multiplication for each row execute function public.set_updated_at();

create table if not exists public.objectifs_presence (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists objectifs_presence_ville_idx on public.objectifs_presence (ville);
create index if not exists objectifs_presence_data_gin on public.objectifs_presence using gin (data jsonb_path_ops);
alter table public.objectifs_presence enable row level security;
drop trigger if exists objectifs_presence_updated_at on public.objectifs_presence;
create trigger objectifs_presence_updated_at before update on public.objectifs_presence for each row execute function public.set_updated_at();

create table if not exists public.presences_culte (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists presences_culte_ville_idx on public.presences_culte (ville);
create index if not exists presences_culte_data_gin on public.presences_culte using gin (data jsonb_path_ops);
alter table public.presences_culte enable row level security;
drop trigger if exists presences_culte_updated_at on public.presences_culte;
create trigger presences_culte_updated_at before update on public.presences_culte for each row execute function public.set_updated_at();

create table if not exists public.presences_fi (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists presences_fi_ville_idx on public.presences_fi (ville);
create index if not exists presences_fi_data_gin on public.presences_fi using gin (data jsonb_path_ops);
alter table public.presences_fi enable row level security;
drop trigger if exists presences_fi_updated_at on public.presences_fi;
create trigger presences_fi_updated_at before update on public.presences_fi for each row execute function public.set_updated_at();

create table if not exists public.secteurs (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists secteurs_ville_idx on public.secteurs (ville);
create index if not exists secteurs_data_gin on public.secteurs using gin (data jsonb_path_ops);
alter table public.secteurs enable row level security;
drop trigger if exists secteurs_updated_at on public.secteurs;
create trigger secteurs_updated_at before update on public.secteurs for each row execute function public.set_updated_at();

create table if not exists public.star_agendas (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists star_agendas_ville_idx on public.star_agendas (ville);
create index if not exists star_agendas_data_gin on public.star_agendas using gin (data jsonb_path_ops);
alter table public.star_agendas enable row level security;
drop trigger if exists star_agendas_updated_at on public.star_agendas;
create trigger star_agendas_updated_at before update on public.star_agendas for each row execute function public.set_updated_at();

create table if not exists public.stars (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists stars_ville_idx on public.stars (ville);
create index if not exists stars_data_gin on public.stars using gin (data jsonb_path_ops);
alter table public.stars enable row level security;
drop trigger if exists stars_updated_at on public.stars;
create trigger stars_updated_at before update on public.stars for each row execute function public.set_updated_at();

create table if not exists public.stars_agenda_priere (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists stars_agenda_priere_ville_idx on public.stars_agenda_priere (ville);
create index if not exists stars_agenda_priere_data_gin on public.stars_agenda_priere using gin (data jsonb_path_ops);
alter table public.stars_agenda_priere enable row level security;
drop trigger if exists stars_agenda_priere_updated_at on public.stars_agenda_priere;
create trigger stars_agenda_priere_updated_at before update on public.stars_agenda_priere for each row execute function public.set_updated_at();

create table if not exists public.stars_departements_custom (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists stars_departements_custom_ville_idx on public.stars_departements_custom (ville);
create index if not exists stars_departements_custom_data_gin on public.stars_departements_custom using gin (data jsonb_path_ops);
alter table public.stars_departements_custom enable row level security;
drop trigger if exists stars_departements_custom_updated_at on public.stars_departements_custom;
create trigger stars_departements_custom_updated_at before update on public.stars_departements_custom for each row execute function public.set_updated_at();

create table if not exists public.stars_planning (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists stars_planning_ville_idx on public.stars_planning (ville);
create index if not exists stars_planning_data_gin on public.stars_planning using gin (data jsonb_path_ops);
alter table public.stars_planning enable row level security;
drop trigger if exists stars_planning_updated_at on public.stars_planning;
create trigger stars_planning_updated_at before update on public.stars_planning for each row execute function public.set_updated_at();

create table if not exists public.stars_remontees (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists stars_remontees_ville_idx on public.stars_remontees (ville);
create index if not exists stars_remontees_data_gin on public.stars_remontees using gin (data jsonb_path_ops);
alter table public.stars_remontees enable row level security;
drop trigger if exists stars_remontees_updated_at on public.stars_remontees;
create trigger stars_remontees_updated_at before update on public.stars_remontees for each row execute function public.set_updated_at();

create table if not exists public.users (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists users_ville_idx on public.users (ville);
create index if not exists users_data_gin on public.users using gin (data jsonb_path_ops);
alter table public.users enable row level security;
drop trigger if exists users_updated_at on public.users;
create trigger users_updated_at before update on public.users for each row execute function public.set_updated_at();

create table if not exists public.visitor_kpis (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists visitor_kpis_ville_idx on public.visitor_kpis (ville);
create index if not exists visitor_kpis_data_gin on public.visitor_kpis using gin (data jsonb_path_ops);
alter table public.visitor_kpis enable row level security;
drop trigger if exists visitor_kpis_updated_at on public.visitor_kpis;
create trigger visitor_kpis_updated_at before update on public.visitor_kpis for each row execute function public.set_updated_at();

create table if not exists public.visitors (
  id          text primary key,
  ville       text generated always as (coalesce(data->>'ville', data->>'city')) stored,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists visitors_ville_idx on public.visitors (ville);
create index if not exists visitors_data_gin on public.visitors using gin (data jsonb_path_ops);
alter table public.visitors enable row level security;
drop trigger if exists visitors_updated_at on public.visitors;
create trigger visitors_updated_at before update on public.visitors for each row execute function public.set_updated_at();


-- Index métiers utiles dès maintenant
create index if not exists visitors_assigned_month_idx on public.visitors ((data->>'assigned_month'));
create index if not exists visitors_visit_date_idx on public.visitors ((data->>'visit_date'));
create unique index if not exists users_username_idx on public.users ((data->>'username'));
create index if not exists familles_impact_secteur_idx on public.familles_impact ((data->>'secteur_id'));
create index if not exists membres_disciples_bergerie_idx on public.membres_disciples ((data->>'bergerie_id'));
