-- Human or AI · Postgres schema
create extension if not exists "pgcrypto";

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  handle text not null unique,
  country char(2),
  rating int not null default 1000,
  games int not null default 0,
  wins int not null default 0,
  streak int not null default 0,
  weekly_points int not null default 0,
  shadow_banned boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  id uuid primary key,
  user_id uuid references users(id) on delete cascade,
  ip_hash text,
  user_agent text,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);
create index if not exists sessions_user_idx on sessions(user_id);

create table if not exists personas (
  id text primary key,
  profile_key text not null,
  archetype text not null,
  country char(2),
  difficulty text not null check (difficulty in ('easy','medium','hard')),
  rating int not null default 1000,
  games int not null default 0,
  wins int not null default 0,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists personas_profile_idx on personas(profile_key);

create table if not exists games (
  id uuid primary key default gen_random_uuid(),
  player_id uuid references users(id) on delete set null,
  persona_id text references personas(id) on delete set null,
  partner_kind text not null check (partner_kind in ('human','bot')),
  difficulty text not null check (difficulty in ('easy','medium','hard')),
  mode text not null default 'classic' check (mode in ('classic','quick')),
  country char(2),
  ip_hash text,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_ms int,
  player_guess text check (player_guess in ('human','ai')),
  confidence int,
  correct boolean,
  points int,
  rating_delta int
);
create index if not exists games_player_idx on games(player_id, started_at desc);
create index if not exists games_persona_idx on games(persona_id, started_at desc);
create index if not exists games_started_idx on games(started_at);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games(id) on delete cascade,
  side text not null check (side in ('player','partner')),
  text text not null,
  meta jsonb,
  created_at timestamptz not null default now()
);
create index if not exists messages_game_idx on messages(game_id, created_at);
create index if not exists messages_created_idx on messages(created_at);

create table if not exists votes (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games(id) on delete cascade,
  player_id uuid references users(id) on delete set null,
  guess text not null check (guess in ('human','ai')),
  confidence int not null check (confidence between 50 and 100),
  truth text not null check (truth in ('human','bot')),
  correct boolean not null,
  points int not null,
  rating_delta int not null default 0,
  detection_ms int,
  tells jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists votes_game_idx on votes(game_id);
create index if not exists votes_created_idx on votes(created_at);

create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  game_id uuid references games(id) on delete set null,
  reporter_id uuid references users(id) on delete set null,
  reason text not null,
  details text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists analytics_events (
  id bigserial primary key,
  name text not null,
  game_id uuid,
  persona_id text,
  payload jsonb,
  created_at timestamptz not null default now()
);
create index if not exists analytics_name_idx on analytics_events(name, created_at);

create or replace view persona_performance as
select
  p.profile_key,
  p.archetype,
  p.difficulty,
  p.rating,
  count(g.id) as games,
  coalesce(avg(case when g.correct then 1 else 0 end), 0) as detection_rate,
  coalesce(avg(g.duration_ms), 0) as avg_detection_ms
from personas p
left join games g on g.persona_id = p.id
group by p.profile_key, p.archetype, p.difficulty, p.rating;

create or replace view tell_performance as
select
  tell->>'id' as tell_id,
  tell->>'label' as label,
  count(*) as shown,
  avg(case when v.guess = 'ai' then 1 else 0 end) as guess_ai_rate,
  avg(case when v.truth = 'bot' then 1 else 0 end) as ai_truth_rate
from votes v
cross join lateral jsonb_array_elements(v.tells) as tell
group by 1, 2;
