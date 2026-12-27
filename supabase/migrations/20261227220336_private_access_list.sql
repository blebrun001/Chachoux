create table carnet.allowed_emails (email text primary key check (email = lower(trim(email))));
alter table carnet.allowed_emails enable row level security;
revoke all on carnet.allowed_emails from public, anon, authenticated;
