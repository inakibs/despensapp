# Validación manual antes de abrir a más gente

Lo que las pruebas automáticas no pueden comprobar: dispositivos reales, permisos del sistema y lectores de pantalla. Marca cada punto con fecha y dispositivo. Usa cuentas de prueba, nunca datos reales de terceros.

## 1. PWA (instalar y abrir)

- [ ] **iPhone (Safari)**: Compartir → «Añadir a pantalla de inicio». Abre desde el icono: sin barra del navegador, icono y nombre correctos.
- [ ] **Android (Chrome)**: aparece el banner de instalación o «Instalar aplicación» en el menú. Se abre a pantalla completa.
- [ ] **Escritorio (Chrome/Edge)**: icono de instalar en la barra de direcciones.
- [ ] Modo avión con la app ya abierta una vez: recarga y se ve el esqueleto con el aviso sin conexión, sin pantalla en blanco.
- [ ] Tras publicar una versión nueva: aparece el aviso de actualización y, al aceptarlo, carga la nueva sin borrar la sesión.

## 2. Avisos push

- [ ] El permiso solo se pide al pulsar «Activar avisos» (nunca al entrar).
- [ ] iPhone: funciona **solo con la app instalada** (iOS 16.4+). Comprueba que sin instalar se explica por qué no se puede activar.
- [ ] Llega un aviso de prueba con la app cerrada y al tocarlo abre `/avisos`.
- [ ] Rechazar el permiso: la pantalla lo explica y no insiste.
- [ ] Horas de silencio: un aviso creado dentro del tramo no suena hasta que termina.
- [ ] Preferencias por categoría: desactivar «Tareas» y comprobar que no llegan.
- [ ] Salir del hogar o ser eliminado: dejan de llegar avisos de ese hogar.
- [ ] El texto del aviso no contiene datos sensibles (solo título genérico y nombre de la tarea o mascota).

## 3. Accesibilidad

- [ ] **Teclado** (Tab / Shift+Tab / Enter / Espacio / Esc): todas las pantallas del hogar se pueden usar sin ratón; el foco se ve; los paneles se cierran con Esc y devuelven el foco.
- [ ] **VoiceOver (iPhone)** y **TalkBack (Android)**: despensa, menú (chips de día anuncian el día completo y si hay comidas), tareas, biblioteca.
- [ ] Zoom del texto al 200 %: nada se corta ni se solapa.
- [ ] Modo oscuro y claro: contraste legible, también en avisos y estados vacíos.
- [ ] «Reducir movimiento» activado: no hay animaciones bruscas.

## 4. Biblioteca pública (dos cuentas de prueba, A y B)

- [ ] A publica una receta; B la ve en la biblioteca con el nombre público de A y nunca con su correo.
- [ ] B guarda una copia: aparece en «Mis recetas» de su hogar y se puede planificar; editar la copia no cambia la original.
- [ ] Tres cuentas distintas reportan la receta: deja de verse para las demás y A la ve «En revisión».
- [ ] La moderadora (rol dado a mano) ve la cola, restaura una receta y retira otra; la autora lo ve reflejado.
- [ ] Una cuenta sin rol no puede abrir `/recetas/moderacion` con datos.

## 5. Datos y operación

- [ ] **Copia de seguridad y restauración**: descargar una copia de Supabase y restaurarla en un proyecto vacío; comprobar que migraciones y datos cargan. (Todavía no probado.)
- [ ] Protección de contraseñas filtradas activada (Supabase Auth → Attack Protection; puede requerir plan Pro).
- [ ] SMTP propio configurado y probado (correo de confirmación y recuperación llegan a bandeja, no a spam).
- [ ] Caducidad del token de `db-deploy` anotada para renovarlo a tiempo.
- [ ] Entorno de producción separado del de desarrollo (decisión pendiente, ver `docs/12-DECISIONS.md`).

## 6. Legal y privacidad (antes de abrir a desconocidos)

- [ ] Términos de uso para contenido de usuarios (biblioteca pública) y vía de retirada por derechos de autor.
- [ ] Política de privacidad: qué datos se guardan, dónde (región UE) y cómo borrar la cuenta.
- [ ] Revisión por una persona cualificada antes de activar Salud o Gastos (siguen desactivados).
