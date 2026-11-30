-- =====================================================================
-- 0005_indexes.sql - Index Performa untuk Query Berdasarkan Cabang
-- =====================================================================

-- Percepat pencarian order milik cabang aktif
create index if not exists orders_customer_id_idx on public.orders (customer_id);

-- Percepat pengurutan order terbaru di dashboard & riwayat
create index if not exists orders_created_at_idx on public.orders (created_at desc);
