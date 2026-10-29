-- Photo gallery. One is enough. Up to six. Nothing is locked behind tokens.

alter table profiles add column if not exists photos jsonb not null default '[]';
