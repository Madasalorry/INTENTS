-- Unused A/B slot. Leave null at launch.

alter table events add column if not exists variant text;
