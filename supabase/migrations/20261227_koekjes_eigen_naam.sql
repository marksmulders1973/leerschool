-- Eigen naam op het koekjesscorebord: één woord, 2 t/m 8 letters, zonder scheldwoorden.
-- De naam wordt eerst platgeslagen (kleine letters, accenten weg, c/q=k, y=i, ph=f, dubbele letters enkel),
-- zodat varianten als "Kuuut" en "Phuck" ook afvallen. De patronen zijn op die platte vorm geschreven.
create or replace function public.koekjes_naam_ok(p_naam text)
returns boolean language plpgsql immutable set search_path = '' as $$
declare r text; n text;
begin
  if p_naam is null then return false; end if;
  if p_naam ~ '^(Slimme|Snelle|Stille|Dappere|Vrolijke|Scherpe|Handige|Rustige|Sluwe|Stoere|Lieve|Grote) (Vos|Uil|Das|Beer|Kat|Hond|Egel|Otter|Panda|Tijger|Haas|Raaf|Specht|Eekhoorn|Bever|Mol) [1-9][0-9]?$' then return true; end if;
  if p_naam !~ '^[A-Za-zÀ-ÖØ-öø-ſ]{2,8}$' then return false; end if;
  r := regexp_replace(normalize(lower(p_naam), NFD), '[\u0300-\u036f]', '', 'g');
  r := replace(replace(replace(replace(r, 'ı', 'i'), 'ø', 'o'), 'ł', 'l'), 'ß', 'ss');
  if r ~ '^k+$|kkk|kkr|knk|kvt|fvk|fvc|fck|gvd|^amk$|^wtf$|^stfu$|^kys$|^milf|^xtc$' then return false; end if;
  n := regexp_replace(translate(replace(r, 'ph', 'f'), 'cqy', 'kki'), '(.)\1+', '\1', 'g');
  return n !~ ('kanker|kenker|tering|tifus|tiefus|kolere|klere|pleuris|hoer|slet|slut|^kut(je|jes|ten|er|kop|wijf|kind|hoer|zoi|hond|mam)?$|kut$|^kutw|^kutk|^kutv'
    || '|^lul(o|en|ig|etje|hanes)?$|lul$|^pik(je|ie|en)?$|(dik|dike|grote|mijn|lange|klein|kleine)pik$|piemel|pimel|penis|vagina|^anal(s|sex)?$|^anus|sex|seks|porn|dildo|sperma|orgasm|masturb|^kondom|^pijp(en|er)|^ruker|aftrek|geil|blowj|gangb|tiet|tepel|^borst'
    || '|neuk|neuq|fuk|fuhk|^fok(ing|in|of|je|jou|u|iou)?$|^fak(u|iu|iou|ing|er)?$|bitkh|^biatkh|whore|pusi|^kunt$|^dikhead|^kum$|bastard|ashole|^ars(e|kh)|^motherf|shit|sheit|skhijt|skheit|^skhet|stront|poep|drol$|^pis(en|er|t|kop|ing|nikht)?$|zeik|^kak(en|er|je|ker)?$'
    || '|klote|klotz|^zak(ig|kenw)|balzak|vetzak|dikzak|^eikel|^loser|idiot|debiel|imbek|mongol|^sukel|^klojo|^dom(kop|bo|or|me)?$|^stom|^lelijk|^stink|^trut|^tef$|^teven|wijf|^kreng|^zwijn|^varken|^mafkees|^mafkes|^gek(kie)?$'
    || '|fliker|^homo(s|tje|fiel)?$|homo$|^gai$|^lesbo|^mietje|^trani|^travo|neger|niger|niga|^zwarte|roetmop|makak|^spleto|^smous|^jod(e|en|enz)?$|hitler|^adolf|nazi$|^nazis|^fuhrer|^fuehr|^heil|^siegh|holokau|auskhw|^hamas$|teroris'
    || '|pedo(s|fiel|fil)?$|^pedof|^paedo|verkrakh|rapist|^rape(d|r)?$|inkest|moord|mord$|^dod$|^sterf|suikid|^aids|godver|^sodem|^verek|kokaine|^kokain|^heroin|wiet$'
    || '|kurwa|kurva|^jeba|^jebi|pizd|^huj|^suka$|orospu|siktir|sikti|^sikim|^gavat|^kekh|^kahba|^kehba|^sharmut|^kharm|^zemel$|^zamel$|^hmar$|fotze|^hure$|wikhs|putain|^pute$|^puta|merde|mierda|^salop|konard|enkul|^kabron');
end $$;

create or replace function public.koekjes_meld(p_speler uuid, p_naam text, p_zaken jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_speler is null or not public.koekjes_naam_ok(p_naam) then raise exception 'ongeldige naam'; end if;
  if jsonb_typeof(p_zaken) is distinct from 'array' or jsonb_array_length(p_zaken) > 50 then
    raise exception 'ongeldige zaken';
  end if;
  if position(' ' in p_naam) = 0 then p_naam := upper(left(p_naam, 1)) || lower(substr(p_naam, 2)); end if;
  insert into public.koekjes_scores (speler, niveau, zaak, punten, naam)
  select p_speler, (x->>'lv')::smallint, (x->>'no')::int, (x->>'p')::smallint, p_naam
  from jsonb_array_elements(p_zaken) x
  on conflict do nothing;
  update public.koekjes_scores set naam = p_naam where speler = p_speler and naam <> p_naam;
end $$;

revoke all on function public.koekjes_naam_ok(text) from public;
grant execute on function public.koekjes_naam_ok(text) to anon, authenticated;
