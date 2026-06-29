-- 조사 히스토리 휴지통: 소프트 삭제 표시 컬럼
alter table runs add column if not exists deleted_at timestamptz;
create index if not exists runs_deleted_at_idx on runs(deleted_at);
create index if not exists runs_created_at_idx on runs(created_at desc);
