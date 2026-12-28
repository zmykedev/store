alter table variants add column stock integer check (stock >= 0); alter table variants drop column available;
