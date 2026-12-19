-- Store the lightweight source version token of the last completed Ask Panda sync so unchanged
-- scheduled ticks skip rebuilding and hashing the full corpus.

begin;

alter table ask.index_state
  add column if not exists source_version text;

commit;
