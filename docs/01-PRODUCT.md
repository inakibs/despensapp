# 01 — Product Definition

## 1. Visión

Home & Life Manager es una aplicación web progresiva, modular y multiusuario para organizar la vida doméstica y determinados aspectos personales. Reúne compras, despensa, recetas, planificación de comidas, tareas del hogar y mascotas. La arquitectura contempla futuras áreas de gastos compartidos y salud personal.

La aplicación debe reducir fricción cotidiana: registrar algo rápidamente, compartirlo con las personas adecuadas y convertir información en acciones útiles.

## 2. Público y principios

- Personas que viven solas y quieren organizar su espacio personal.
- Hogares con varios miembros.
- Personas que pertenecen a más de un hogar.
- Personas que comparten eventos o recursos en el futuro.

Principios:
1. Personal-first: se puede empezar sin hogar.
2. Multi-tenant: los hogares son espacios de colaboración independientes.
3. Privacy by default: los datos privados no se comparten por pertenencia.
4. Modularidad: cada dominio tiene límites claros.
5. Integración: módulos relacionados colaboran mediante contratos y eventos.
6. Mobile-first: las acciones frecuentes deben ser sencillas en móvil.
7. Progressive enhancement: funciones avanzadas se incorporan sin bloquear el uso básico.

## 3. Modelo de espacios

### Espacio personal
Existe para cada usuario y permite guardar información privada y elementos personales. No requiere crear un hogar.

### Hogar
Espacio compartido que contiene miembros, listas, inventario, tareas, mascotas y contenido doméstico. Un usuario puede pertenecer a varios hogares.

### Biblioteca pública de recetas
Contenido publicado voluntariamente por autores y visible para usuarios autenticados (la política exacta de lectura pública/anónima se decidirá antes de publicar). No confundir con el catálogo de productos global.

### Gastos
El diseño futuro contempla grupos domésticos. Los gastos del hogar no estarán disponibles en el lanzamiento.

### Salud
Espacio estrictamente personal. No se comparte con hogares ni administradores técnicos por defecto.

## 4. Onboarding

Después de verificar su email, el usuario elige:
- Crear un hogar.
- Unirse a un hogar mediante invitación.
- Continuar únicamente con su espacio personal.

Puede completar el onboarding más adelante. No se debe forzar la creación de un hogar.

## 5. Alcance de lanzamiento

### Activos
- Registro, login, confirmación de email y recuperación.
- Perfil y preferencias.
- Espacio personal básico.
- Creación/gestión de hogares, invitaciones y miembros.
- Selector de hogar/contexto.
- Compras y catálogo de productos.
- Despensa e inventario por lotes.
- Recetas privadas, de hogar y públicas.
- Planificador semanal/quincenal.
- Generación de lista de compra desde menú/recetas.
- Tareas y actividades temporizadas básicas.
- Mascotas, citas y recordatorios básicos.
- Dashboard, actividad y notificaciones push/in-app donde sea viable.
- PWA instalable.

### Preparados pero desactivados
- Gastos domésticos.
- Salud y medicación.
- Integraciones externas de recetas.
- Escaneo de códigos de barras.
- IA y recomendaciones generativas.
- Sincronización offline avanzada.

## 6. Fuera de alcance inicial

- Procesamiento de pagos o movimiento de dinero.
- Diagnóstico o consejo médico.
- Prescripción o ajuste de dosis.
- Integración obligatoria con Bring! u otros proveedores.
- Extracción garantizada de recetas de cualquier web o vídeo.
- Inventario exhaustivo obligatorio.
- Marketplace de productos.
- Suscripciones y facturación SaaS.

## 7. Catálogo de productos

Debe existir un catálogo global mantenido por la aplicación y productos personalizados por hogar.

Categorías jerárquicas iniciales:
- Alimentación
  - Frutas y verduras
  - Carne
  - Pescado y marisco
  - Huevos y lácteos
  - Panadería
  - Pasta, arroz y cereales
  - Legumbres
  - Conservas
  - Congelados
  - Snacks y dulces
  - Salsas, especias y condimentos
- Bebidas
  - Agua
  - Café e infusiones
  - Zumos
  - Refrescos
  - Otras bebidas
- Hogar
  - Limpieza
  - Lavandería
  - Papel y desechables
  - Organización y mantenimiento
- Higiene y cuidado personal
- Mascotas
  - Alimentación
  - Higiene
  - Accesorios
- Otros

Las categorías deben ser administrables, traducibles en el futuro y admitir jerarquía. No codificar la lista de categorías en componentes frontend.

## 8. Visibilidad de recetas

Una receta puede ser:
- `PRIVATE`: solo su propietario.
- `HOUSEHOLD`: miembros autorizados del hogar asociado.
- `PUBLIC`: visible en la biblioteca global conforme a la política de publicación.

Una receta pública no debe revelar datos personales del autor más allá del nombre público elegido. Debe existir flujo de publicación, despublicación, denuncia/moderación futura y atribución de autoría. Copiar contenido externo debe respetar derechos de autor; no asumir que un vídeo o una web pueden republicarse íntegramente.

## 9. Éxito del producto

- Un usuario puede registrarse y usar el espacio personal sin hogar.
- Un usuario puede crear o aceptar invitaciones a hogares.
- Los datos de un hogar no son accesibles desde otro.
- Las listas y el inventario son utilizables desde móvil.
- La planificación genera listas sin duplicar ingredientes innecesariamente.
- Las alertas de caducidad son accionables.
- Las notificaciones no revelan datos privados a destinatarios incorrectos.
- Los módulos futuros pueden activarse mediante implementación y configuración, no mediante reescritura del núcleo.
