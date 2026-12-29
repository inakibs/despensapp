# 12 — Decisiones

Aprobadas el 2026-12-03. Prevalecen sobre los documentos 01–11 si hay conflicto.

1. Hosting: Cloudflare Workers Static Assets.
2. Región de Supabase: UE (eu-west-1).
3. Entornos: local y CI efímero; el proyecto Supabase actual es producción; staging aparte antes de tener usuarios reales.
4. Planificador: Supabase Cron + Edge Function.
5. Email: invitación por enlace copiable; SMTP propio antes de usuarios reales.
6. Sin tabla `personal_spaces`; el ámbito personal usa `owner_user_id`.
7. `household_members` sin estado `pending`/`invited`; la invitación vive en su tabla.
8. `admin` gestiona `member` y `viewer`; solo `owner` crea o cambia admins.
9. `viewer` es de solo lectura en todos los módulos del hogar.
10. Una receta de hogar permanece en el hogar cuando su autor se va, y este pierde el acceso.
11. Recetas públicas solo para usuarios autenticados; publicación cerrada hasta tener moderación.
12. Orden de fases:

| Fase | Entrega |
| --- | --- |
| 0 | Scaffold, tokens, CI, Supabase local |
| 1 | Maquetas HTML, auth, perfil, espacio personal. Onboarding solo «continuar en personal» |
| 2 | Hogares, roles, invitaciones, contexto |
| 3 | Shell responsive y navegación |
| 4 | Catálogo y compras |
| 5 | Despensa, scheduler, avisos in-app |
| 6 | Recetas y planificación |
| 7 | Tareas, actividades, mascotas |
| 8 | PWA y push |
| 9 | Endurecimiento y lanzamiento |

La clave de frontend es `VITE_SUPABASE_PUBLISHABLE_KEY`.

## Fase 1 (2026-12-03)

- Estilo aprobado con maquetas: verde salvia e Inter.
- El registro pide el nombre visible; la foto de perfil se aplaza a la fase 2.
- Auth con flujo PKCE: el enlace de recuperación debe abrirse en el navegador que lo pidió.
- El idioma no se edita mientras solo exista el español.

Pendiente de configurar en el proyecto de producción antes de usarlo: confirmación de email, contraseña mínima de 8 con letras y números, URL del sitio y de redirección, y SMTP propio.

## Entornos (2026-12-04, sustituye al punto 3)

- El proyecto Supabase `cuetnbkuuiivwyvxglye` pasa a ser **desarrollo**.
- Producción queda por crear antes de tener usuarios reales.
- No se requiere Docker en el equipo de desarrollo; CI usa un Supabase local efímero.

## Fase 2: hogares (2026-12-04)

- Altas, bajas, roles e invitaciones pasan solo por funciones de base de datos; no hay escritura directa.
- La invitación va ligada a un correo, dura 7 días, es de un solo uso y deja de valer si quien la creó pierde el permiso.
- El nombre del hogar no se muestra antes de aceptar.
- Quienes comparten un hogar activo ven el perfil entre sí.
- No se puede borrar la cuenta de un único propietario sin transferir antes la propiedad.
- El borrado definitivo de hogares no existe; se archivan.
- El aviso «authenticated_security_definer_function_executable» del asesor de Supabase es esperado en las funciones de hogares: cada una comprueba permisos y tiene pruebas.
- El token de invitación viaja en el fragmento de la URL, se retira de la barra de direcciones y solo se conserva en `sessionStorage` hasta aceptarlo.
- Foto de perfil en bucket privado `avatars`: JPEG recortado a 512 px en el navegador (sin metadatos), URL firmada de 1 hora.
- Pendiente: borrar los archivos al eliminar una cuenta, cuando exista esa función.

## Fase 3: navegación (2026-12-06)

- Menú completo; los módulos sin construir aparecen como «pronto», sin enlace. Gastos y Salud no se muestran.
- Barra inferior en móvil con «Más»; barra lateral desde 1024 px.
- Iconos de línea propios en `src/app/navigation.ts`, sin dependencia de Lucide por ahora.

## Fase 4: compra (2026-12-06)

- Inicio y «Compra» muestran la lista del espacio activo en fichas; una lista por espacio, creada por la base de datos.
- Un producto aparece una sola vez por lista; al volver a añadirlo regresa a pendiente.
- Marcar como comprado no toca la despensa.
- Iconos de categoría con emoji genéricos.
- Aplazado: cantidades y unidades, productos propios del hogar, asignación, historial y duplicado de listas, tiempo real.

## Despliegue de migraciones (2026-12-06)

- `db-deploy.yml` aplica las migraciones al fusionar en `main`, previa simulación.
- Usa el environment `supabase-dev` con los secretos `SUPABASE_ACCESS_TOKEN` y `SUPABASE_DB_PASSWORD`; nunca en el código ni en el chat.
- Producción real tendrá su propio environment con revisores obligatorios.

## Compra del hogar y selector (2026-12-06)

- Personal queda para salud (desactivada); la compra existe solo en el hogar. Sin lista personal.
- Sin elección previa, Inicio abre el primer hogar; el espacio personal solo si se elige.
- Catálogo global ampliado (~430 productos) y productos propios por hogar, que solo crean quienes pueden editar.
- Hoja inferior con altura fija: categorías, tarjetas, buscador abajo y «Cancelar» a la derecha. Tocar una tarjeta añade el producto; si ya está pendiente, lo quita. Sin cantidades.

## Compra estilo Bring (2026-12-07)

- Barra inferior siempre visible (campo grande con etiqueta + «Añadir» en línea); al enfocar el campo se abre el catálogo de altura fija, que se cierra con «✕».
- Rojo = en la lista; verde = disponible, comprado o quitado. Siempre con texto además del color.
- Con texto escrito se busca en todo el catálogo; la categoría solo filtra sin texto. Tras añadir, el texto se limpia y la categoría se mantiene.
- «Añadidos recientemente» incluye lo comprado y lo quitado (nuevo estado `removed`, migración 20261207000001). «Borrar» elimina la fila de verdad.
- Se recuerdan en localStorage, por hogar y con try/catch: catálogo abierto, categoría y texto sin añadir.

## Bottom sheet y panel de espacios (2026-12-07)

- El catálogo abierto es un bottom sheet en móvil (con fondo atenuado) y un panel lateral derecho en escritorio; cerrado, la barra queda fija sobre la navegación.
- «Añadidos recientemente» sin etiquetas ni botón de borrar; tocar una tarjeta la devuelve a la lista.
- En «¿Dónde quieres estar?» cada espacio es una tarjeta entera clicable con un chevron, sin botón «Abrir».

- Catálogo abierto: la ✕ de cerrar va en la cabecera (junto a las categorías) en móvil y escritorio; el campo y «Añadir» ocupan la fila inferior. Los botones `.btn` son de ancho completo por defecto: dentro de una fila con campo llevan `w-auto shrink-0`.
- En móvil el bottom sheet se apoya sobre la barra de navegación (que sigue visible y sin atenuar), igual que la barra cerrada.

## Despliegue web (2026-12-07)

- Workers Static Assets (`wrangler.jsonc`), desplegado por GitHub Actions (`web-deploy`) al fusionar en main; environment `cloudflare-dev`.
- Secret `CLOUDFLARE_API_TOKEN` (plantilla «Edit Cloudflare Workers»); variables públicas `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. Nunca la clave secret/service_role.
- Tras el primer despliegue hay que añadir la URL `https://despensapp.bujan.dev` (dominio propio en `wrangler.jsonc`; `workers.dev` desactivado) a Site URL y Redirect URLs en Supabase Auth, o el login y las invitaciones apuntarán a localhost.
- La CSP de `public/_headers` ya permite el proyecto Supabase actual.

- La lista de compra es optimista: el cambio se ve al instante y el guardado va por detrás, en orden. Si falla, se relee la lista del servidor y se avisa. Crear un producto nuevo del hogar sí espera a Supabase (necesita su id).

## Despensa (fase 5, 2026-12-08)

- Solo del hogar (como la compra); el espacio personal queda para salud. Los docs mencionaban despensa personal: no se implementa.
- Tablas `pantry_locations`, `pantry_items` (un lote por fila) y `pantry_movements`. Ubicaciones iniciales Nevera, Congelador y Despensa, creadas por trigger al crear el hogar.
- Unidades: lista corta fija en un `check` (ud, g, kg, ml, L, pack), en lugar de la tabla `product_units` de los docs.
- Los clientes solo leen. Todo cambio de stock pasa por RPC `pantry_add`, `pantry_use`, `pantry_set_frozen` y `pantry_move`, que bloquean el lote y registran el movimiento con autor; la suma de movimientos cuadra siempre con la cantidad.
- Congelar o descongelar no recalcula ninguna fecha. Un lote consumido o desperdiciado deja la lista y queda en el historial.
- El catálogo (productos y categorías) pasa a `src/shared/catalog.ts` y `catalogRepository.ts`, compartido por compra y despensa.
- Pendiente: avisos de caducidad configurables (3 días fijos por ahora), gestión de ubicaciones, guardar desde la compra, ajustes de cantidad, recetas y menú.

- Al marcar algo como comprado, la compra ofrece «Guardar en la despensa»: abre `/despensa?guardar=<nombre>` con el formulario del lote ya con ese producto. Nunca crea stock por sí sola.

- La barra inferior móvil pasa a Inicio, Compra, Despensa, Hogar y Más; «Calendario» (sin módulo todavía) sale de ella.

## Fase 6 — Recetas y menú semanal (2026-12-10)

- Recetas **privadas** (solo su autor) o **del hogar** (miembros leen; solo el autor edita, archiva o propone publicar). Una receta privada no se puede planificar en el menú de otra persona.
- **Pública**: el cliente solo puede dejar la receta en `publication = 'pending'` (RPC `recipe_set_publication`). No hay aprobación desde el cliente ni acceso de administrador oculto; la moderación y el catálogo multitenant quedan para una fase posterior, con denuncia y nombre público del autor.
- El menú es **solo del hogar** (el espacio personal queda para salud). Un plan por semana (lunes–domingo); la quincena queda para una segunda iteración.
- Un plan solo admite recetas del propio hogar o privadas de quien las añade (RLS `private.recipe_usable`).
- **Lista desde el menú**: RPC `plan_shopping` agrupa por producto y unidad (kg→g, L→ml), escala por raciones y devuelve «posible stock» de la despensa. Nunca descuenta stock; la persona elige qué líneas añadir a la compra y marcar «comprado» sigue sin crear stock.
- Conversiones de unidades en `src/shared/units.ts` (g↔kg, ml↔L, formato legible). ud↔g queda sin convertir hasta definir pesos medios por producto.
- Pendientes: batch cooking, quincena, imagen de receta, aprobación y biblioteca pública.

## Importación de recetas desde documentos (2026-12-13)

- «Importar receta» convierte un `.docx`, `.txt` o texto pegado en un **borrador** que se revisa en el formulario; la receta nace privada y nada se guarda sin confirmar.
- **Sin IA ni servicios de pago**: la lectura es un analizador por reglas en el navegador (`documentParser.ts`) sobre documentos con apartados INGREDIENTES / PASOS / COCCIÓN / OTROS DATOS; el `.docx` se descomprime en el cliente (`docx.ts`) sin dependencias. El documento no sale del equipo.
- Se descartó una Edge Function con la API de Anthropic por su coste por uso; se retiró antes de desplegarse (y la tabla `recipe_imports`).
- Para formatos distintos, la pantalla ofrece unas instrucciones para pasarlas a Claude y pegar el JSON resultante, que se valida con zod.
- Unidades `cda` (15 ml) y `cdta` (5 ml); «dientes», «puñado»… van como nota del ingrediente; sin cantidad = «al gusto». El tiempo de COCCIÓN se propone como tiempo de cocción y se avisa para revisarlo.
- No corrige erratas; las fotos del documento se ignoran. PDF y OCR quedan fuera.

## Batch cooking básico (2026-12-14)

- Una sesión de preparación por plan semanal (`batch_cooking_sessions`, única por plan) con checklist de tareas. Se crea por RPC `batch_cooking_create` (solo escritores): una tarea «Cocinar …» por receta distinta del menú y «Porcionar y congelar …» si la receta es apta. Es idempotente.
- Las tareas se pueden marcar, añadir y quitar; los lectores solo ven. Nada de esto consume stock ni modifica el menú.
- Pantalla `/menu/preparacion` (enlace «Preparación» en el menú). Queda fuera: varias sesiones por semana, fechas por tarea, tiempos y asignación a miembros.

## Tareas del hogar (2026-12-15)

- Tareas con ocurrencias: `household_tasks` (plantilla), `task_assignments` y `task_occurrences` (una pendiente por tarea). Solo lectura directa; todo se escribe por RPC (`task_create`, `task_close`, `task_reschedule`, `task_archive`) que comprueban `private.can_write`.
- Repetición simple: ninguna, diaria, semanal o mensual, cada N (1–52); sin RRULE. Al completar u omitir, el servidor crea la siguiente ocurrencia (fecha + paso, avanzando hasta hoy si estaba atrasada).
- Cualquier miembro con escritura puede completar cualquier tarea; los asignados son informativos. Vencida = texto «⚠ Vencida», no solo color.
- Fuera por ahora: avisos/notificaciones (Fase 8), actividades con temporizador y mascotas (siguientes PR).

## Actividades temporizadas (2026-12-16)

- `household_activities` con `expected_end_at` calculado en el servidor al iniciar (`activity_start`); el navegador solo pinta la cuenta atrás.
- El cierre es del servidor: `activity_sync` marca como finalizadas las vencidas y se llama al cargar y cuando el contador llega a cero. «Ya está» (`finish`) y «Cancelar» pasan por `activity_close`. Todo comprueba `can_write`/`is_member`; sin INSERT/UPDATE directos.
- `activity_watchers` guarda quién quiere el aviso. **No se envía nada** hasta la Fase 8 (notificaciones idempotentes con recomprobación de permisos).
- Duración 1–1440 min; atajos Lavadora/Secadora/Lavavajillas. Sin pausas ni recordatorios intermedios.

## Mascotas (2026-12-17)

- `pets`, `pet_appointments`, `pet_reminders` del hogar; lectura por miembros, escritura solo por RPC con `can_write`. Sin INSERT/UPDATE directos; las citas y recordatorios de una mascota archivada no se pueden añadir.
- Ficha mínima: nombre, especie (perro/gato/otro), raza, nacimiento y notas. Archivar es lógico (`is_active`), con confirmación.
- Citas: programadas → hechas/canceladas (una vez). Recordatorios: marcables y desmarcables. Los avisos reales quedan para la Fase 8.
- Sin datos de salud humana. Foto de mascota aplazada (Storage). Fin de la Fase 7.

## PWA (2026-12-16)

- Instalable: `manifest.webmanifest`, iconos (incluido maskable) y metas de tema. Sin dependencia nueva: service worker propio y mínimo (`public/sw.js`) en lugar de `vite-plugin-pwa`.
- Caché solo de lo estático del propio origen (`/assets/*`, `/icons/*`) y de la pantalla base para abrir sin conexión. No se interceptan las peticiones a Supabase ni se cachean datos del hogar ni de salud.
- Actualización controlada: el service worker nuevo queda en espera y la app muestra «Hay una versión nueva» con «Actualizar ahora»; no se cambia sola. Aviso visible de «Sin conexión».
- `sw.js` y el manifiesto con `Cache-Control: no-cache`.
- Pendiente de validar a mano: iOS Safari instalada y Android Chrome por separado (docs/08 §1).

## Centro de avisos (2026-12-18)

- `notifications` (propios, por hogar) y `notification_preferences` (categorías, silencio, zona horaria). Lectura solo del propio usuario y mientras siga siendo miembro; sin INSERT/UPDATE directos.
- Los avisos los crea solo el servidor con `private.notify` (sin ejecución para clientes): comprueba miembro activo y preferencia de categoría y es idempotente por `(user_id, dedupe_key)`. Textos genéricos.
- Primer origen: `activity_sync` avisa a quienes pidieron el aviso cuando la actividad termina por tiempo. Tareas, citas y caducidades se conectarán con el programador en 8b.
- Las horas de silencio solo se guardan; se aplicarán al enviar push (8b). Pantallas `/avisos` y `/avisos/preferencias`.

## Suscripciones push (2026-12-19)

- `push_subscriptions` por dispositivo. El cliente solo puede leer `id` y fecha (grant por columnas): endpoint y claves los lee únicamente el servidor de envío. Alta/renovación y baja por RPC (`push_subscribe`, `push_unsubscribe`); solo endpoints `https`. Si un dispositivo cambia de cuenta, la suscripción pasa a la nueva.
- El permiso del navegador se pide solo al pulsar «Activar avisos» en `/avisos/preferencias`; estados explicados: sin soporte, iPhone sin instalar, sin configurar, sin preguntar, bloqueado, activado.
- La clave pública VAPID entra como `VITE_VAPID_PUBLIC_KEY` (pública). La privada solo como secreto en Supabase, nunca en el frontend. Sin clave, la pantalla indica que no está configurado.
- El service worker muestra el push con título/cuerpo genéricos y abre `/avisos`; no recibe ni muestra datos privados.

## Envío push (2026-12-20)

- Cola en `notifications` (`push_state`, `push_attempts`, `push_next_at`). Dos funciones solo para `service_role`: `push_claim` (reclama un lote) y `push_report` (resultado). Un usuario no puede ejecutarlas.
- `push_claim` recomprueba en el momento de enviar: miembro activo del hogar, preferencia de la categoría y horas de silencio en la zona del usuario (si está en silencio, aplaza hasta que termine). Sin dispositivos, se omite. Reserva de 5 min por intento; tras 3 intentos fallidos pasa a `failed`. Los avisos anteriores a esta migración se marcan como omitidos.
- Entrega idempotente: un aviso `sent` no vuelve a enviarse; los endpoints 404/410 se eliminan.
- Edge Function `send-push` (Deno, `web-push`): usa los secretos `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (y opcional `DISPATCH_SECRET`). Solo envía el título/cuerpo genéricos del aviso; no registra contenido ni endpoints.
- Programador: `pg_cron` + `pg_net` cada minuto (`supabase/ops/push-cron.sql`, operación manual por entorno). La función es idempotente: llamarla de más solo vacía la cola.
- Pendiente (pieza 3): generar los avisos de tareas, citas y caducidades y cerrar actividades vencidas desde el servidor.

## Avisos programados (2026-12-21)

- `private.generate_notifications()` (solo servidor, cada 5 min por `pg_cron`): cierra actividades vencidas y avisa a los interesados; tareas pendientes de hoy o vencidas (a los asignados, o a todo el hogar si no hay asignación); citas de mascota en las próximas 24 h y recordatorios del día (a todo el hogar); y un resumen diario de caducidades (≤ 3 días o ya caducados, solo disponibles con fecha).
- «Hoy» se calcula en la zona horaria de cada destinatario (por defecto Europe/Madrid). Idempotente por `dedupe_key` (`task:`, `appt:`, `prem:`, `pantry:<hogar>:<fecha>`, `activity:`): un aviso por ocurrencia, cita o día.
- Los textos siguen siendo genéricos (título fijo y nombre de la tarea/mascota o un recuento). Respeta preferencias por categoría y, en el envío, las horas de silencio.
- `activity_sync` (cliente) y el programador comparten `private.close_due_activities`.

## Revisión de seguridad y rendimiento (2026-12-17)

- Resultado en `docs/13-SECURITY-REVIEW.md`. Migración `20261222000001_rls_performance.sql` sin cambios de comportamiento (mismas reglas de acceso); test `rls_performance.test.sql` como barrera.
- Pendiente manual: protección de contraseñas filtradas y SMTP propio (panel de Supabase).

## Menú quincenal (2026-12-17)

- Una quincena es un plan de 14 días que empieza siempre en lunes; la vista alterna Semana/Quincena. Ampliar un plan de 7 días lo lleva a 14 sin perder nada (`plan_extend`; error `plan_overlap` si choca con otro plan).
- `plan_copy_week` copia la semana 1 a la 2 (recetas, raciones y notas). Si la receta ya no es utilizable por el hogar, se copia la comida sin receta. La interfaz pide confirmación si la semana 2 ya tiene comidas; copiar nunca borra.
- `plan_shopping` acepta rango opcional (`p_from`, `p_to`): la lista de la compra usa la ventana visible. Planificar no consume despensa.

## Biblioteca pública de recetas (2026-12-29)

- Sustituye al flujo de «proponer y revisar» (`recipe_set_publication`, eliminado): se **publica al instante** y se modera a posteriori.
- `recipe_publish` publica una **copia** (título, ingredientes, pasos, etiquetas; sin notas ni productos propios del hogar) con un nombre público de hasta 30 caracteres. La original no cambia. Una copia pública por receta; máximo 5 publicaciones al día por usuario. La copia pública no se edita: se retira (`recipe_unpublish`, la borra) y se vuelve a publicar.
- `recipe_save_copy` guarda una copia en un hogar donde la persona puede escribir (los lectores no). Las copias son independientes de la original. `copy_count` solo lo cambia el servidor.
- `recipe_report`: un reporte por persona y receta, 10 al día, no se puede reportar la propia. Con **3 reportes abiertos de personas distintas** la receta pasa a `hidden`: la autora la sigue viendo, los demás no. Los reportes no se leen desde el cliente.
- Moderación: rol `platform_moderators` (sin política ni grants; se asigna a mano en la base de datos, ver `supabase/ops/moderators.sql`). `moderation_queue` solo devuelve recetas públicas con reportes abiertos (título, autora, motivos, ingredientes y pasos): no da acceso a recetas privadas ni a datos de hogares. `moderation_resolve`: restaurar (vuelve a `approved`) o retirar (queda privada para su autora, `rejected`); archiva los reportes y deja registro en `moderation_log`.
- Pendiente: aviso a la autora cuando se oculta o retira su receta (las notificaciones actuales son por hogar). Hoy lo ve en la propia receta («En revisión»).
