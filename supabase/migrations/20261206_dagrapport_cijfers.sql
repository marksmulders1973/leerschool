-- Dagrapport kort (6 dec 2026): alle cijfers van het dagrapport in één aanroep, zodat het rapport
-- zonder Claude gemaakt kan worden (scripts/dagrapport-kort.mjs). Alleen tellingen; de enige vrije
-- tekst is het begin van open meldingen. Afgeschermd met een sleutel die alleen lokaal staat
-- (~/.claude/dagrapport.env); hier staat alleen de sha256-hash. Tellingen volgen docs/sql/noordster.sql.
create or replace function public.dagrapport_cijfers(p_sleutel text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
set statement_timeout = '60s'
as $$
declare
  r jsonb;
  dag0 timestamptz := date_trunc('day', now() at time zone 'Europe/Amsterdam') at time zone 'Europe/Amsterdam';
begin
  if encode(sha256(convert_to(coalesce(p_sleutel, ''), 'UTF8')), 'hex')
     <> '2340764bab51333a223059393a236fa0e43d6fb600c14f4fd8c25560d96cfc1a' then
    raise exception 'geen toegang';
  end if;

  select jsonb_build_object(
    'nu', to_char(now() at time zone 'Europe/Amsterdam', 'YYYY-MM-DD HH24:MI'),
    'reeks', (select jsonb_agg(x order by d) from (
        select (created_at at time zone 'Europe/Amsterdam')::date d,
               count(distinct props->>'uid') filter (where name = 'question_answered') kinderen,
               count(*) filter (where name = 'question_answered') vragen,
               count(*) filter (where name = 'kwartier_reached') kw
        from events_mens
        where created_at >= dag0 - interval '14 days' and name in ('question_answered', 'kwartier_reached')
        group by 1) x),
    'actief_dag', (select jsonb_object_agg(d, n) from (
        select (created_at at time zone 'Europe/Amsterdam')::date d, count(distinct props->>'uid') n
        from events_actief where created_at >= dag0 - interval '1 day' group by 1) x),
    'nacht', (select count(distinct props->>'uid') from events_actief
        where created_at >= dag0 and created_at < dag0 + interval '6 hours'),
    'ns7', (select count(*) from (select 1 from events_mens
        where created_at > now() - interval '7 days' and props->>'uid' is not null
        group by props->>'uid'
        having count(distinct date_trunc('day', created_at at time zone 'Europe/Amsterdam')) >= 2) q),
    'ns7_was', (select count(*) from (select 1 from events_mens
        where created_at > now() - interval '14 days' and created_at <= now() - interval '7 days' and props->>'uid' is not null
        group by props->>'uid'
        having count(distinct date_trunc('day', created_at at time zone 'Europe/Amsterdam')) >= 2) q),
    'ns28', (select count(*) from (select 1 from events_mens
        where created_at > now() - interval '28 days' and props->>'uid' is not null
        group by props->>'uid'
        having count(distinct date_trunc('day', created_at at time zone 'Europe/Amsterdam')) >= 2) q),
    'act7', (select count(distinct props->>'uid') from events_actief where created_at > now() - interval '7 days'),
    'act7_was', (select count(distinct props->>'uid') from events_actief
        where created_at > now() - interval '14 days' and created_at <= now() - interval '7 days'),
    'kind7', (select count(distinct props->>'uid') from events_mens
        where name = 'question_answered' and created_at >= dag0 - interval '7 days' and created_at < dag0),
    'kind7_was', (select count(distinct props->>'uid') from events_mens
        where name = 'question_answered' and created_at >= dag0 - interval '14 days' and created_at < dag0 - interval '7 days'),
    'trechter', (select jsonb_object_agg(name, app) from (
        select name, count(distinct props->>'uid') app from events_mens
        where created_at > now() - interval '7 days'
          and name in ('familie_voor_u_toon', 'prijspagina_open', 'actie_regel_toon', 'app_fout', 'profiel_behouden', 'scan_klaar')
        group by 1) x),
    'prijs_laatste', (select to_char(max(created_at) at time zone 'Europe/Amsterdam', 'YYYY-MM-DD HH24:MI')
        from events_mens where name = 'prijspagina_open' and created_at > now() - interval '30 days'),
    'betaald', (select count(*) from payments where plan <> 'test1' and created_at > '2026-10-02'),
    'proefweken', (select count(*) from subscriptions where plan = 'proefweek' and created_at > '2026-11-07'),
    'accounts', (select count(*) from profiles_echt),
    'accounts_nieuw', (select count(*) from profiles_echt where created_at >= dag0 - interval '1 day'),
    'wachtlijst', (select count(*) from upgrade_waitlist),
    'claims', (select count(*) from partner_claims),
    'claims_7d', (select jsonb_object_agg(code, n) from (
        select code, count(*) n from partner_claims where created_at > now() - interval '7 days' group by 1) x),
    'meldingen', (select jsonb_agg(jsonb_build_object(
        't', to_char(created_at at time zone 'Europe/Amsterdam', 'DD-MM HH24:MI'),
        'm', left(regexp_replace(message, '\s+', ' ', 'g'), 230)) order by created_at)
        from wishes where status = 'pending'),
    'weekrapport', (select jsonb_build_object(
        'dag', to_char(max(created_at) at time zone 'Europe/Amsterdam', 'YYYY-MM-DD HH24:MI'),
        'n', count(*) filter (where created_at >= (select date_trunc('day', max(created_at)) from mail_log where soort = 'ouder-rapport')))
        from mail_log where soort = 'ouder-rapport')
  ) into r;
  return r;
end;
$$;

revoke all on function public.dagrapport_cijfers(text) from public;
grant execute on function public.dagrapport_cijfers(text) to anon, authenticated;
