-- PostgreSQL. Los navegadores nunca se conectan a la base: todo acceso pasa por el servidor (worker/).
-- Precios y costos en pesos chilenos, sin decimales.

create table categories (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null unique check (btrim(name) <> ''),
  position integer not null default 0
);

create table products (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  category_id text not null references categories (id),
  name text not null check (btrim(name) <> ''),
  description text not null default '',
  details text not null default '',
  visible boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index products_category on products (category_id);

-- El precio de venta incluye IVA.
create table variants (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references products (id) on delete cascade,
  name text not null check (btrim(name) <> ''),
  price integer not null check (price > 0),
  available boolean not null default true,
  position integer not null default 0,
  unique (product_id, name)
);

-- Datos internos. Van en una tabla aparte para no enviarlos por error con el catálogo.
create table variant_suppliers (
  variant_id uuid primary key references variants (id) on delete cascade,
  url text not null check (url ~ '^https://'),
  cost integer not null check (cost >= 0),
  min_days integer check (min_days >= 0),
  max_days integer check (max_days >= min_days)
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  number integer generated always as identity (start with 1001) unique,
  status text not null default 'new'
    check (status in ('new', 'confirmed', 'paid', 'shipped', 'cancelled')),
  customer_name text not null check (btrim(customer_name) <> ''),
  phone text not null check (btrim(phone) <> ''),
  email text,
  region text not null,
  comuna text not null check (btrim(comuna) <> ''),
  address text not null check (btrim(address) <> ''),
  address_extra text not null default '',
  subtotal integer not null check (subtotal > 0),
  shipping integer not null check (shipping >= 0),
  total integer generated always as (subtotal + shipping) stored,
  created_at timestamptz not null default now()
);
create index orders_created on orders (created_at desc);

-- Copia el nombre y el precio: un cambio en el catálogo no altera pedidos anteriores.
create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  variant_id uuid references variants (id) on delete set null,
  product_name text not null,
  variant_name text not null,
  price integer not null check (price > 0),
  quantity integer not null check (quantity > 0)
);
create index order_items_order on order_items (order_id);
create index order_items_variant on order_items (variant_id);

-- Un pedido puede necesitar varias compras en AliExpress.
create table purchases (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  supplier_order text not null check (btrim(supplier_order) <> ''),
  tracking text,
  cost integer check (cost >= 0),
  created_at timestamptz not null default now()
);
create index purchases_order on purchases (order_id);

-- Se guarda una huella de la sesión, no el valor que tiene el navegador.
create table admin_sessions (
  token_hash text primary key,
  expires_at timestamptz not null
);

create table login_failures (
  failed_at timestamptz not null default now()
);
create index login_failures_at on login_failures (failed_at);

-- Pagos de prueba con Mercado Pago (worker/api.ts). No son pedidos reales.
create table sandbox_orders (
  ref text primary key,
  owner text not null,
  items text not null,
  total integer not null,
  status text not null default 'pending',
  payment_id text,
  created_at timestamptz not null default now()
);
