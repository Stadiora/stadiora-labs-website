// Copy for the home final reel section.
export interface HomeFinalCopy {
  /** Two display lines; the second one carries the gradient. */
  title: [string, string];
  lead: string;
  download: string;
  coach: string;
  call: string;
}

const en: HomeFinalCopy = {
  title: ['Get your team set up', 'for the season ahead.'],
  lead: 'Start free with one coach and up to 10 athletes. No card needed.',
  download: 'Download the app',
  coach: 'Start as a coach',
  call: 'Book a call',
};

const es: HomeFinalCopy = {
  title: ['Prepara a tu equipo', 'para la temporada.'],
  lead: 'Empieza gratis con un entrenador y hasta 10 atletas. Sin tarjeta.',
  download: 'Descarga la app',
  coach: 'Empieza como entrenador',
  call: 'Agenda una llamada',
};

export const homeFinal: { en: HomeFinalCopy; es: HomeFinalCopy } = { en, es };
