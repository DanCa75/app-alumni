-- Correr UNA vez, después de haber entrado a la app con tu email.
-- Te convierte en manager (desde ahí, asignás los roles del resto desde la app).
update public.perfiles set rol = 'manager'
where email = lower('TU_EMAIL@ejemplo.com');

-- Verificación:
select email, rol from public.perfiles order by creado_en;
