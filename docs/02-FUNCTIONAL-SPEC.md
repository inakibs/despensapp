# 02 — Functional Specification

## 1. Identidad y onboarding

### Requisitos
- Registro con email y contraseña.
- Confirmación de email.
- Inicio/cierre de sesión.
- Recuperación y cambio de contraseña.
- Perfil con nombre visible, avatar opcional, idioma y zona horaria.
- Onboarding con tres caminos: crear hogar, unirse mediante invitación o continuar en personal.
- Un usuario puede completar las otras opciones posteriormente.
- Un usuario puede pertenecer a varios hogares.
- Abandonar un hogar no elimina la cuenta ni los datos personales.
- No permitir que el último propietario deje un hogar sin transferir propiedad o cerrar el hogar mediante flujo explícito.

## 2. Hogares y miembros

- Crear, renombrar y archivar hogar.
- Invitar por email.
- Invitación con token aleatorio de alta entropía, almacenado como hash, expiración y revocación.
- Aceptar invitación tras autenticación/verificación apropiada.
- Roles iniciales: `owner`, `admin`, `member`, `viewer`.
- Cambios de rol y expulsiones auditados.
- Selector de hogar activo.
- La selección de contexto en frontend nunca sustituye RLS.

## 3. Compras

- Catálogo global por categorías jerárquicas.
- Productos personalizados por hogar.
- Listas personales y de hogar.
- Elementos con producto opcional, nombre histórico, cantidad, unidad, nota, categoría y estado.
- Estados: pendiente, comprado, descartado.
- Asignación opcional de persona responsable.
- Historial de listas y duplicación.
- Añadir productos manualmente o desde receta/plan.
- Al marcar comprado, ofrecer registrar entrada en despensa; no crearla silenciosamente.
- Cambios compartidos en tiempo real cuando haya conexión.
- Conservar snapshot del nombre/unidad en el elemento para que cambios del catálogo no alteren el historial.

## 4. Catálogo

- Producto global administrado por la aplicación.
- Producto personalizado por hogar.
- No duplicar producto global para personalizar marca/preferencias: usar relación `household_products`.
- Permitir producto custom sin producto global relacionado.
- Campos: nombre, descripción breve, categoría, unidad habitual, imagen/icono, código de barras opcional, activo.
- Categorías con padre opcional, slug, orden y estado.
- Semillas iniciales versionadas.
- Evitar imágenes de marca sin derechos; iconos genéricos son válidos para MVP.

## 5. Despensa

- Ubicaciones configurables por hogar y espacio personal.
- Registros de inventario por lote.
- Producto, cantidad, unidad, ubicación, fecha de entrada opcional, tipo de fecha y fecha.
- Tipos de fecha: caducidad, consumo preferente, fecha desconocida.
- Estado: disponible, congelado, consumido, desperdiciado, archivado.
- Movimientos: entrada, consumo, ajuste, desperdicio, traslado.
- Registrar autor, fecha y motivo.
- Un producto puede tener múltiples lotes y ubicaciones.
- Alertas configurables por anticipación.
- Acciones: ver recetas, añadir al menú, registrar consumo, congelar, añadir a compra.
- La aplicación no debe inferir seguridad alimentaria ni recalcular fechas seguras al congelar.

## 6. Recetas

- Crear, editar, duplicar, archivar.
- Ingredientes estructurados con producto opcional, texto, cantidad y unidad.
- Pasos ordenados.
- Raciones, tiempos, dificultad, etiquetas, imagen, conservación y aptitud declarada para congelación.
- Visibilidad `PRIVATE`, `HOUSEHOLD`, `PUBLIC`.
- Las recetas de hogar requieren `household_id`.
- Las recetas privadas pertenecen al usuario.
- Las públicas pasan a biblioteca global y conservan autoría.
- Favoritos personales.
- Búsqueda por nombre, ingredientes y etiquetas.
- Escalado de cantidades por raciones.
- No republicar automáticamente texto/fotos/vídeos externos. La importación futura debe respetar copyright, términos y atribución.

## 7. Planificación de comidas

- Plan semanal y quincenal.
- Comidas: desayuno, comida, merienda, cena; configurables en el futuro.
- Entrada puede apuntar a receta o ser comida libre.
- Fecha, franja/comida, raciones, notas y estado.
- Duplicar plan o periodo.
- Añadir receta desde biblioteca pública, privada o doméstica según permisos.
- Generar lista de compra agrupando ingredientes compatibles.
- No restar inventario al planificar. Solo registrar consumo cuando el usuario confirme.
- Detectar posibles existencias, sin asumir que inventario parcial está completo.
- Batch cooking básico: seleccionar recetas, consolidar ingredientes y crear sesión/tareas de preparación.

## 8. Hogar y tareas

- Crear tareas únicas o recurrentes.
- Campos: título, descripción, categoría, prioridad, fecha, recurrencia, creador, hogar.
- Asignaciones a miembros.
- Separar definición de tarea y ocurrencias.
- Completar, omitir, reprogramar y cancelar ocurrencia.
- Historial.
- Actividades temporizadas separadas de tareas: lavadora, secadora, lavavajillas.
- Actividad con hora de inicio, duración estimada, finalización prevista, estado e interesados.
- Estados: activa, finalizada, cancelada.
- El servidor determina vencimiento; no depender de timer en navegador.

## 9. Mascotas

- Ficha: nombre, especie, raza opcional, fecha nacimiento aproximada, foto y notas.
- Datos opcionales y minimizados.
- Citas, vacunas, desparasitaciones y recordatorios.
- Productos/alimentación y gastos podrán evolucionar; en MVP registrar recordatorios y citas.
- Asociadas a hogar; permisos según rol.
- No sustituir asesoramiento veterinario.

## 10. Gastos — desactivado en lanzamiento

- Diseñar dominio futuro para gastos domésticos.
- No implementar acceso para usuarios ordinarios hasta activación explícita.
- Modelo previsto: gasto, pagador, participantes, reparto igual/personalizado, balance y liquidación.
- Montos en unidades monetarias menores enteras (por ejemplo céntimos), nunca float.
- Moneda explícita por grupo.
- No ejecutar pagos.
- La habilitación requiere revisión de RLS, UX y pruebas.

## 11. Salud y medicación — desactivado en lanzamiento

- Dominio futuro privado por usuario.
- Medicamento, pauta, horarios, inicio, fin opcional, tomas y recordatorios.
- Recordatorio no significa toma confirmada.
- No recomendaciones clínicas ni ajuste de dosis.
- No exponer a miembros de hogar ni administradores técnicos.
- No habilitar en producción sin evaluación legal/RGPD, seguridad y revisión especializada.

## 12. Dashboard

- Adaptado al espacio personal o al hogar activo.
- Acciones rápidas.
- Alertas de caducidad.
- Compras pendientes.
- Próximas comidas.
- Tareas próximas.
- Actividades activas.
- Próximas citas de mascotas.
- No mostrar datos de módulos desactivados.
- No mostrar información de salud.

## 13. Búsqueda y actividad

- Búsqueda limitada por permisos.
- Actividad de hogar legible: lista actualizada, tarea completada, actividad iniciada.
- No incluir información sanitaria ni contenido privado en activity feed.
- Preferencias de notificación por usuario y categoría.
