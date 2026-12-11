// Photo sets for the two hero conveyors: the owner's event photos and kept detail shots from src/data/media-slots.ts.
// No photo appears twice on a page (each lane loops its own tiles; that repeat is the animation, not a second photo).
import { kept, real, type Still } from '../../data/media-slots';

export interface ConveyorTile extends Still {
  shape: 'sq' | 'p45';
}
const sq = (s: Still): ConveyorTile => ({ ...s, shape: 'sq' });
const p45 = (s: Still): ConveyorTile => ({ ...s, shape: 'p45' });

/** One centre-lane block on the schools hero: a small square, the big 4:5 photo the lane centres, a small 4:5. */
export interface ConveyorBlock {
  sm: Still;
  big: Still;
  p45: Still;
}

/** Schools: the centre lane steps through one block per swapped team word (track, soccer, strength); the side lanes are the school day. */
export const schoolsConveyor = {
  blocks: [
    { sm: real.sprintFinish.sq, big: real.medals.big, p45: real.blocks.p45 },
    { sm: kept.soccerBoot, big: real.afterRace.p45Lg, p45: real.womenPodium.p45 },
    { sm: kept.barbellGrip, big: real.kneeling.big, p45: kept.mastersBackSm },
  ] satisfies ConveyorBlock[],
  laneA: [p45(real.podiumTrio.p45), sq(kept.bowl), p45(real.flag.p45), sq(kept.clipboard)],
  laneB: [p45(kept.spikes), sq(real.group.sq), p45(kept.wrist), sq(kept.mealPhoto)],
};

/** Teams and clubs: three lanes that only loop (no swap on that page). The start-blocks photo is the squad-feed backdrop. */
export const clubsConveyor = {
  laneA: [p45(real.afterRace.p45), sq(kept.soccerBoot), p45(real.womenPodium.p45), sq(kept.bowl)],
  laneB: [sq(real.group.sq), p45(real.medals.p45), sq(kept.barbellGrip), p45(real.podiumTrio.p45)],
  laneC: [sq(real.sprintFinish.sq), p45(real.flag.p45), sq(kept.clipboard), p45(real.kneeling.p45)],
};
