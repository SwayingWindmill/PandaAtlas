-- Merge duplicate pandas. One real panda sometimes entered the database twice, under two slugs. A merge
-- moves every reference to the surviving panda, keeps the retired slug as a legacy slug so old links
-- still resolve, then removes the duplicate row. Where both say something, the survivor's word stays:
-- the retired panda's facts fill only the fields the survivor has none for, a fact both agree on keeps the
-- sources and the certainty of both, and other sourced statements are kept as superseded ones. Twins are
-- refused. Adds a function only; place.merge_place (0079) is the model.

begin;

create or replace function panda.merge_panda(retired_slug text, into_slug text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  retired uuid;
  survivor uuid;
  confirmed_twice text[];
begin
  if retired_slug = into_slug then
    raise exception 'panda.merge_panda: % cannot merge into itself', retired_slug;
  end if;
  select panda_id into survivor from panda.slugs where slug = into_slug;
  select panda_id into retired from panda.slugs where slug = retired_slug;
  -- Content migrations also run on fresh databases that never had these pandas, and may repeat a merge.
  if survivor is null or retired is null or retired = survivor then
    raise notice 'panda.merge_panda: nothing to merge for % into %', retired_slug, into_slug;
    return;
  end if;
  -- Twins have the same birthday and the same parents, so they can look like one panda stored twice.
  if exists (
    select 1
    from panda.fact_conclusions a
    join panda.fact_conclusions b on b.panda_id = survivor and b.is_current
    where a.panda_id = retired and a.is_current
      and a.field_key ~ '^(local\.)?(international_)?studbook_number$'
      and b.field_key ~ '^(local\.)?(international_)?studbook_number$'
      and a.value_json #>> '{}' <> b.value_json #>> '{}'
  ) or exists (
    select 1 from panda.fact_conclusions c
    where c.is_current and c.field_key ~ 'twin'
      and ((c.panda_id = retired and position('"' || into_slug || '"' in c.value_json::text) > 0)
        or (c.panda_id = survivor and position('"' || retired_slug || '"' in c.value_json::text) > 0))
  ) then
    raise exception 'panda.merge_panda: % and % are two pandas', retired_slug, into_slug;
  end if;

  -- Names: one the survivor does not have yet becomes an alias.
  update panda.names n
  set panda_id = survivor, is_primary = false,
    name_kind = case when n.name_kind in ('official', 'official_romanization') then 'alias' else n.name_kind end
  where n.panda_id = retired
    and not exists (
      select 1 from panda.names kept
      where kept.panda_id = survivor and kept.language_tag = n.language_tag and kept.value = n.value
    )
    and n.name_id = (
      select same.name_id from panda.names same
      where same.panda_id = retired and same.language_tag = n.language_tag and same.value = n.value
      order by same.is_primary desc, same.name_id limit 1
    );
  update panda.external_identifiers set panda_id = survivor where panda_id = retired;

  -- Facts.
  update panda.fact_conclusions c
  set panda_id = survivor,
    conclusion_version = c.conclusion_version + coalesce((
      select max(past.conclusion_version) from panda.fact_conclusions past
      where past.panda_id = survivor and past.field_key = c.field_key
    ), 0)
  where c.panda_id = retired
    and not exists (
      select 1 from panda.fact_conclusions kept
      where kept.panda_id = survivor and kept.field_key = c.field_key and kept.is_current
    );
  insert into panda.fact_conclusion_assertions (conclusion_id, assertion_id)
  select kept.conclusion_id, said.assertion_id
  from panda.fact_conclusions old
  join panda.fact_conclusions kept
    on kept.panda_id = survivor and kept.is_current and kept.field_key = old.field_key and kept.value_json = old.value_json
  join panda.fact_conclusion_assertions said on said.conclusion_id = old.conclusion_id
  where old.panda_id = retired and old.is_current
  on conflict do nothing;
  update panda.fact_conclusions kept
  set status = 'confirmed', last_verified_on = greatest(kept.last_verified_on, old.last_verified_on)
  from panda.fact_conclusions old
  where kept.panda_id = survivor and kept.is_current and kept.status = 'provisional'
    and old.panda_id = retired and old.is_current and old.status = 'confirmed'
    and old.field_key = kept.field_key and old.value_json = kept.value_json;
  update panda.fact_assertions a set lifecycle_state = 'superseded'
  where a.panda_id = retired
    and exists (select 1 from panda.fact_conclusions c where c.panda_id = retired and c.field_key = a.field_key)
    and not exists (
      select 1 from panda.fact_conclusion_assertions said
      join panda.fact_conclusions kept using (conclusion_id)
      where said.assertion_id = a.assertion_id and kept.panda_id = survivor
    );
  delete from panda.fact_conclusions where panda_id = retired;
  update panda.fact_assertions set panda_id = survivor where panda_id = retired;

  -- Homes and events. A home that overlaps one the survivor already has is the same stay told twice.
  update life_history.residencies r set panda_id = survivor, updated_at = now()
  where r.panda_id = retired
    and (r.residency_type <> 'primary' or not exists (
      select 1 from life_history.residencies kept
      where kept.panda_id = survivor and kept.residency_type = 'primary'
        and daterange(kept.start_on, coalesce(kept.end_on, 'infinity'::date), '[)')
          && daterange(r.start_on, coalesce(r.end_on, 'infinity'::date), '[)')
    ));
  delete from life_history.residencies where panda_id = retired;
  insert into life_history.event_participants (event_id, panda_id, participant_role)
  select event_id, survivor, participant_role from life_history.event_participants where panda_id = retired
  on conflict do nothing;
  delete from life_history.event_participants where panda_id = retired;

  -- Parentage. The same parent and child told twice becomes one record with the sources of both.
  delete from lineage.parentage_assertions
  where (child_id = retired and parent_id = survivor) or (child_id = survivor and parent_id = retired);
  -- A tentative record that the retired panda's confirmed one agrees with is confirmed too.
  confirmed_twice := array(
    select kept.assertion_id
    from lineage.parentage_assertions old
    join lineage.parentage_assertions kept
      on kept.parent_role = old.parent_role and kept.status = 'tentative'
      and case when old.child_id = retired then survivor else old.child_id end = kept.child_id
      and case when old.parent_id = retired then survivor else old.parent_id end = kept.parent_id
    where old.status = 'confirmed' and (old.child_id = retired or old.parent_id = retired)
  );
  with pairs as (
    select old.assertion_id as old_id, kept.assertion_id as kept_id
    from lineage.parentage_assertions old
    join lineage.parentage_assertions kept
      on kept.assertion_id <> old.assertion_id
      and kept.parent_role = old.parent_role
      and (kept.status in ('confirmed', 'tentative') or kept.status = old.status)
      and case when old.child_id = retired then survivor else old.child_id end = kept.child_id
      and case when old.parent_id = retired then survivor else old.parent_id end = kept.parent_id
    where old.child_id = retired or old.parent_id = retired
  ), sources as (
    insert into lineage.parentage_assertion_sources (assertion_id, source_id)
    select distinct pairs.kept_id, s.source_id
    from pairs join lineage.parentage_assertion_sources s on s.assertion_id = pairs.old_id
    on conflict do nothing
  )
  delete from lineage.parentage_assertions a using pairs where a.assertion_id = pairs.old_id;
  update lineage.parentage_assertions a set status = 'confirmed', updated_at = now()
  where a.assertion_id = any(confirmed_twice)
    and not exists (
      select 1 from lineage.parentage_assertions other
      where other.child_id = a.child_id and other.parent_role = a.parent_role and other.status = 'confirmed'
    );
  update lineage.parentage_assertions a set status = 'superseded', updated_at = now()
  where a.status = 'confirmed' and (a.child_id = retired or a.parent_id = retired)
    and exists (
      select 1 from lineage.parentage_assertions kept
      where kept.assertion_id <> a.assertion_id and kept.status = 'confirmed' and kept.parent_role = a.parent_role
        and kept.child_id = case when a.child_id = retired then survivor else a.child_id end
    );
  update lineage.parentage_assertions set child_id = survivor, updated_at = now() where child_id = retired;
  update lineage.parentage_assertions set parent_id = survivor, updated_at = now() where parent_id = retired;

  -- Photos: the survivor keeps its cover, and the others follow its own.
  if not exists (select 1 from media.panda_assets where panda_id = survivor and usage_role = 'cover') then
    delete from media.panda_assets own using media.panda_assets cover
    where own.panda_id = survivor and cover.panda_id = retired and cover.usage_role = 'cover' and own.asset_id = cover.asset_id;
  end if;
  update media.panda_assets m
  set panda_id = survivor, display_order = m.display_order + 100,
    usage_role = case
      when m.usage_role = 'cover' and exists (
        select 1 from media.panda_assets kept where kept.panda_id = survivor and kept.usage_role = 'cover'
      ) then 'gallery' else m.usage_role end
  where m.panda_id = retired
    and not exists (select 1 from media.panda_assets kept where kept.panda_id = survivor and kept.asset_id = m.asset_id)
    and not exists (
      select 1 from media.panda_assets same
      where same.panda_id = retired and same.asset_id = m.asset_id and same.usage_role < m.usage_role
    );
  delete from media.panda_assets where panda_id = retired;
  update admin_media.uploads set panda_id = survivor where panda_id = retired;
  update public.sightings set panda_id = survivor where panda_id = retired;

  -- What fans saved. Collections and seen pandas store the panda id as text; a slug is accepted too.
  insert into engagement.favorites (account_id, panda_id, favorited_at)
  select account_id, survivor, favorited_at from engagement.favorites where panda_id = retired
  on conflict (account_id, panda_id) do update
  set favorited_at = least(engagement.favorites.favorited_at, excluded.favorited_at);
  delete from engagement.favorites where panda_id = retired;
  insert into engagement.collection_pandas (collection_id, panda_id, added_at)
  select collection_id, survivor::text, min(added_at) from engagement.collection_pandas
  where panda_id in (retired::text, retired_slug) group by collection_id
  on conflict do nothing;
  delete from engagement.collection_pandas where panda_id in (retired::text, retired_slug);
  delete from engagement.seen_pandas old
  where old.panda_id in (retired::text, retired_slug)
    and exists (
      select 1 from engagement.seen_pandas kept
      where kept.account_id = old.account_id and kept.seen_id <> old.seen_id
        and (kept.panda_id in (survivor::text, into_slug)
          or (kept.panda_id = retired::text and old.panda_id = retired_slug))
    );
  update engagement.seen_pandas set panda_id = survivor::text, updated_at = now()
  where panda_id in (retired::text, retired_slug);

  -- Games. A question that offered both copies would offer one panda twice, so it is no longer asked.
  update game.attempts set selected_panda_id = survivor where selected_panda_id = retired;
  update game.attempts a set question_id = kept.question_id
  from game.questions old
  join game.questions kept on kept.target_panda_id = survivor and kept.media_asset_id = old.media_asset_id
  where old.target_panda_id = retired and a.question_id = old.question_id;
  delete from game.questions old
  where old.target_panda_id = retired
    and exists (
      select 1 from game.questions kept
      where kept.target_panda_id = survivor and kept.media_asset_id = old.media_asset_id
    );
  update game.questions
  set state = case when survivor = any(option_panda_ids) then 'disabled' else state end,
    target_panda_id = case when target_panda_id = retired then survivor else target_panda_id end,
    option_panda_ids = array_replace(option_panda_ids, retired, survivor),
    updated_at = now()
  where retired = any(option_panda_ids);
  update game.daily_pandas set panda_id = survivor where panda_id = retired;
  update game.daily_panda_results set panda_id = survivor where panda_id = retired;
  insert into game.encounters (account_id, panda_id, first_game, first_met_at, last_met_at, times_met)
  select account_id, survivor, first_game, first_met_at, last_met_at, times_met
  from game.encounters where panda_id = retired
  on conflict (account_id, panda_id) do update
  set first_game = case when excluded.first_met_at < game.encounters.first_met_at
      then excluded.first_game else game.encounters.first_game end,
    first_met_at = least(game.encounters.first_met_at, excluded.first_met_at),
    last_met_at = greatest(game.encounters.last_met_at, excluded.last_met_at),
    times_met = game.encounters.times_met + excluded.times_met;
  delete from game.encounters where panda_id = retired;

  -- The news queue and submissions name their pandas in text.
  update news.items
  set panda_ids = array_replace(array_remove(panda_ids, case when survivor::text = any(panda_ids) then retired::text end), retired::text, survivor::text),
    panda_slugs = array_replace(array_remove(panda_slugs, case when into_slug = any(panda_slugs) then retired_slug end), retired_slug, into_slug)
  where retired::text = any(panda_ids) or retired_slug = any(panda_slugs);
  update news.fact_candidates
  set target_panda_id = case when target_panda_id = retired::text then survivor::text else target_panda_id end,
    target_panda_slug = case when target_panda_slug = retired_slug then into_slug else target_panda_slug end
  where target_panda_id = retired::text or target_panda_slug = retired_slug;
  update community_intake.submissions set target_id = survivor::text
  where target_type = 'panda' and target_id in (retired::text, retired_slug);

  update panda.slugs
  set panda_id = survivor, slug_kind = 'legacy',
    valid_to = case when slug_kind = 'canonical' then greatest(current_date, valid_from) else valid_to end
  where panda_id = retired;
  delete from panda.pandas where panda_id = retired;
  update panda.pandas set updated_at = now() where panda_id = survivor;
end;
$$;

comment on function panda.merge_panda(text, text) is
  'Merges a duplicate panda into the surviving one, moving every reference and keeping the old slug.';

revoke all on function panda.merge_panda(text, text) from public;

commit;
