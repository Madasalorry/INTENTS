-- Published playground design (owner only). Additive.
--
-- Each publish adds a row; "revert to built-in" adds a row with a null design. The current design is
-- the newest row (null means: use the built-in design). Rows are kept as history. The design is the
-- playground JSON after the same validation as Import. Nothing here touches scoring, tokens or copy.

create table if not exists published_design (
  id bigserial primary key,
  design jsonb,
  published_by text not null,
  published_at timestamptz not null default now()
);

create index if not exists published_design_newest on published_design (id desc);
