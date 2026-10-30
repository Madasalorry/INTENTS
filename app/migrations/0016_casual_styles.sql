-- Six casual styles (Google Doc v1.1_SandC): adds exploring, chat_first and dtf
-- to fun, fwb and consistent. "dtf" is allowed for testing only and is pinned
-- for review before deployment (CLAUDE.md). Same rule as 0015 otherwise:
-- casual only with intent 'nsa' and a non-null style.

alter table profiles drop constraint if exists profiles_copy_mode_check;
alter table profiles add constraint profiles_copy_mode_check check (
  (copy_mode = 'standard' and casual_style is null)
  or (copy_mode = 'casual' and intent = 'nsa' and casual_style is not null
   and casual_style in ('fun', 'fwb', 'consistent', 'exploring', 'chat_first', 'dtf'))
);
