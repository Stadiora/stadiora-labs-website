import generatedAlt from './photo-alt.json';

export type PhotoLocale = 'en' | 'es';
type Alt = Record<PhotoLocale, string>;

/** The owner's event photos (scripts/real-photos.mjs). The text describes only what is in the frame. */
const realAlt: Record<string, Alt> = {
  'r01-masters-podium-men': {
    en: 'Masters sprinters on a podium set out on grass, each holding a national flag',
    es: 'Velocistas máster en un podio sobre el césped, cada uno con la bandera de su país',
  },
  'r02-masters-podium-trio': {
    en: 'Masters athletes on a podium with medals around their necks and flags in hand',
    es: 'Atletas máster en un podio, con medallas al cuello y banderas en la mano',
  },
  'r04-indoor-track-kneeling': {
    en: 'An athlete kneels on a blue mat at an indoor track beside a water bottle',
    es: 'Atleta de rodillas sobre una colchoneta azul en una pista cubierta, junto a una botella de agua',
  },
  'r05-flag-stadium': {
    en: 'An athlete in a team jacket holds a Costa Rican flag open inside a stadium',
    es: 'Atleta con chaqueta de equipo extiende una bandera de Costa Rica dentro de un estadio',
  },
  'r07-medals-on-track': {
    en: 'An athlete in a blue team kit stands on a red track holding up medals',
    es: 'Atleta con uniforme azul de pie sobre una pista roja, mostrando sus medallas',
  },
  'r08-masters-lineup-aerial': {
    en: 'Masters sprinters in national team vests line up across a track, seen from above',
    es: 'Velocistas máster con camisetas de sus selecciones alineados en la pista, vistos desde arriba',
  },
  'r09-masters-after-race-aerial': {
    en: 'Masters sprinters catch their breath on the track after a race, seen from above',
    es: 'Velocistas máster recuperan el aliento en la pista después de una carrera, vistos desde arriba',
  },
  'r10-group-track-curve-aerial': {
    en: 'A group of athletes poses side by side on the curve of a track, seen from above',
    es: 'Un grupo de atletas posa hombro con hombro en la curva de una pista, visto desde arriba',
  },
  'r11-women-podium-flags': {
    en: 'Women athletes on a podium hold up the flags of their countries',
    es: 'Atletas en un podio sostienen en alto las banderas de sus países',
  },
  'r12-start-blocks': {
    en: 'A sprinter settles into the starting blocks on an outdoor track',
    es: 'Velocista se acomoda en los tacos de salida de una pista al aire libre',
  },
  'r13-lineup-eight-men': {
    en: 'Sprinters in national team kit stand in a row on a track',
    es: 'Velocistas con el uniforme de sus selecciones posan en fila sobre una pista',
  },
  'r16-sprint-finish': {
    en: 'Sprinters lean toward the finish line in front of a full grandstand',
    es: 'Velocistas se lanzan hacia la meta frente a una tribuna llena',
  },
  'r17-athletes-circle-track': {
    en: 'Six athletes lie on a red track in a circle, heads together, holding hands',
    es: 'Seis atletas yacen en una pista roja en círculo, con la cabeza en el centro y las manos entrelazadas',
  },
  'r18-basketball-team-court': {
    en: 'Four basketball players sit together on an outdoor court, smiling and talking',
    es: 'Cuatro jugadores de baloncesto sentados juntos en una cancha al aire libre, sonriendo y conversando',
  },
};

/** Alt text per slot, EN and ES. `photo-alt.json` holds the two kept detail shots (ball and boot, barbell grip); the
 *  AI-made photos and their alt text were removed (web/IMAGE-SLOTS.md). */
export const photoAlt: Record<string, Alt> = { ...(generatedAlt as Record<string, Alt>), ...realAlt };
