-- MeyGM: esquema de la base privada en Supabase (proyecto centro-control-gm).
-- Sirve para reconstruir la base si algún día hace falta. No contiene datos.
create table if not exists public.app_owners (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz default now()
);
create table if not exists public.items (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null,
  data jsonb not null,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.app_owners enable row level security;
alter table public.items enable row level security;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.app_owners where user_id = (select auth.uid()));
$$;

create policy "owners read self" on public.app_owners for select using (user_id = (select auth.uid()));
create policy "own select" on public.items for select using (user_id = (select auth.uid()) and public.is_owner());
create policy "own insert" on public.items for insert with check (user_id = (select auth.uid()) and public.is_owner());
create policy "own update" on public.items for update using (user_id = (select auth.uid()) and public.is_owner()) with check (user_id = (select auth.uid()));
create policy "own delete" on public.items for delete using (user_id = (select auth.uid()) and public.is_owner());

-- Activar la cuenta de la dueña (después de que cree su cuenta en la app):
-- insert into public.app_owners (user_id) select id from auth.users where email = '<correo>';
-- La función "assistant" necesita el secreto ANTHROPIC_API_KEY en Edge Functions › Secrets.
