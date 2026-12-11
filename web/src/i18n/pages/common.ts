// Copy shared by the solutions, resources and company pages, plus alt text for the photos they add.
import type { Locale } from '../index';

type Pair<T> = Record<Locale, T>;

export const common: Pair<{
  seePricing: string;
  startFree: string;
  bookCall: string;
  bookSchoolCall: string;
  talkToUs: string;
  eyebrowSolutions: string;
  ctaTitle: string;
  breadcrumbHome: string;
}> = {
  en: {
    seePricing: 'See pricing',
    startFree: 'Start free',
    bookCall: 'Book a call',
    bookSchoolCall: 'Book a call for your school',
    talkToUs: 'Talk to us',
    eyebrowSolutions: 'Solutions',
    ctaTitle: 'Get your team set up for the season ahead.',
    breadcrumbHome: 'Home',
  },
  es: {
    seePricing: 'Ver precios',
    startFree: 'Empieza gratis',
    bookCall: 'Agenda una llamada',
    bookSchoolCall: 'Agenda una llamada escolar',
    talkToUs: 'Habla con nosotros',
    eyebrowSolutions: 'Soluciones',
    ctaTitle: 'Prepara a tu equipo para la temporada.',
    breadcrumbHome: 'Inicio',
  },
};

/** Alt text for the photos added by these pages (EN and ES). */
export const photoAlt: Record<string, Pair<string>> = {
  'c1-about-track': {
    en: 'A public athletics track at golden hour seen from the stands, green mountains behind and a few athletes training far away.',
    es: 'Una pista pública de atletismo vista desde las gradas al atardecer, con montañas verdes al fondo y algunos atletas entrenando a lo lejos.',
  },
};

export const altFor = (slot: string, locale: Locale): string => photoAlt[slot]?.[locale] ?? '';
