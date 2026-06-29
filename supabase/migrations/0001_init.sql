create table personas (
  id uuid primary key,
  age int not null,
  sex text not null,
  marital_status text,
  family_type text,
  housing_type text,
  education_level text,
  occupation text,
  province text not null,
  district text,
  persona_concise text not null,
  persona_full text not null
);
create index personas_age_idx on personas(age);
create index personas_sex_idx on personas(sex);
create index personas_province_idx on personas(province);
create index personas_district_idx on personas(district);
create index personas_occupation_idx on personas(occupation);
create index personas_marital_idx on personas(marital_status);

create table runs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  hypothesis text not null default '',
  product_context text not null default '',
  model text not null,
  segment jsonb not null,        -- 필터 조건
  questions jsonb not null,      -- Question[]
  persona_count int not null,
  status text not null default 'running', -- running | done | failed
  created_at timestamptz not null default now()
);

create table responses (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references runs(id) on delete cascade,
  persona_id uuid not null references personas(id),
  answers jsonb,                 -- { [questionId]: value }
  raw_text text,
  status text not null,          -- ok | failed
  created_at timestamptz not null default now()
);
create index responses_run_idx on responses(run_id);

create table run_insights (
  run_id uuid primary key references runs(id) on delete cascade,
  distributions jsonb not null,  -- { [questionId]: { [option]: count } }
  themes jsonb not null,         -- Theme[]
  quotes jsonb not null,         -- Quote[]
  counterarguments jsonb not null-- Counterargument[]
);
