# Home & Life Manager — documentación del proyecto

**Versión:** 1.0  
**Estado:** especificación funcional y técnica inicial para implementación  
**Idioma del producto:** español inicialmente; arquitectura preparada para internacionalización.

## Cómo utilizar esta documentación

1. Copiar esta carpeta al repositorio GitHub del proyecto, en la raíz o dentro de `docs/`.
2. Copiar `CLAUDE.md` a la raíz del repositorio.
3. Entregar a Claude Code primero `CLAUDE.md` y este README.
4. Pedirle que lea y resuma las decisiones, detecte contradicciones y proponga un plan de ejecución antes de modificar archivos.
5. Implementar por fases, con revisión humana de migraciones, RLS y despliegues.

## Documentos

| Archivo | Contenido |
|---|---|
| `01-PRODUCT.md` | Visión, usuarios, alcance y decisiones de producto |
| `02-FUNCTIONAL-SPEC.md` | Requisitos funcionales por módulo |
| `03-ARCHITECTURE.md` | Arquitectura técnica, capas y estructura |
| `04-DATABASE.md` | Modelo de datos inicial y convenciones |
| `05-SECURITY-PRIVACY.md` | Auth, RLS, privacidad y seguridad |
| `06-MULTITENANCY.md` | Usuarios, espacios, hogares y permisos |
| `07-DESIGN-SYSTEM.md` | UX, navegación y lenguaje visual |
| `08-PWA-NOTIFICATIONS.md` | PWA, push, trabajos programados y offline |
| `09-INTEGRATIONS-EVENTS.md` | Eventos de dominio e integraciones |
| `10-TESTING-ACCEPTANCE.md` | Estrategia de pruebas y criterios de aceptación |
| `11-ROADMAP.md` | Orden de implementación |
| `CLAUDE.md` | Instrucciones permanentes para Claude Code |

## Principios no negociables

- La identidad de una persona es global; su pertenencia a hogares es una relación independiente.
- Un usuario puede utilizar el espacio personal sin pertenecer a un hogar.
- Toda autorización se verifica en servidor/base de datos; ocultar una opción en la interfaz no es seguridad.
- RLS debe proteger todos los datos privados y compartidos.
- Los módulos de gastos y salud están preparados en arquitectura, pero desactivados para usuarios ordinarios en el lanzamiento.
- El administrador técnico no obtiene acceso implícito a datos privados ni sanitarios.
- Las migraciones de base de datos se versionan en Git.
- No se almacenan secretos en el repositorio ni en el bundle del frontend.
- No se realizan acciones destructivas en producción sin aprobación explícita.
- Las funciones deben contar con pruebas y criterios de aceptación.

## Nota sobre el alcance

La especificación define el producto objetivo y un MVP con seis módulos operativos: compras, despensa, recetas, planificación de comidas, hogar/tareas y mascotas. Gastos y salud se modelan como módulos futuros/desactivados. La existencia de tablas o tipos para un módulo no implica que deba habilitarse en producción.

## Desarrollo

Requisitos: Node 22. No hace falta Docker: se trabaja contra el proyecto Supabase de desarrollo.

```bash
npm ci
# Crear .env.local a partir de .env.example con la URL y la clave publicable del proyecto
npx supabase login
npx supabase link --project-ref cuetnbkuuiivwyvxglye
npx supabase db push --remote --dry-run   # revisar antes de aplicar
npx supabase db push --remote
npm run dev
```

Nunca uses `db reset` contra un proyecto en la nube: borra los datos. Crea migraciones solo como parte de un cambio revisado en el repositorio.

Comprobaciones: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. Las pruebas de base de datos y de navegador usan un Supabase local con Docker y se ejecutan en GitHub Actions.

Las decisiones aprobadas están en `docs/12-DECISIONS.md`.
