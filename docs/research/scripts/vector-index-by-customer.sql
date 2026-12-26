-- Compares one vector index for all customers with an index for the large customer only.
-- Behind the table in stack/vector-search.md. Needs an empty database with pgvector, and takes about 2 minutes:
--   psql --dbname "$DATABASE_URL" --quiet --file docs/research/scripts/vector-index-by-customer.sql
-- Prints: search | customer | recall in % | rows in each answer | median ms.
-- Customer 1 has 50,000 random vectors, customer 2 has 2,000, and 96 others have 500 each.
\set ON_ERROR_STOP on
set client_min_messages = warning;
create extension if not exists vector;
create table p (id bigint generated always as identity primary key, tenant_id bigint not null, embedding halfvec(64) not null);
select setseed(0.4);
insert into p (tenant_id, embedding)
select case when n <= 50000 then 1 when n <= 52000 then 2 else 3 + n % 96 end,
       (select array_agg(random() - 0.5) from generate_series(1, 64) where n > 0)::halfvec from generate_series(1, 100000) n order by random();
create index p_tenant on p (tenant_id);
vacuum analyze p;
create table q as select n, (select array_agg(random() - 0.5) from generate_series(1, 64) where n > 0)::halfvec(64) v from generate_series(1, 30) n;
create table truth as select t, n, (select array_agg(id) from (select id from p where tenant_id = t order by (embedding <=> v) + 0 limit 10) x) ids from q, (values (1::bigint), (2)) g(t);
create function near(t bigint, v halfvec, k int) returns bigint[] language plpgsql as $$ declare r bigint[]; begin
  select array_agg(id) into r from (select id from p where tenant_id = t order by embedding <=> v limit k) x; return r; end $$;
create function measure(label text, t bigint) returns table (what text, tenant bigint, recall numeric, rows_found numeric, median_ms numeric) language plpgsql as $$
declare s timestamptz; r bigint[]; hit int := 0; found int := 0; ms numeric[] := '{}'; c record; begin
  for c in select q.n, q.v, truth.ids from q join truth on truth.n = q.n and truth.t = measure.t loop
    s := clock_timestamp(); r := near(measure.t, c.v, 10);
    ms := ms || (extract(epoch from clock_timestamp() - s) * 1000)::numeric;
    hit := hit + (select count(*) from unnest(r) x where x = any (c.ids)); found := found + coalesce(array_length(r, 1), 0);
  end loop;
  return query select label, measure.t, round(100.0 * hit / 300, 0), round(found / 30.0, 1), round((select percentile_cont(0.5) within group (order by x) from unnest(ms) x)::numeric, 1); end $$;
\pset format unaligned
\pset tuples_only on
select extversion from pg_extension where extname = 'vector';
set hnsw.iterative_scan = strict_order;
select * from measure('no vector index', 1);
select * from measure('no vector index', 2);
set maintenance_work_mem = '400MB';
create index whole on p using hnsw (embedding halfvec_cosine_ops);
\c
set hnsw.iterative_scan = strict_order;
select * from measure('one index for all', 1);
select * from measure('one index for all', 2);
set hnsw.ef_search = 200;
select * from measure('one index for all, ef 200', 1);
select * from measure('one index for all, ef 200', 2);
drop index whole;
set maintenance_work_mem = '400MB';
create index only1 on p using hnsw (embedding halfvec_cosine_ops) where tenant_id = 1;
\c
set hnsw.iterative_scan = strict_order;
set plan_cache_mode = force_custom_plan;
select * from measure('index for the large one', 1);
select * from measure('index for the large one', 2);
set hnsw.ef_search = 200;
select * from measure('index for the large one, ef 200', 1);
select * from measure('index for the large one, ef 200', 2);
