// The look each athlete app wears in the hero morph. Colours, marks and photos follow the home "your own app" block
// (home-showcase.ts); the words come from athletes.ts, so the morph can only say what the page already says.
// `f` is the ink for the words on the screen: white on the cyan is 2.17:1, so it wears navy.
import { solutionSlots, type Still } from '../../data/media-slots';
export interface AthleteBrand {
  c: string;
  f: string;
  m: string;
  /** The photo at the top of the app screen (2:1), from src/data/media-slots.ts. */
  img: Still;
}

export const athleteBrands: Record<string, AthleteBrand> = {
  run: { c: '#00BEF3', f: '#08132B', m: 'R', img: solutionSlots.athleteBrands.run },
  fitmg: { c: '#FF4D5E', f: '#08132B', m: 'FM', img: solutionSlots.athleteBrands.fitmg },
};
