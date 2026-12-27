-- Openbaar scorebord per niveau voor het spel "Wie steelt de koekjes?" (public/koekjes.html).
-- Geen persoonsgegevens: speurnaam uit een vaste lijst, speler = willekeurige code die alleen op het eigen apparaat staat.
-- De tabel is dicht voor bezoekers; alles loopt via de drie functies hieronder.
create table if not exists public.koekjes_scores (
  speler uuid not null,
  niveau smallint not null check (niveau between 0 and 3),
  zaak integer not null check (zaak between 1 and 999),
  punten smallint not null check (punten between 0 and 1000 and punten % 100 = 0),
  naam text not null,
  gemaakt timestamptz not null default now(),
  primary key (speler, niveau, zaak)
);
alter table public.koekjes_scores enable row level security;
revoke all on public.koekjes_scores from anon, authenticated;
create index if not exists koekjes_scores_niveau on public.koekjes_scores (niveau, speler);

-- Scores insturen. Een zaak telt per speler één keer: de eerste score blijft staan.
create or replace function public.koekjes_meld(p_speler uuid, p_naam text, p_zaken jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_speler is null or p_naam is null or p_naam !~ '^(Slimme|Snelle|Stille|Dappere|Vrolijke|Scherpe|Handige|Rustige|Sluwe|Stoere|Lieve|Grote) (Vos|Uil|Das|Beer|Kat|Hond|Egel|Otter|Panda|Tijger|Haas|Raaf|Specht|Eekhoorn|Bever|Mol) [1-9][0-9]?$' then
    raise exception 'ongeldige speurnaam';
  end if;
  if jsonb_typeof(p_zaken) is distinct from 'array' or jsonb_array_length(p_zaken) > 50 then
    raise exception 'ongeldige zaken';
  end if;
  insert into public.koekjes_scores (speler, niveau, zaak, punten, naam)
  select p_speler, (x->>'lv')::smallint, (x->>'no')::int, (x->>'p')::smallint, p_naam
  from jsonb_array_elements(p_zaken) x
  on conflict do nothing;
  update public.koekjes_scores set naam = p_naam where speler = p_speler and naam <> p_naam;
end $$;

-- Beste tien van een niveau, plus de eigen plek als die lager is. De spelercode gaat nooit naar buiten.
create or replace function public.koekjes_top(p_niveau int, p_speler uuid default null)
returns table (plaats bigint, naam text, punten bigint, zaken bigint, ik boolean)
language sql stable security definer set search_path = '' as $$
  with t as (
    select s.speler, max(s.naam) naam, sum(s.punten) punten, count(*) zaken, max(s.gemaakt) laatst
    from public.koekjes_scores s where s.niveau = p_niveau group by s.speler
  ), r as (
    select t.*, row_number() over (order by t.punten desc, t.zaken, t.laatst, t.speler) plaats from t
  )
  select r.plaats, r.naam, r.punten, r.zaken, coalesce(r.speler = p_speler, false)
  from r where r.plaats <= 10 or r.speler = p_speler order by r.plaats;
$$;

-- Speler haalt zichzelf van het bord.
create or replace function public.koekjes_weg(p_speler uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.koekjes_scores where speler = p_speler;
$$;

revoke all on function public.koekjes_meld(uuid, text, jsonb), public.koekjes_top(int, uuid), public.koekjes_weg(uuid) from public;
grant execute on function public.koekjes_meld(uuid, text, jsonb), public.koekjes_top(int, uuid), public.koekjes_weg(uuid) to anon, authenticated;
