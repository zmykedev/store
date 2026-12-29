-- Forma de entrega: en la puerta del cliente o en la conserjería de su edificio.
alter table orders add column delivery text not null default 'door' check (delivery in ('door', 'concierge'));

-- La genera el navegador para cada pedido: si la conexión se corta y reintenta, no se guarda dos veces.
alter table orders add column request_id uuid unique;
