-- Running From Gear schema
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  color text not null check (color ~ '^#([A-Fa-f0-9]{6})$'),
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  sort_order integer not null default 0
);

create table if not exists public.gear_items (
  id bigint generated always as identity primary key,
  name text not null,
  description text,
  category_id bigint not null references public.categories (id) on delete cascade,
  holder_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.gigs (
  id bigint generated always as identity primary key,
  name text not null,
  venue text not null,
  date date not null,
  notes text,
  is_active boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

do $$
begin
  if not exists (
    select 1
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'gear_status'
      and n.nspname = 'public'
  ) then
    create type public.gear_status as enum ('missing', 'not_needed', 'found', 'loaded');
  end if;
end $$;

-- Migration note for existing projects:
-- Add the new status in-place without recreating the enum.
do $$
begin
  begin
    alter type public.gear_status add value 'not_needed';
  exception
    when duplicate_object then null;
  end;
end $$;

create table if not exists public.gig_gear_status (
  id bigint generated always as identity primary key,
  gig_id bigint not null references public.gigs (id) on delete cascade,
  gear_item_id bigint not null references public.gear_items (id) on delete cascade,
  status public.gear_status not null default 'missing',
  marked_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default timezone('utc', now()),
  unique (gig_id, gear_item_id)
);

create table if not exists public.songs (
  id bigint generated always as identity primary key,
  title text not null,
  key text,
  tempo integer,
  chord_chart text not null default '',
  notes text,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.setlists (
  id bigint generated always as identity primary key,
  gig_id bigint not null references public.gigs (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.setlist_items (
  id bigint generated always as identity primary key,
  setlist_id bigint not null references public.setlists (id) on delete cascade,
  song_id bigint not null references public.songs (id) on delete cascade,
  position integer not null check (position > 0),
  unique (setlist_id, position)
);

create table if not exists public.activity_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  entity_type text not null,
  entity_name text not null,
  details text,
  created_at timestamptz not null default timezone('utc', now())
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  palette text[] := array['#ef4444', '#3b82f6', '#22c55e', '#f97316', '#a855f7'];
  assigned_color text;
begin
  select color_choice into assigned_color
  from unnest(palette) as color_choice
  where not exists (
    select 1
    from public.profiles p
    where lower(p.color) = lower(color_choice)
  )
  limit 1;

  assigned_color := lower(
    coalesce(
      new.raw_user_meta_data ->> 'color',
      assigned_color,
      palette[(1 + floor(random() * array_length(palette, 1)))::integer]
    )
  );

  insert into public.profiles (id, display_name, color)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
    assigned_color
  )
  on conflict (id) do update
  set
    display_name = excluded.display_name,
    color = excluded.color;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.ensure_single_active_gig()
returns trigger
language plpgsql
as $$
begin
  if new.is_active then
    update public.gigs
      set is_active = false
      where id <> new.id
        and is_active = true;
  end if;
  return new;
end;
$$;

drop trigger if exists ensure_single_active_gig_trigger on public.gigs;
create trigger ensure_single_active_gig_trigger
  before insert or update on public.gigs
  for each row execute procedure public.ensure_single_active_gig();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists set_gig_gear_status_updated_at on public.gig_gear_status;
create trigger set_gig_gear_status_updated_at
  before update on public.gig_gear_status
  for each row execute procedure public.set_updated_at();

-- Seed starter categories.
insert into public.categories (name, sort_order)
values
  ('Guitars', 0),
  ('Amps', 0),
  ('Cables', 0),
  ('Mics', 0),
  ('Drums', 0),
  ('Misc', 0)
on conflict (name) do nothing;

-- RLS
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.gear_items enable row level security;
alter table public.gigs enable row level security;
alter table public.gig_gear_status enable row level security;
alter table public.songs enable row level security;
alter table public.setlists enable row level security;
alter table public.setlist_items enable row level security;
alter table public.activity_log enable row level security;

create policy "authenticated users can read profiles"
  on public.profiles for select
  to authenticated
  using (true);
create policy "authenticated users can mutate profiles"
  on public.profiles for all
  to authenticated
  using (true)
  with check (true);

create policy "authenticated users can read categories"
  on public.categories for select
  to authenticated
  using (true);
create policy "authenticated users can mutate categories"
  on public.categories for all
  to authenticated
  using (true)
  with check (true);

create policy "authenticated users can read gear"
  on public.gear_items for select
  to authenticated
  using (true);
create policy "authenticated users can mutate gear"
  on public.gear_items for all
  to authenticated
  using (true)
  with check (true);

create policy "authenticated users can read gigs"
  on public.gigs for select
  to authenticated
  using (true);
create policy "authenticated users can mutate gigs"
  on public.gigs for all
  to authenticated
  using (true)
  with check (true);

create policy "authenticated users can read gig status"
  on public.gig_gear_status for select
  to authenticated
  using (true);
create policy "authenticated users can mutate gig status"
  on public.gig_gear_status for all
  to authenticated
  using (true)
  with check (true);

create policy "authenticated users can read songs"
  on public.songs for select
  to authenticated
  using (true);
create policy "authenticated users can mutate songs"
  on public.songs for all
  to authenticated
  using (true)
  with check (true);

create policy "authenticated users can read setlists"
  on public.setlists for select
  to authenticated
  using (true);
create policy "authenticated users can mutate setlists"
  on public.setlists for all
  to authenticated
  using (true)
  with check (true);

create policy "authenticated users can read setlist items"
  on public.setlist_items for select
  to authenticated
  using (true);
create policy "authenticated users can mutate setlist items"
  on public.setlist_items for all
  to authenticated
  using (true)
  with check (true);

create policy "authenticated users can read activity"
  on public.activity_log for select
  to authenticated
  using (true);
create policy "authenticated users can mutate activity"
  on public.activity_log for all
  to authenticated
  using (true)
  with check (true);

-- Rehearsals
create table if not exists public.rehearsals (
  id bigint generated always as identity primary key,
  title text not null,
  date date not null,
  start_time time,
  end_time time,
  location text,
  notes text,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.rehearsals enable row level security;

create policy "authenticated users can read rehearsals"
  on public.rehearsals for select
  to authenticated
  using (true);
create policy "authenticated users can mutate rehearsals"
  on public.rehearsals for all
  to authenticated
  using (true)
  with check (true);

-- Realtime publication setup for gig check statuses.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'gig_gear_status'
  ) then
    alter publication supabase_realtime add table public.gig_gear_status;
  end if;
end $$;
