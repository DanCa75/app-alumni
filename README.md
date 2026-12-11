# App del club: plantel y asistencia

Web app instalable (PWA) con React, Supabase y Cloudflare Pages.

- **Login** con código de 6 dígitos por email. Roles: jugador, manager, entrenador, PF y kine.
- **Plantel**: alta y edición de jugadores, o importación desde Excel (.xlsx) o CSV.
- **Asistencia** (manager): elegís la fecha y marcás P o A con un toque. Arriba ves los presentes sobre el total, y cuántos son FW y cuántos BK.
- **Sin señal**: las marcas quedan guardadas en el celular y se suben solas cuando vuelve la conexión.

| Rol | Ve | Puede |
|---|---|---|
| Manager | todo | cargar/editar plantel, marcar asistencia, asignar roles |
| Entrenador / PF / Kine | todo el plantel y la asistencia | solo mirar (por ahora) |
| Jugador | su ficha y su asistencia | — |

## Personalizar el club
- `src/club.config.js`: nombre y colores.
- `public/escudo.svg`: el escudo. Reemplazalo y corré `npm run icons` para regenerar los íconos de la app.
  Si tu escudo es PNG, guardalo como `public/escudo.png` (cuadrado, mínimo 512×512) y cambiá `escudo.svg` por `escudo.png` en `pwa-assets.config.js`, `index.html` y `src/App.jsx`.

## Formato del Excel / CSV
La primera fila tiene que traer los encabezados: **Nombre, Apellido, Puesto, Línea, División** (y **Email**, opcional).
- Si falta la línea, se deduce del puesto: 1–8, pilar, hooker, segunda, ala u octavo cuentan como FW; 9–15 y los puestos de tres cuartos, como BK.
- Si un jugador ya existe (mismo nombre y apellido), se actualizan sus datos en lugar de duplicarlo.
- Desde la pantalla de importación podés bajar una plantilla.

## Probar en tu compu (opcional)
```
npm install
cp .env.example .env   # y completás los dos valores
npm run dev
```
