# 07 — Design System and UX

## 1. Visual direction

Minimal, calm, legible and functional. The interface should feel like a well-designed personal organizer, not an ERP.

- Neutral white/off-white surfaces.
- Muted sage or similarly restrained accent.
- Neutral gray text and borders.
- Clear typography (Inter or equivalent).
- Lucide line icons.
- Subtle separators; avoid excessive cards/shadows.
- Color communicates status, not decoration.
- Responsive layouts and accessible contrast.
- Light/dark themes.

## 2. Navigation

Desktop:
- Sidebar with Inicio.
- Organización: Compras, Despensa, Recetas, Planificación.
- Hogar: Tareas, Actividades, Mascotas.
- Future/feature-gated: Gastos, Salud.
- Settings: Profile, spaces/homes, members, notifications, preferences.

Mobile bottom navigation:
- Inicio
- Compra
- Hogar
- Calendario
- Más

The active context selector is visible in the header. Personal context must be available even when user has no household.

## 3. Dashboard

Personal context:
- Quick actions.
- Personal shopping/pantry where used.
- Upcoming personal reminders that are not sensitive by default.

Household context:
- Shopping list summary.
- Expiring pantry lots.
- Meal plan.
- Tasks.
- Active timed activities.
- Pet appointments.
- Recent household activity.

Never show health data on shared household dashboard.

## 4. Interaction rules

- Optimize common actions for one-handed mobile use.
- Use clear empty states with next action.
- Confirm destructive actions.
- Use undo for reversible list actions where possible.
- Show loading, empty, error and offline states.
- Do not rely on color alone.
- Accessible labels and keyboard navigation.
- Respect reduced motion.
- Use optimistic updates only when rollback is safe and RLS failures are handled.

## 5. Product iconography

Product categories can use simple generic icons/illustrations. Avoid requiring a photo for every product. Catalog image assets must have rights to use.

## 6. Design tokens

Create centralized tokens for:
- colors
- spacing
- radius
- typography
- shadows
- breakpoints
- z-index
- focus rings

Do not hardcode one-off colors throughout components.

## 7. Components

Build reusable primitives:
- AppShell
- Sidebar
- MobileNavigation
- ContextSwitcher
- PageHeader
- EmptyState
- LoadingState
- ErrorState
- ConfirmDialog
- SearchInput
- ProductCategoryIcon
- ProductRow
- QuantityInput
- DateBadge
- NotificationCenter
- MemberAvatarStack

Avoid building a large component library before actual use cases exist.
