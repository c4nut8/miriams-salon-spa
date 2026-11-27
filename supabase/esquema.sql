-- Base de datos de Miriam's Salon & Spa (Supabase / PostgreSQL)
-- Ejecutar completo en Supabase → SQL Editor → Run.

create sequence if not exists clientes_web_seq;
grant usage on sequence clientes_web_seq to anon, authenticated;

create table if not exists clientes (
  id          text primary key default ('W' || lpad(nextval('clientes_web_seq')::text, 4, '0')),
  nombre      text not null,
  apellidos   text,
  celular     char(9) not null unique,
  nacimiento  date,
  sexo        text,
  grupo_edad  text,
  distrito    text,
  intereses   text[],
  origen      text,                          -- cómo nos conoció
  origen_registro text,                      -- Página web o Panel
  acepta_datos     boolean not null default false,
  acepta_whatsapp  boolean not null default false,
  nivel       text not null default 'Nueva', -- segmento K-Means (lo actualiza el panel)
  creado      timestamptz not null default now()
);

create table if not exists citas (            -- registro que reemplaza al cuaderno
  id          text primary key,
  fecha       date not null,
  hora        text not null,
  cliente_id  text not null references clientes(id),
  estado      text not null default 'Programada'
              check (estado in ('Programada','Atendida','Reprogramada','Cancelada','No asistió')),
  tipo        text,                           -- Nueva, Recurrente, Seguimiento
  ocasion     text,
  promocion   text,
  servicios   jsonb not null,                 -- [{codigo, precio, descuento, monto}]
  reprogramada_desde text,
  solicitud_id bigint,
  creado      timestamptz not null default now()
);
create index if not exists citas_fecha on citas(fecha);
create index if not exists citas_cliente on citas(cliente_id);

create table if not exists solicitudes (      -- pedidos de reserva desde la página
  id        bigint generated always as identity primary key,
  nombre    text not null,
  celular   char(9) not null,
  servicio  text not null,                    -- código del servicio
  fecha     date not null,
  hora      text not null,
  nota      text,
  promocion text,
  estado    text not null default 'Pendiente', -- Pendiente, Confirmada, Rechazada
  cita_id   text,
  creado    timestamptz not null default now()
);

create table if not exists campanas (         -- mensajes enviados y respuesta (modelo de conversión)
  id          bigint generated always as identity primary key,
  cliente_id  text references clientes(id),
  campana     text,                           -- Reactivación, Festividad, Cumpleaños, Seguimiento
  segmento    text,
  prob_recompra numeric(5,3),
  prob_conversion numeric(5,3),
  descuento   int,
  promocion   text,
  enviado     timestamptz default now(),
  respondio   boolean,
  reservo     boolean
);

create table if not exists inventario (
  codigo    text primary key,
  producto  text not null,
  categoria text,
  precio    numeric(8,2),
  stock     int not null default 0,
  minimo    int not null default 0,
  estado    text
);

-- Seguridad por filas: la página pública solo registra clientes y pide reservas;
-- el panel (usuaria autenticada) gestiona todo.
alter table clientes    enable row level security;
alter table citas       enable row level security;
alter table solicitudes enable row level security;
alter table campanas    enable row level security;
alter table inventario  enable row level security;

create policy "publico registra clientes" on clientes    for insert to anon with check (acepta_datos);
create policy "publico pide reservas"     on solicitudes for insert to anon with check (true);
create policy "panel clientes"    on clientes    for all to authenticated using (true) with check (true);
create policy "panel citas"       on citas       for all to authenticated using (true) with check (true);
create policy "panel solicitudes" on solicitudes for all to authenticated using (true) with check (true);
create policy "panel campanas"    on campanas    for all to authenticated using (true) with check (true);
create policy "panel inventario"  on inventario  for all to authenticated using (true) with check (true);

-- Consulta pública mínima: con el celular devuelve solo nombre, nivel y nacimiento
-- para mostrar la promoción que le corresponde, sin exponer los demás datos.
create or replace function nivel_por_celular(cel text)
returns table (nombre text, nivel text, nacimiento date)
language sql security definer set search_path = public as $$
  select c.nombre, c.nivel, c.nacimiento from clientes c where c.celular = cel limit 1;
$$;
grant execute on function nivel_por_celular(text) to anon;
