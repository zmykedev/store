-- Stock por variante: null es sin límite (se pide al proveedor por cada venta) y 0 es agotada.
alter table variants drop column available;
alter table variants add column stock integer check (stock >= 0);

-- Se revisa al terminar la transacción, para poder intercambiar los nombres de dos variantes.
alter table variants drop constraint variants_product_id_name_key;
alter table variants add constraint variants_product_id_name_key
  unique (product_id, name) deferrable initially deferred;

-- Las fotos van en la base: el disco del servidor se borra en cada publicación.
create table photos (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references products (id) on delete cascade,
  type text not null check (type in ('image/webp', 'image/jpeg', 'image/png')),
  data bytea not null check (octet_length(data) between 1 and 2000000),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index photos_product on photos (product_id, position);

-- Las zapatillas de agua ya estaban a la venta en el código: pasan a la base con el mismo texto y precio.
insert into categories (id, name) values ('verano', 'Verano') on conflict do nothing;
insert into products (id, category_id, name, description, details, visible)
values (
  'pack-zapatillas-agua',
  (select id from categories where name = 'Verano'),
  'Zapatillas de Agua Unisex',
  'Livianas, para playa, río y piscina. Lleva 1 par o el pack de 3.',
  'Tela de secado rápido · suela antideslizante · tallas 36 a 45',
  true
);
-- Los nombres deben coincidir con lib/pack.ts.
with fits (n, size) as (
  values (1, '36-37'), (2, '38-39'), (3, '40-41'), (4, '42-43'), (5, '44-45')
),
options (name, price, rank) as (
  select '1 par, talla ' || size, 14990, array[0, n, 0, 0] from fits
  union all
  select '3 pares, tallas ' || a.size || ', ' || b.size || ' y ' || c.size, 34990, array[1, a.n, b.n, c.n]
  from fits a
  join fits b on b.n >= a.n
  join fits c on c.n >= b.n
)
insert into variants (product_id, name, price, position)
select 'pack-zapatillas-agua', name, price, row_number() over (order by rank) from options;
