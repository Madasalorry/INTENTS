-- Casual mode (opt-in wording layer). Only "Short-term or FWB" (intent 'nsa')
-- users may choose it; they then pick a casual style. Rules, tokens, matching
-- and scoring are unchanged: casual users keep intent 'nsa'.
-- The check makes the database refuse casual mode for any other intent, so
-- code that changes intent must reset copy_mode in the same update.

alter table profiles add column if not exists copy_mode text not null default 'standard';
alter table profiles add column if not exists casual_style text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_copy_mode_check') then
    alter table profiles add constraint profiles_copy_mode_check check (
      (copy_mode = 'standard' and casual_style is null)
      or (copy_mode = 'casual' and intent = 'nsa' and casual_style is not null
       and casual_style in ('fun', 'fwb', 'consistent'))
    );
  end if;
end $$;
