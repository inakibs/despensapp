# Revisión de seguridad — 2026-12-17

Resultado de los asesores de Supabase (seguridad y rendimiento) y de la revisión de permisos.

## Funciones SECURITY DEFINER (aviso 0029, 32 funciones)
Intencionado: son las RPC públicas del producto. Todas fijan `search_path`, están revocadas a `public`/`anon`, concedidas solo a `authenticated` y comprueban dentro `private.is_member`/`can_write`/`has_role` (o `auth.uid()`). Un test pgTAP (`rls_performance.test.sql`) impide añadir una sin `search_path`.

No expuestas a clientes: `private.*` (helpers, `notify`, `generate_notifications`, `close_due_activities`) y `push_claim`/`push_report` (solo `service_role`).

## Contraseñas filtradas (HaveIBeenPwned)
Desactivado. Es un ajuste del panel de Supabase (Authentication → Attack Protection); puede requerir plan Pro. **Acción manual.**

## send-push sin JWT
La Edge Function se llama desde `pg_cron` sin JWT. Solo vacía una cola idempotente. Endurecimiento opcional: secreto `DISPATCH_SECRET` (la función ya lo exige si existe) y cabecera en el cron guardada en Vault.

## Rendimiento (migración 20261222000001)
- 10 políticas con `auth.uid()` reescritas como `(select auth.uid())`.
- Una sola política permisiva por acción en `recipe_*` y `profiles`.
- 8 índices de claves foráneas compuestas.
- Los 47 índices «sin uso» se conservan: la base está casi vacía y las estadísticas no son representativas.

## Auditoría de accesibilidad automática (2026-12-28)

- `tests/e2e/a11y.spec.ts`: axe-core (WCAG 2.1 A/AA) sobre `/entrar` y `/registro`, en claro y oscuro. Sin violaciones.
- `households.spec.ts` audita además el menú semanal y Tareas con sesión iniciada (solo corre en CI, donde hay Supabase local).
- Pendiente manual: lector de pantalla (VoiceOver/TalkBack) y navegación solo con teclado en las pantallas de hogar.

## Biblioteca pública (2026-12-29)

- Nuevas tablas `recipe_reports`, `moderation_log` y `platform_moderators`: RLS activado, sin políticas ni grants para `anon`/`authenticated`; solo se tocan desde RPC `SECURITY DEFINER` con `search_path` vacío.
- Las RPC de escritura (`recipe_publish`, `recipe_unpublish`, `recipe_save_copy`, `recipe_report`) validan quién llama dentro de la función; `moderation_*` exigen `private.is_moderator()`. `anon` no tiene `EXECUTE`.
- Anti-abuso: 5 publicaciones/día y 10 reportes/día por usuario; un reporte por persona y receta; ocultación automática con 3 reportes distintos.
- Lo público es solo la copia: sin notas privadas, sin productos propios del hogar, con nombre público (nunca correo ni hogar). `public_author` es texto libre elegido por la autora: la moderación puede retirar nombres ofensivos.
- Pendiente de revisión legal (docs/11): términos de uso para contenido de usuarios y procedimiento de retirada por derechos de autor.
