# Servidor de la IA

Intermediario chico (Cloudflare Workers, plan gratis) entre la app y Gemini, para que la gente use la IA sin sacar una clave. La clave vive solo aquí, como el secreto `GEMINI_KEY`: nunca en el repositorio, el APK ni la web.

- Cuenta los usos por día (persona, conexión y total) y corta al llegar al tope (`vars` en `wrangler.jsonc`). Un mensaje gasta 1 uso, o 1 por foto si trae varias (hasta 5).
- No guarda ni registra mensajes ni fotos. De cada conexión guarda solo una huella, que se borra al día siguiente. Del día queda solo el total (usos, personas, cuántas llegaron a su tope).
- `GET /admin` entrega esos totales a la app privada, con la clave que crea la app. El servidor la conoce por `ADMIN_HASH` (su huella SHA-256, en `vars`, solo en `workout-ia`) o por `ADMIN_KEY` (secreto de Cloudflare). Desde ahí se le quita el tope por persona a un solo teléfono, el del dueño (`POST /admin`), que además ve el cupo entre todos (`/cupo`), y se crean códigos de un solo uso que suben a un amigo a 30 (`/codigo`; vencen a los 7 días si nadie los usa). Sin ninguna no responde nada útil, y la IA sigue igual.
- Con el plan gratis, los términos de Gemini no permiten ofrecerlo en Europa: ahí responde que no está disponible.
- El proyecto de Google debe seguir **sin facturación**: así lo peor que puede pasar es que se acabe el cupo del día.

Prueba: `npm i --no-save miniflare@4 && node prueba.mjs` (no llama a Google).
