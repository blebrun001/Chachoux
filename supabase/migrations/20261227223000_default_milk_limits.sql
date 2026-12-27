alter table carnet.families
  alter column settings set default '{"ml":120,"min":800,"max":1200,"hours":null}'::jsonb;
