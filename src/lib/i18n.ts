/** Small nav-label dictionary for the MUSK app (en / es / fr). */

export type SupportedLanguage = 'en' | 'es' | 'fr'

export type NavLabelKey =
  | 'home'
  | 'chat'
  | 'feed'
  | 'communities'
  | 'live'
  | 'moments'
  | 'workspace'
  | 'business'
  | 'notifications'
  | 'calls'
  | 'profile'
  | 'settings'
  | 'admin'
  | 'ai'
  | 'explore'
  | 'messages'
  | 'bookmarks'
  | 'lists'

export const NAV_LABELS: Record<SupportedLanguage, Record<NavLabelKey, string>> = {
  en: {
    home: 'Home',
    chat: 'Chat',
    feed: 'Feed',
    communities: 'Communities',
    live: 'Live',
    moments: 'Moments',
    workspace: 'Workspace',
    business: 'Business',
    notifications: 'Notifications',
    calls: 'Calls',
    profile: 'Profile',
    settings: 'Settings',
    admin: 'Admin',
    ai: 'AI Assistant',
    explore: 'Explore',
    messages: 'Messages',
    bookmarks: 'Bookmarks',
    lists: 'Lists',
  },
  es: {
    home: 'Inicio',
    chat: 'Chat',
    feed: 'Publicaciones',
    communities: 'Comunidades',
    live: 'En vivo',
    moments: 'Momentos',
    workspace: 'Espacio de trabajo',
    business: 'Negocios',
    notifications: 'Notificaciones',
    calls: 'Llamadas',
    profile: 'Perfil',
    settings: 'Ajustes',
    admin: 'Administración',
    ai: 'Asistente de IA',
    explore: 'Explorar',
    messages: 'Mensajes',
    bookmarks: 'Guardados',
    lists: 'Listas',
  },
  fr: {
    home: 'Accueil',
    chat: 'Discussion',
    feed: 'Fil d’actualité',
    communities: 'Communautés',
    live: 'En direct',
    moments: 'Moments',
    workspace: 'Espace de travail',
    business: 'Entreprise',
    notifications: 'Notifications',
    calls: 'Appels',
    profile: 'Profil',
    settings: 'Réglages',
    admin: 'Administration',
    ai: 'Assistant IA',
    explore: 'Explorer',
    messages: 'Messages',
    bookmarks: 'Favoris',
    lists: 'Listes',
  },
}

export function navLabel(lang: SupportedLanguage, key: NavLabelKey): string {
  return NAV_LABELS[lang]?.[key] ?? NAV_LABELS.en[key]
}
