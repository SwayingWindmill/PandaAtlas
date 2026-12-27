-- 熊猫近况 catalog: what happened to pandas lately, each entry with its source (validated by the API).
-- This migration creates the table only. Entries come from data/curation/panda-news/panda-news.json
-- through the curation.content batch. GET /api/v2/panda-news returns published entries only.

begin;

create table if not exists panda.news_catalog (
  catalog_id smallint primary key default 1,
  version text not null,
  document jsonb not null,
  updated_at timestamptz not null default now(),
  constraint news_catalog_singleton check (catalog_id = 1),
  constraint news_catalog_document_object check (jsonb_typeof(document) = 'object'),
  constraint news_catalog_items_array check (jsonb_typeof(document -> 'items') = 'array')
);

grant select on panda.news_catalog to zhipanda_app;

commit;
