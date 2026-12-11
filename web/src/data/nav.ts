import { routes, site, type ItemId } from './site';
import { localePath, type Locale } from '../i18n';
import { photoSlots } from './media-slots';

export interface MegaColumn {
  key: 'coach' | 'engage' | 'manage' | 'scale';
  /** An owner's photo in src/assets/photos (16:10 at 280 px); `pos` keeps the people in that crop. */
  photo: string;
  pos: string;
  items: ItemId[];
}

export const platformColumns: MegaColumn[] = [
  { key: 'coach', photo: photoSlots.nav.coach, pos: '40% 45%', items: ['programs', 'nutrition', 'readiness', 'powerlab'] },
  { key: 'engage', photo: photoSlots.nav.engage, pos: '48% 50%', items: ['messaging', 'guardian'] },
  { key: 'manage', photo: photoSlots.nav.manage, pos: '55% 22%', items: ['teams', 'reports'] },
  { key: 'scale', photo: photoSlots.nav.scale, pos: '60% 40%', items: ['branded', 'integrations'] },
];

export const solutionItems: ItemId[] = ['coaches', 'clubs', 'schools', 'athletes'];

export const appLinks = [
  { key: 'run', href: site.stores.runIos, hrefAlt: site.stores.runAndroid, live: true },
  { key: 'fitmg', href: site.stores.fitmgAndroid, hrefAlt: site.stores.fitmgIos, live: true },
] as const;

export function hrefFor(id: keyof typeof routes, locale: Locale): string {
  const route = routes[id];
  if (route.status === 'legacy') return locale === 'es' && route.es ? route.es : route.path;
  return localePath(route.path, locale);
}
