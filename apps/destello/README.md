# Destello

Cada mensaje, una luz. Planta un árbol de Navidad, compártelo, y tu gente lo enciende con sus mensajes. Se abren el 25.

`destello.byhass.com` · Next.js, three.js, Supabase y Cloudflare R2.

## Trabajar aquí

```bash
cp apps/destello/.env.example apps/destello/.env.local
pnpm --filter @hass/destello db    # una base propia, en memoria
pnpm --filter @hass/destello dev   # http://localhost:3003
pnpm --filter @hass/destello test
```

## Dónde está cada cosa

| | |
| --- | --- |
| `src/world` | El lugar en 3D: árbol, bosque, cielo, Hassi, sus amigos, los regalos |
| `src/components` | Lo que va encima: portada, decorar, dejar un regalo, compartir |
| `src/music` | La música y cómo la siguen las luces |
| `src/lib/words.ts` | Todos los textos, en español e inglés |
| `src/world/palettes.ts`, `ids.ts` | Colores de árbol y cielo, luces, esferas, mascotas, adornos |
| `src/lib/postcard.ts` | Las tres postales que se descargan |
| `src/world/poses.ts` | Las caritas y poses de todos para la foto |
| `src/lib/server/cover.tsx`, `og` | La imagen que sale con cada enlace en un chat |
| `tools/estudio.tsx` | Con qué se toman las miniaturas y las fotos de `og` |

La canción que suena por defecto es `TUNE`, en `src/lib/music.ts`. `music/bucle.py` corta un tramo de cualquier canción para que dé vueltas sin que se note y anota sus notas para las luces.

## La base

`supabase/migrations/002_destello.sql` solo agrega: dos tablas `destello_*` y sus funciones. Nadie lee las tablas directamente; todo pasa por las funciones, que guardan sellados los mensajes hasta el 25 y solo se los entregan a quien tiene la llave del árbol.

## Las fotos

Una foto también puede ser un regalo. Va a un espacio privado de Cloudflare R2, sin los datos de dónde se tomó, y es tan secreta como un mensaje: solo la ve quien tiene la llave del árbol, desde el 25. Si se quita el regalo, se borra.

Hacen falta las cuatro variables `R2_*` de `.env.example`; sin ellas, el resto funciona igual y la opción no aparece.

Para conectarlas en la página publicada, con el espacio privado ya creado, `pnpm --filter @hass/destello r2` pide la llave de Cloudflare (un «Account API token» con «Object Read & Write» solo para ese espacio), la prueba, la guarda en Vercel y publica de nuevo.
