-- The family tree shows parents that no official record confirms yet, marked as such, so a release has
-- to say which parentage records are tentative. Expand only: releases sealed before this one held
-- confirmed records alone, which is the default.

begin;

alter table public_read.lineage
  add column status text not null default 'confirmed' check (status in ('confirmed', 'tentative'));

commit;
