-- Datos que solo el dueño puede dar: se escriben en /admin/ y nunca en el repositorio, que es público.
-- 'bank' es privado: solo lo entrega la API de administración.
create table store_settings (
  section text primary key check (section in ('seller', 'whatsapp', 'shipping', 'returns', 'bank')),
  value jsonb not null,
  updated_at timestamptz not null default now()
);
