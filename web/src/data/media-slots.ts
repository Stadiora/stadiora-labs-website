// One place to set the file behind every image slot whose AI-made photo was removed. web/IMAGE-SLOTS.md lists each slot
// with its page, ratio, minimum size and the photo that fills it. A slot shows one of the owner's event photos, a real
// product capture or a kept detail shot. To change a slot, change its entry here; the components only read this file.

/** A still served from public/. `avif` is the same picture in AVIF, offered first when it exists. */
export interface Still {
  src: string;
  avif?: string;
  w: number;
  h: number;
  /** The owner's photo this was cut from: its alt text lives under the same id in src/data/photos.ts. */
  photo?: string;
}

const P = '/product/';
const IMG = '/home/img/';

/** Real captures of the shipping apps (see the PR for where each one came from). */
export const product = {
  /** Aria for Coaches, web dashboard (Riverside High School demo school). */
  dashboard: { src: `${P}coaches-dashboard.webp`, avif: `${P}coaches-dashboard.avif`, w: 1000, h: 666 },
  /** Readiness by Aria, iPhone: Aria Intelligence score and its contributors, studio background cut out. */
  readinessPhone: { src: `${P}rwa-readiness-phone-cut.webp`, avif: `${P}rwa-readiness-phone-cut.avif`, w: 560, h: 1208 },
  /** The same cut-out at 360 px, for the home hero, where the phone renders at most 178 CSS px wide. The 560 px file
   *  was the home's mobile LCP element and pushed it over budget. */
  readinessPhoneSmall: { src: `${P}rwa-readiness-phone-cut-360.webp`, avif: `${P}rwa-readiness-phone-cut-360.avif`, w: 360, h: 777 },
  /** Readiness by Aria, iPhone: the same capture on its black studio background (4:5). */
  readinessPhoneDark: { src: `${P}rwa-readiness-phone.webp`, avif: `${P}rwa-readiness-phone.avif`, w: 900, h: 1125 },
  /** Readiness by Aria, iPhone: Rehab tab with signal coverage and rehab plans ready to review. */
  rehab: { src: `${P}rwa-rehab.webp`, avif: `${P}rwa-rehab.avif`, w: 640, h: 1263 },
} satisfies Record<string, Still>;

/** The owner's event photos, cut by scripts/real-photos.mjs into public/photos/<id>-<shape>-<width>. Shapes: `sq` 1:1,
 *  `p45` 4:5, `l1610` 16:10, `l32` 3:2, `l43` 4:3, `l21` 2:1, `p916` 9:16. The same ids are masters in src/assets/photos/ for <Photo>. */
const cut = (photo: string, shape: string, w: number, h: number): Still => ({
  src: `/photos/${photo}-${shape}-${w}.webp`,
  avif: `/photos/${photo}-${shape}-${w}.avif`,
  w,
  h,
  photo,
});
const R = {
  r01: 'r01-masters-podium-men',
  r02: 'r02-masters-podium-trio',
  r04: 'r04-indoor-track-kneeling',
  r05: 'r05-flag-stadium',
  r07: 'r07-medals-on-track',
  r08: 'r08-masters-lineup-aerial',
  r09: 'r09-masters-after-race-aerial',
  r10: 'r10-group-track-curve-aerial',
  r11: 'r11-women-podium-flags',
  r12: 'r12-start-blocks',
  r13: 'r13-lineup-eight-men',
  r16: 'r16-sprint-finish',
  r17: 'r17-athletes-circle-track',
  r18: 'r18-basketball-team-court',
} as const;

export const real = {
  podiumMen: { l1610: cut(R.r01, 'l1610', 1200, 750), l43: cut(R.r01, 'l43', 960, 720), l21: cut(R.r01, 'l21', 800, 400) },
  podiumTrio: {
    sq: cut(R.r02, 'sq', 480, 480),
    p45: cut(R.r02, 'p45', 480, 600),
    l32: cut(R.r02, 'l32', 1200, 800),
    l21: cut(R.r02, 'l21', 800, 400),
  },
  kneeling: {
    sq: cut(R.r04, 'sq', 480, 480),
    p45: cut(R.r04, 'p45', 480, 600),
    big: cut(R.r04, 'p45', 560, 700),
    l1610: cut(R.r04, 'l1610', 1200, 750),
    l21: cut(R.r04, 'l21', 800, 400),
  },
  flag: {
    sq: cut(R.r05, 'sq', 480, 480),
    p45: cut(R.r05, 'p45', 480, 600),
    l1610: cut(R.r05, 'l1610', 1200, 750),
    l21: cut(R.r05, 'l21', 800, 400),
  },
  medals: {
    sq: cut(R.r07, 'sq', 480, 480),
    p45: cut(R.r07, 'p45', 480, 600),
    big: cut(R.r07, 'p45', 560, 700),
    l1610: cut(R.r07, 'l1610', 1200, 750),
    l21: cut(R.r07, 'l21', 800, 400),
  },
  lineup: { l1610: cut(R.r08, 'l1610', 1200, 750), l32: cut(R.r08, 'l32', 1200, 800), l21: cut(R.r08, 'l21', 800, 400) },
  afterRace: {
    sq: cut(R.r09, 'sq', 480, 480),
    p45: cut(R.r09, 'p45', 480, 600),
    p45Lg: cut(R.r09, 'p45', 720, 900),
    l1610: cut(R.r09, 'l1610', 1200, 750),
  },
  group: { sq: cut(R.r10, 'sq', 480, 480), l1610: cut(R.r10, 'l1610', 1200, 750), l21: cut(R.r10, 'l21', 800, 400) },
  womenPodium: {
    sq: cut(R.r11, 'sq', 480, 480),
    p45: cut(R.r11, 'p45', 480, 600),
    l1610: cut(R.r11, 'l1610', 1200, 750),
    l21: cut(R.r11, 'l21', 800, 400),
  },
  blocks: {
    sq: cut(R.r12, 'sq', 480, 480),
    p45: cut(R.r12, 'p45', 480, 600),
    l1610: cut(R.r12, 'l1610', 1125, 703),
    l21: cut(R.r12, 'l21', 800, 400),
    p916: cut(R.r12, 'p916', 720, 1280),
  },
  /** Low-resolution original: never shown wider than 800 px. */
  lineupEight: { l1610: cut(R.r13, 'l1610', 754, 471), l21: cut(R.r13, 'l21', 800, 400) },
  sprintFinish: {
    sq: cut(R.r16, 'sq', 480, 480),
    p45: cut(R.r16, 'p45', 480, 600),
    l1610: cut(R.r16, 'l1610', 1200, 750),
    l21: cut(R.r16, 'l21', 800, 400),
  },
  circleTrack: { l1610: cut(R.r17, 'l1610', 1200, 750) },
  basketballTeam: { l1610: cut(R.r18, 'l1610', 1200, 750) },
} satisfies Record<string, Record<string, Still>>;

/** Kept detail shots (no faces): hands, kit, food. */
export const kept = {
  bowl: { src: `${IMG}cv-bowl-flash-480.webp`, w: 480, h: 480 },
  spikes: { src: `${IMG}cv-spikes-480.webp`, w: 480, h: 720 },
  clipboard: { src: `${IMG}hero1-coaches-tile-1x1-480.webp`, w: 480, h: 480 },
  soccerBoot: { src: `${IMG}hero3-soccer-academies-tile-1x1-480.webp`, w: 480, h: 480 },
  barbellGrip: { src: `${IMG}hero5-gyms-and-studios-tile-1x1-480.webp`, w: 480, h: 480 },
  /** The same photo at 1200 px, cut from src/assets/photos/h5-gyms-tile-sq.webp for frames wider than a tile. */
  barbellGripLg: { src: `${IMG}hero5-gyms-and-studios-tile-1x1-1200.webp`, w: 1200, h: 1200 },
  mealPhoto: { src: `${IMG}hero6-nutrition-coaches-tile-1x1-480.webp`, w: 480, h: 480 },
  wrist: { src: `${IMG}panel-wrist-closeup-800.webp`, w: 800, h: 1200 },
  mastersBack: { src: `${IMG}proof-masters-back-800.webp`, w: 800, h: 1200 },
  mastersBackSm: { src: `${IMG}proof-masters-back-480.webp`, w: 480, h: 720 },
  sprintRace: { src: `${IMG}proof-sprint-race-800.webp`, w: 800, h: 1200 },
  sprintRaceSm: { src: `${IMG}proof-sprint-race-480.webp`, w: 480, h: 720 },
  rwaWatch: { src: `${IMG}measure-rwa-watch-800.webp`, w: 800, h: 1200 },
  champion: { src: `${IMG}measure-champion-800.webp`, w: 800, h: 1200 },
  soccerCoach: { src: `${IMG}pillars-soccer-coach-1200.webp`, w: 1200, h: 750 },
  teamCoach: { src: `${IMG}pillars-team-coach-1200.webp`, w: 1200, h: 750 },
  sprintStart: { src: `${IMG}measure-sprint-start-560.webp`, w: 560, h: 700 },
  soccerCoachMosaic: { src: `${IMG}mosaic-soccer-coach-640.webp`, w: 640, h: 512 },
  /** The About page's track at golden hour, cut 2:1 around the runners on the bend (they are far off; no face shows). */
  aboutTrack: { src: `${IMG}c1-about-track-2x1-560.webp`, avif: `${IMG}c1-about-track-2x1-560.avif`, w: 560, h: 280 },
} satisfies Record<string, Still>;

/** The text-free clip that replaces a removed one: WebM, MP4 and a WebP poster share this stem in /home/media/. */
export const clips = {
  nightStadium: 'night-stadium',
  pillarNutrition: 'pillar-nutrition',
  coachNutrition: 'coach-nutrition',
  aiBg: 'ai-bg',
} as const;

/** A slot that plays a kept clip, or shows a still where its clip was removed. `contain` shows a product capture whole
 *  on the frame's dark ground instead of cropping it to fill. */
export type Slot = { clip: Clip; still?: never; contain?: never } | { still: Still; clip?: never; contain?: boolean };
export type Clip = (typeof clips)[keyof typeof clips];
/** Gives an entry its declared type, so a component reads a Slot (clip or still), not the one shape it holds today. */
const typed = <T>(value: T): T => value;

export const homeSlots = {
  /** Home hero, centre: the product composition (dashboard behind, phone in front). */
  heroWeb: product.dashboard,
  heroPhone: product.readinessPhoneSmall,
  /** Home hero side lanes, looping. `p45` tiles are 4:5, `sq` tiles 1:1. The lanes are decoration, so their tiles carry
   *  no alt text; the loop repeats each lane three times. Four tiles a lane: every photo on the home page is used once
   *  outside the loop, and a longer lane would have to repeat one. */
  heroLaneA: [
    { ...real.sprintFinish.sq, shape: 'sq' },
    { ...real.flag.p45, shape: 'p45' },
    { ...real.group.sq, shape: 'sq' },
    { ...real.podiumTrio.p45, shape: 'p45' },
  ],
  heroLaneB: [
    { ...real.blocks.p45, shape: 'p45' },
    { ...kept.mealPhoto, shape: 'sq' },
    { ...real.womenPodium.p45, shape: 'p45' },
    { ...kept.bowl, shape: 'sq' },
  ],
  /** Home "Four ways to coach" frame (16:10), one per pillar. The live cards sit over it, so it reads as backdrop. */
  pillars: typed<Record<'training' | 'nutrition' | 'readiness' | 'team', Slot>>({
    training: { still: kept.spikes },
    nutrition: { clip: clips.pillarNutrition },
    readiness: { still: real.kneeling.l1610 },
    team: { still: kept.teamCoach },
  }),
  /** Home "Measure" tabs: the photo behind each slide's live cards (2:3; the goal slide is 4:5). The masters-back shot
   *  belongs to the Proof section further down, so the readiness slide takes the medals photo. */
  measure: {
    readiness: kept.sprintStart,
    load: kept.soccerBoot,
    goal: kept.champion,
    checkin: kept.clipboard,
    integ: kept.rwaWatch,
  },
  /** Home "Engage": the backdrop behind the phone (16:10) and the photo in the squad-feed post (3:2). */
  engage: typed<Slot>({ still: real.basketballTeam.l1610 }),
  engageFeed: real.lineup.l32,
  /** Home showcase head: the photo the mosaic canvas samples (5:4 frame, at most 560 px wide). The low-resolution
   *  lineup photo suits it: the canvas turns it into tiles. */
  mosaic: kept.soccerCoachMosaic,
  /** Home "Proof": the photo beside the quote (2:3, served at 480 and 800 px). */
  proof: { lg: kept.sprintRace, sm: kept.sprintRaceSm },
  /** Home closing band: the full-bleed clip behind the last call to action. */
  finalClip: clips.nightStadium,
  /** Home "Custom-branded apps": the photo at the top of each app screen, keyed by the brand's `i` in home-showcase.
   *  `null` draws the brand's lane-curve header instead (.app-scr .hl in styles/home/showcase.css). The About track is
   *  the one permitted photo not already on the home page, so Run with Aria gets it and the other two draw lanes. */
  apps: typed<Record<'rwa' | 'fitmg' | 'yours', Still | null>>({ rwa: kept.aboutTrack, fitmg: null, yours: null }),
} satisfies Record<string, string | Slot | Still | (Still & { shape: 'sq' | 'p45' })[] | Record<string, Slot | Still | null>>;

/** Platform coach pages, hero frame (16:11 desktop, 16:12 tablet, 1:1 phone). scripts/lib/coach-media-guard.mjs keeps its
 *  HERO_CLIP map in step with this one. */
export const coachSlots = {
  programs: { still: product.dashboard, contain: true },
  nutrition: { clip: clips.coachNutrition },
  readiness: { still: product.readinessPhone, contain: true },
  'power-lab': { still: kept.barbellGripLg },
} satisfies Record<string, Slot>;

/** Solutions pages: the coaches hero frame (4:5, two live cards over it) and the clubs squad-feed backdrop (a phone stands
 *  in the middle of it, 380 x 680). The conveyors on schools and clubs are in src/components/solutions/conveyors.ts. */
export const solutionSlots = {
  coachesHero: typed<Slot>({ still: real.afterRace.p45Lg }),
  clubsFeed: typed<Slot>({ still: real.blocks.p916 }),
  /** Athletes hero morph: the photo at the top of each app screen (2:1, 260 px). */
  athleteBrands: { run: real.blocks.l21, fitmg: real.kneeling.l21 },
} satisfies Record<string, Slot | Record<string, Still>>;

/** Engage pages (src/components/engage/). The messaging hero backdrop sits behind a phone and the guardian hero behind
 *  floating cards, so both read as backdrop (16:10). The feed photo fills the phone's team-feed post (4:3) and the
 *  "Team feed" card below it (16:10); each is a different photo so none repeats on the page. */
export const engageSlots = {
  messaging: { still: real.group.l1610 },
  messagingFeed: real.podiumMen.l43,
  messagingPost: real.womenPodium.l1610,
  guardian: { still: real.flag.l1610 },
  /** Integrations hero: the photo behind the live sync cards (fills the frame, decoration). */
  integrations: kept.wrist,
  /** Branded apps: the photo in the morphing phone's header (2:1) for each brand it re-skins through. The phones further
   *  down the page (BrandPhones.astro) use the start-blocks, medals, women's podium and flag photos. */
  brands: { gym: real.lineup.l21, run: real.sprintFinish.l21, fitmg: real.kneeling.l21 },
} satisfies Record<string, Slot | Still | Record<string, Still>>;

/** API reference use cases (src/components/api/ApiUseCases.astro): one 4:5 photo per use case in the swapping frame,
 *  each different so none repeats on the page. The frame is at most 640 px wide. */
export const apiSlots = {
  useCases: [real.afterRace.p45Lg, real.kneeling.big, kept.wrist, real.medals.big, real.womenPodium.p45, real.flag.p45],
} satisfies Record<string, Still[]>;

/** <Photo> slots: the owner's photo each one renders, as its id (the master in src/assets/photos/; the alt text lives
 *  under the same id in src/data/photos.ts). */
export const photoSlots = {
  /** Platform mega menu: one 16:10 photo per column at 280 px. The menu is on every page, so these four also show up
   *  in the body of some pages (IMAGE-SLOTS.md, "Site chrome"). */
  nav: { coach: R.r16, engage: R.r10, manage: R.r04, scale: R.r09 },
  /** About: the photo beside the company story (4:3, at most 560 px). */
  about: R.r02,
  /** Contact: the photo beside the form (4:5, at most 640 px). */
  contact: R.r11,
  /** Integrations: the photo beside the connected-devices list (4:3, at most 520 px). */
  integrations: R.r04,
  /** Case story pages: the header photo (16:9, at most 760 px). */
  caseStory: R.r08,
  /** Case studies list: the featured story and the three cards (16:9), keyed by the story's outcome. */
  caseStudies: { school: R.r08, team: R.r10, engaged: R.r07, overload: R.r04 },
  /** Athletes: the photo on each live app's tile (3:4, at most 310 px). */
  athleteApps: { run: R.r07, fitmg: R.r05 },
  /** Readiness, "A calmer mind" row: breathing, journal and mood check-in cards (3:4, at most 440 px). */
  readinessCalm: [R.r04, R.r12, R.r05],
  /** Power Lab phone screens: the bar-path frame (1600:612) and the camera view (2:1), 260 px. */
  powerLab: { frame: R.r12, camera: R.r16 },
  /** Branded apps, the phone fan: the Run with Aria header (2:1, 220 px) and the 1:1 thumbnails in its feed. */
  brandPhones: { run: R.r12, thumbs: [R.r07, R.r11, R.r05] },
} as const;
