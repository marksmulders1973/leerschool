-- Leer wat je wilt (8 dec 2026, Mark: "dat iedereen alles kan leren, en wat gemaakt is komt in het
-- algehele bestand zodat het niet twee keer gemaakt hoeft te worden").
-- Eén rij per gemaakte les. De sleutel is "onderwerp|groepen" (bv. "jagers-en-verzamelaars|groep5-6"):
-- vraagt een tweede kind hetzelfde, dan krijgt het deze les en wordt er niets nieuws gemaakt.
-- Schrijven kan alleen de server (service role, api/maak-les.js). Lezen mag iedereen, behalve lessen
-- die zijn weggehaald (status 'weg'). Er staat niets in over wie de les vroeg.
create table if not exists public.gemaakte_lessen (
  id uuid primary key default gen_random_uuid(),
  sleutel text not null unique,
  titel text not null,
  vak text not null default '',
  band text not null,
  les jsonb not null,
  status text not null default 'nieuw' check (status in ('nieuw', 'goed', 'weg')),
  created_at timestamptz not null default now()
);

alter table public.gemaakte_lessen enable row level security;

drop policy if exists gemaakte_lessen_lezen on public.gemaakte_lessen;
create policy gemaakte_lessen_lezen on public.gemaakte_lessen
  for select to anon, authenticated
  using (status <> 'weg');

revoke insert, update, delete on public.gemaakte_lessen from anon, authenticated;
