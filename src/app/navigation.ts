/** Registro de secciones. Sin `route`, el módulo todavía no está disponible. */
export interface NavItem {
  label: string
  icon: string
  route?:
    | 'home'
    | 'shopping'
    | 'pantry'
    | 'tasks'
    | 'notifications'
    | 'pets'
    | 'activities'
    | 'recipes'
    | 'planning'
    | 'more'
    | 'profile'
    | 'spaces'
    | 'household-members'
    | 'household-settings'
}

const icons = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  cart: 'M3 5h2l2 11h11l2-8H6M9 20h.01M17 20h.01',
  people:
    'M8 11a3 3 0 100-6 3 3 0 000 6zM2 20c0-4 3-6 6-6s6 2 6 6M16 5a3 3 0 010 6M18 14c2.5.5 4 2.5 4 6',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  box: 'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9',
  book: 'M5 4h14v16H7a2 2 0 01-2-2zM5 18a2 2 0 012-2h12',
  check: 'M5 12l4 4L19 6',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  bell: 'M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9zM13.7 21a2 2 0 01-3.4 0',
  paw: 'M12 13c-3 0-5 3-5 5s2 2 5 1c3 1 5 1 5-1s-2-5-5-5zM6 10h.01M9 6h.01M15 6h.01M18 10h.01',
  person: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-5 4-7 8-7s8 2 8 7',
  sliders: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
}

const home: NavItem = { label: 'Inicio', icon: icons.home, route: 'home' }

/** Barra inferior (móvil). «Hogar» solo con un hogar activo. */
export function tabItems(inHousehold: boolean): NavItem[] {
  return [
    home,
    ...(inHousehold
      ? [
          { label: 'Compra', icon: icons.cart, route: 'shopping' } as const,
          { label: 'Despensa', icon: icons.box, route: 'pantry' } as const,
        ]
      : []),
    ...(inHousehold
      ? [{ label: 'Hogar', icon: icons.people, route: 'household-members' } as const]
      : []),
    { label: 'Más', icon: icons.more, route: 'more' },
  ]
}

/** Barra lateral (escritorio). Gastos y Salud no se muestran. */
export function sideGroups(inHousehold: boolean): { title?: string; items: NavItem[] }[] {
  return [
    { items: [home] },
    ...(inHousehold
      ? [
          {
            title: 'Organización',
            items: [
              { label: 'Compras', icon: icons.cart, route: 'shopping' as const },
              { label: 'Despensa', icon: icons.box, route: 'pantry' as const },
              { label: 'Recetas', icon: icons.book, route: 'recipes' as const },
              { label: 'Menú', icon: icons.calendar, route: 'planning' as const },
            ],
          },
        ]
      : []),
    ...(inHousehold
      ? [
          {
            title: 'Hogar',
            items: [
              { label: 'Miembros', icon: icons.people, route: 'household-members' as const },
              {
                label: 'Ajustes del hogar',
                icon: icons.sliders,
                route: 'household-settings' as const,
              },
              { label: 'Tareas', icon: icons.check, route: 'tasks' as const },
              { label: 'Avisos', icon: icons.bell, route: 'notifications' as const },
              { label: 'Actividades', icon: icons.clock, route: 'activities' as const },
              { label: 'Mascotas', icon: icons.paw, route: 'pets' as const },
            ],
          },
        ]
      : []),
    {
      title: 'Cuenta',
      items: [
        { label: 'Perfil', icon: icons.person, route: 'profile' as const },
        { label: 'Mis espacios', icon: icons.box, route: 'spaces' as const },
      ],
    },
  ]
}
