import * as THREE from 'three';
import type {
  HangoutData,
  Interactable,
  ParticleAPI,
  SquadAction,
  SquadAPI,
  SquadSeat,
  SoundAPI,
} from '../types';
import { createNameBadgeTexture } from '../utils/textures';

type FriendState = 'seated' | 'walking_out' | 'mingling' | 'walking_back' | 'street_roam';

export interface SquadBioEntry {
  name: string;
  location: string;
  fact: string;
}

export const CAMPUS_SQUAD_BIOS: SquadBioEntry[] = [
  {
    name: 'Siam',
    location: 'Chemnitz • TU Chemnitz',
    fact: 'B.Sc. CSE (UIU Dhaka), ex-Backend Engineer at Bit Mascot (3.5 yrs), now M.Sc. Automotive Software Engineering at TU Chemnitz — 5th floor, no elevator! Cinephile, batch-cooker, and DaF A1 survivor.',
  },
  {
    name: 'Foyez',
    location: 'Chemnitz • Flatmate & TUC ASE',
    fact: 'Known as Emam in real life — Siam’s flatmate at Dr.-Salvador-Allende-Str. 4 and classmate in the exact same ASE subjects. Famously logical: delivers calm, step-by-step serious explanations for literally everything.',
  },
  {
    name: 'Jami',
    location: 'Remote Master’s • Abroad Hustle',
    fact: 'Applied to Italy together with Siam (visa didn’t come through) and couldn’t make Germany either — now targeting a new country while doing his Master’s remotely. Moving past a recent breakup with the squad firmly in his corner.',
  },
  {
    name: 'Mehedi',
    location: 'Dhaka • Bit Mascot',
    fact: 'Software engineer at Bit Mascot (Siam’s old company) working alongside Masud. Has been planning to get married for a while now — still waiting on the big day while keeping everyone laughing.',
  },
  {
    name: 'Sunny',
    location: 'Nuremberg • Germany',
    fact: 'High-energy friend from Nuremberg who brings campfire hype, checks in warmly on everyone’s spirits, and proudly knows 4 words of German: Feuer, Döner, Mahlzeit, and Feuerwehr.',
  },
  {
    name: 'Masud',
    location: 'Dhaka • Bit Mascot',
    fact: 'Works alongside Mehedi at Bit Mascot and recently got married. Carries heavy days quietly sometimes — and the whole squad always makes sure he knows he’s backed up and never alone.',
  },
];

interface StreetRoute {
  x: number;
  minZ: number;
  maxZ: number;
  y: number;
  label: string;
}

const SQUAD_STREET_ROUTES: StreetRoute[] = [
  { x: 10.2, minZ: -66, maxZ: -20, y: 0.16, label: 'ALDI & Allende-Str. sidewalk' },
  { x: -10.2, minZ: -148, maxZ: -90, y: 0.16, label: 'Kiosk boulevard sidewalk' },
  { x: -10.4, minZ: -238, maxZ: -184, y: 0.16, label: 'Der Nischel & Roter Turm sidewalk' },
];

interface FriendProfile {
  name: string;
  jacketHex: number;
  jacketAccentHex: number;
  skinHex: number;
  hairHex: number;
  pantsHex: number;
  shoeHex: number;
  style: 'hoodie_glasses' | 'bomber_beanie' | 'sweater_wavy' | 'puffer_collar' | 'hoodie_scarf';
  lines: string[];
  walkOverLines: string[];
  personalJokes: string[];
  streetLines: string[];
}

interface SkitLine {
  friendIndex: number;
  text: string;
  delay: number;
}

interface FriendEntity {
  index: number;
  profile: FriendProfile;
  seat: SquadSeat;
  group: THREE.Group;
  charGroup: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  nameBadge: THREE.Sprite;
  yaw: number;
  state: FriendState;
  sitBlend: number;
  walkCycle: number;
  mingleTimer: number;
  waveTimer: number;
  chatTurnTimer: number;
  mingleTarget: THREE.Vector3;
  idlePhase: number;
  lineCursor: number;
  walkLineCursor: number;
  personalJokeCursor: number;
  streetLineCursor: number;
  streetRouteIndex: number;
  streetDir: 1 | -1;
  streetPauseTimer: number;
  streetGreetCooldown: number;
}

const FIREPIT_SAFE_RADIUS = 1.55;
const FIREPIT_STEER_RADIUS = 1.85;
const FIREPIT_DETOUR_RADIUS = 2.18;
const FRIEND_WALK_SPEED = 2.85;
const MINGLE_TRIGGER_DIST = 24;
const MINGLE_LINGER_TIME = 4.5;
const AMBIENT_RANGE = 10.5;
const SEATED_CHAR_Y = -0.22;
const STAND_BADGE_Y = 2.28;
const SEATED_BADGE_Y = 1.98;
const SKIT_LINE_SPACING = 2.4;

const FRIEND_PROFILES: FriendProfile[] = [
  {
    name: 'Foyez',
    jacketHex: 0x881337, // burgundy hoodie
    jacketAccentHex: 0xbe123c,
    skinHex: 0xc98c63, // warm tan
    hairHex: 0x17161c,
    pantsHex: 0x262b35,
    shoeHex: 0x3f232c,
    style: 'hoodie_glasses',
    lines: [
      'Logically speaking, Siam: Step 1, 5th floor with no elevator builds leg muscle. Step 2, Feuer provides radiant heat. Conclusion: we stay seated.',
      'Statistically, since we take the exact same TU Chemnitz ASE subjects, studying the same slides raises our exam probability by 42.7%.',
      "My German textbook confirms 'Feuer' means fire. Therefore putting lecture notes too close causes irreversible thermal data loss.",
      'I am Emam on paper and Foyez in the squad. Either way, if there is a claim, I will provide a three-point logical proof.',
      'Notice the geometry of this Lagerfeuer circle: optimal heat distribution, minimum wind exposure, maximum DaF A1 comfort.',
    ],
    walkOverLines: [
      'Yo Siam! Logically speaking, walking closer increases audibility by 60% and warmth by 12%. Pull up a bench.',
      'Siam bro, your timing is optimal. I was just about to explain Mehedi’s wedding timeline using a flowchart.',
    ],
    personalJokes: [
      'Siam, empirical data shows you watch two movies and suddenly call batch cooking "cinema." I respect the consistency.',
      'Flatmate update: the stairwell to 5. OG links still has no elevator. Current workaround remains patience and calves.',
    ],
    streetLines: [
      'Mahlzeit Siam! Running a quick logical grocery check by ALDI — Brezel unit cost per calorie is unbeaten.',
      'Statistically, bumping into your flatmate on Dr.-Salvador-Allende-Str. was bound to happen. Walking back to campus shortly!',
    ],
  },
  {
    name: 'Jami',
    jacketHex: 0x4d7c0f, // olive bomber
    jacketAccentHex: 0x3f6212,
    skinHex: 0xbd8056, // medium
    hairHex: 0x16161d,
    pantsHex: 0x232730,
    shoeHex: 0x2f3b26,
    style: 'bomber_beanie',
    lines: [
      "Italy visa said nein, Germany said wait, and yeah the breakup stung — still here doing my Master's remotely and aiming for the next flight. Appreciate you guys.",
      "Bro, the prof said 'mach schnell!' so I ran fast... turns out I heard 'snail' and walked slower.",
      "Why is the Chemnitz tram called C11? Because when it's 'schnell', it's still faster than a snail!",
      'Applying to Italy together with Siam feels like a whole chapter ago — next time I get a boarding pass, first coffee is on me!',
      'Remote Master’s keeps me busy while I line up the next country. Honestly, sitting with this Feuer crew resets my whole head.',
    ],
    walkOverLines: [
      'Ey Siam! Mach schnell — wait, not snail speed, normal bro speed! Come sit, tell me how Chemnitz is treating you!',
      'Legend showing up right on cue! Italy didn’t work out for me yet, so I’m living vicariously through your German tram stories.',
    ],
    personalJokes: [
      'Siam, quick question: is "snail" the German word for Monday morning lectures or visa processing times? Asking for a friend.',
      'Real talk bro — thanks for keeping a bench here for me even while I’m studying remotely. Means a lot after this year.',
    ],
    streetLines: [
      'Ey Siam! Testing out Chemnitz streets like I’ll walk them in person soon — next country application is already cooking!',
      'Na, bro? Going snail-speed past the boulevard just to soak it in. Appreciate you checking in on me after everything.',
    ],
  },
  {
    name: 'Mehedi',
    jacketHex: 0xd97706, // mustard knit sweater
    jacketAccentHex: 0xf59e0b,
    skinHex: 0xc2845a, // warm
    hairHex: 0x1c1714,
    pantsHex: 0x2a2f3a,
    shoeHex: 0x4b3621,
    style: 'sweater_wavy',
    lines: [
      'Masud beat me to the wedding stage AND still merges PRs faster — my marriage plan is officially stuck in code review!',
      'Remember Bit Mascot Friday deployments, Siam? Honestly Chemnitz winters have nothing on production hotfixes at 6 PM.',
      "Feierabend mood! Who cares about jira tickets when there's Feuer & Chill?",
      'I’ve been planning my wedding for a while now... at this point Foyez is calculating the statistical ETA.',
      'The prof wanted my code to run schnell — I told him my backend identifies as a thoughtful snail.',
    ],
    walkOverLines: [
      'Siam! Ex-Bit Mascot reunion right here — pull up a bench across from my mustard drip!',
      'Bro, tell me you brought coffee! My marriage planning and Bit Mascot sprints both need caffeine.',
    ],
    personalJokes: [
      'Remember debugging Bit Mascot APIs together, Siam? Now look at you conquering Germany and ASE exams!',
      'Keep checking on Masud with me, okay? Good days or quiet days, he always lights up when the whole squad gathers.',
    ],
    streetLines: [
      'Yo Siam! Taking a stroll off the Bit Mascot clock — checking if Chemnitz sells wedding planners next to the coffee!',
      'Mahlzeit bro! Masud and I still laugh about your old Dhaka commits. Catch me back at the Feuer circle soon!',
    ],
  },
  {
    name: 'Sunny',
    jacketHex: 0x334155, // slate winter puffer
    jacketAccentHex: 0xf1f5f9,
    skinHex: 0xd19a72, // lighter-medium
    hairHex: 0x1f1d1d,
    pantsHex: 0x222732,
    shoeHex: 0x334155,
    style: 'puffer_collar',
    lines: [
      'Hey Masud, heavy week or good week, you pull up a bench here anytime — zero judgment, maximum Feuer!',
      'Jami bro, next visa approval is going to hit like a movie climax! Keep grinding that remote Master’s!',
      "I rode up from Nuremberg officially fluent in German: 'Feuer', 'Döner', 'Mahlzeit', and 'Feuerwehr!'",
      "Easy guys, one more log on this Lagerfeuer and TU Chemnitz will send the Feuerwehr!",
      'Foyez tried to logically optimize roasting a marshmallow. Good news: it is now scientifically extra-crispy.',
    ],
    walkOverLines: [
      'Mahlzeit Siam! Came up from Nuremberg to warm up before I accidentally summon the Feuerwehr!',
      'Bro! Great timing — we were just hyping Jami up and making sure Masud knows we’ve always got his back.',
    ],
    personalJokes: [
      'Siam, rate my German: "Feuer gut, Döner super, Professor zu schnell!" Solid 1.0, right?',
      'Love seeing the Bit Mascot crew, the Chemnitz flatmates, and Jami all sharing one warm fire. Pure gold.',
    ],
    streetLines: [
      'Mahlzeit Siam! Scouting Chemnitz like a proud Nuremberg tourist — know where the best Döner is?',
      'Alles gut, bro? Just stretching my legs before heading back to guard the Lagerfeuer!',
    ],
  },
  {
    name: 'Masud',
    jacketHex: 0x1d4ed8, // cobalt hoodie
    jacketAccentHex: 0xdc2626,
    skinHex: 0xc4865d, // warm
    hairHex: 0x16161c,
    pantsHex: 0x252b36,
    shoeHex: 0x1e3a8a,
    style: 'hoodie_scarf',
    lines: [
      'Some days feel heavier than others, bro, so sitting around this Feuer with you guys genuinely helps me breathe.',
      'Recently got married and still holding it down at Bit Mascot with Mehedi — life’s been a wild mix of joy and quiet battles.',
      'Thanks for never making me pretend everything is fine, guys. Just showing up here feels lighter.',
      'Mehedi jokes his wedding is in code review — honestly bro, take your time and enjoy every minute of it!',
      'Red scarf, blue hoodie, orange Feuer — Bit Mascot alumni drip straight from Dhaka to Chemnitz.',
    ],
    walkOverLines: [
      'Ayooo Siam! Seriously good to see you, bro — some weeks hit hard, and hanging with the squad always lifts me up.',
      'Siam bro, slide over! Mehedi and I were just talking about how much we miss working with you at Bit Mascot.',
    ],
    personalJokes: [
      'Appreciate you building a cozy spot like this, Siam. Even on low days, seeing us together actually means a lot.',
      'Bro, stay alert — Foyez is 3 seconds away from logically analyzing my married life and Sunny’s German!',
    ],
    streetLines: [
      'Hey Siam! Going for a calm walk to clear my head — honestly Chemnitz air feels peaceful today.',
      'Na, bro? Always good bumping into you. Let’s grab a quiet seat by the Feuer in a bit!',
    ],
  },
];

const COMEDY_SKITS: Array<Array<{ friendIndex: number; text: string }>> = [
  [
    {
      friendIndex: 1,
      text: "Prof yelled 'mach schnell!' in lab today, so I froze completely.",
    },
    {
      friendIndex: 2,
      text: "Bro why did you freeze?! 'Schnell' literally means fast!",
    },
    {
      friendIndex: 1,
      text: "My brain heard 'snail', okay?! I was just respecting the pace!",
    },
  ],
  [
    {
      friendIndex: 4,
      text: "Guys, Sunny says he's completely fluent in Chemnitz German now.",
    },
    {
      friendIndex: 3,
      text: "Facts! 'Feuer', 'Döner', 'Mahlzeit', and 'Pfand bitte' — what else is there?",
    },
    {
      friendIndex: 0,
      text: "Logically speaking, 'Feuerwehr!' should be your fifth word after adding another branch.",
    },
  ],
  [
    {
      friendIndex: 0,
      text: 'I ran a logical analysis on Mehedi’s wedding timeline and Bit Mascot sprint backlog.',
    },
    {
      friendIndex: 2,
      text: 'Whoa, easy professor! Did I get an ETA or just another code review comment?',
    },
    {
      friendIndex: 0,
      text: 'Conclusion: pending approval. Meanwhile Masud deployed his wedding to production smoothly.',
    },
    {
      friendIndex: 4,
      text: 'Haha zero rollback errors so far — sending all my luck to Mehedi next!',
    },
  ],
  [
    {
      friendIndex: 3,
      text: 'Hey Jami and Masud — real check-in: no need to act tough around this fire. We’ve got your backs always.',
    },
    {
      friendIndex: 1,
      text: 'Means a ton, bro. Breakup and visa delays were rough, but the remote Master’s is moving and next country is coming.',
    },
    {
      friendIndex: 4,
      text: 'Same here, guys. Some days hit heavier than others, and knowing this crew is here genuinely keeps me going.',
    },
    {
      friendIndex: 0,
      text: 'Mathematically verified: shared burdens divide by five; shared warmth multiplies around a Feuer.',
    },
  ],
  [
    {
      friendIndex: 0,
      text: "Who's got a Feuerzeug? Wait — my pockets are totally empty.",
    },
    {
      friendIndex: 4,
      text: "Bro... we are literally sitting in a circle around a blazing Lagerfeuer.",
    },
    {
      friendIndex: 0,
      text: "Logically valid observation. Still, redundancy is sound engineering practice!",
    },
  ],
  [
    {
      friendIndex: 2,
      text: "Bad news: my assignment deadline is coming way too schnell.",
    },
    {
      friendIndex: 3,
      text: "Good news: the Feuer is warm and the vibes are currently at 100%.",
    },
    {
      friendIndex: 1,
      text: "Motion passed: rename tomorrow's deadline to 'snail-line' and chill!",
    },
  ],
];

const FEUER_REACTIONS: Array<{ friendIndex: number; text: string }> = [
  { friendIndex: 3, text: 'FEUER FREI!! Someone alert the Chemnitz Feuerwehr!' },
  { friendIndex: 0, text: 'Thermodynamic output increased significantly. My glasses are reflecting a small sun.' },
  { friendIndex: 2, text: 'YESSS!! Instant Feierabend energy! Better than a Friday Bit Mascot deploy!' },
  { friendIndex: 4, text: 'FEUER FREI!! Warmest spot east of the Mensa — feels good right here!' },
];

const CHEERS_TOASTS: Array<{ friendIndex: number; text: string }> = [
  { friendIndex: 4, text: 'CHEERS SQUAD!! To good days, heavy days we get through together, and warm Feuer!' },
  { friendIndex: 1, text: 'CHEERS!! To next visa approvals, fresh starts, and Wi-Fi finally beating a snail!' },
  { friendIndex: 2, text: 'TO BIT MASCOT ALUMNI, 5TH-FLOOR STAIRS & FUTURE WEDDINGS!! Mahlzeit everyone!' },
];

function wrapAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(current: number, target: number, alpha: number): number {
  return current + wrapAngle(target - current) * alpha;
}

function makeMat(
  color: number,
  opts: Partial<THREE.MeshStandardMaterialParameters> = {}
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.82,
    metalness: 0.04,
    flatShading: true,
    ...opts,
  });
}

function addMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  castShadow = true,
  receiveShadow = false
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

function buildFriendEntity(profile: FriendProfile, index: number, seat: SquadSeat): FriendEntity {
  const group = new THREE.Group();
  group.name = `SquadFriend_${profile.name}`;
  group.position.copy(seat.pos);
  group.rotation.y = seat.charYaw;

  const charGroup = new THREE.Group();
  charGroup.position.y = SEATED_CHAR_Y;
  group.add(charGroup);

  const jacketMat = makeMat(profile.jacketHex, { roughness: 0.76 });
  const accentMat = makeMat(profile.jacketAccentHex, { roughness: 0.74 });
  const pantsMat = makeMat(profile.pantsHex, { roughness: 0.88 });
  const shoeMat = makeMat(profile.shoeHex, { roughness: 0.78 });
  const soleMat = makeMat(0xf1f5f9, { roughness: 0.68 });
  const skinMat = makeMat(profile.skinHex, { roughness: 0.72 });
  const hairMat = makeMat(profile.hairHex, { roughness: 0.84 });
  const eyeDarkMat = makeMat(0x14171d, { roughness: 0.2, metalness: 0.1 });
  const eyeSparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const smileMat = makeMat(0x7c4333, { roughness: 0.82 });
  const metalMat = makeMat(0xcbd5e1, { roughness: 0.3, metalness: 0.72 });

  // --- Legs (front faces local -Z) ---
  const buildLeg = (side: number) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(side * 0.13, 0.8, 0);

    addMesh(hipPivot, new THREE.BoxGeometry(0.175, 0.4, 0.185), pantsMat, 0, -0.19, 0);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.38, 0);
    hipPivot.add(kneePivot);

    addMesh(kneePivot, new THREE.BoxGeometry(0.15, 0.34, 0.16), pantsMat, 0, -0.16, 0);

    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.36, -0.04);
    kneePivot.add(shoeGroup);
    addMesh(shoeGroup, new THREE.BoxGeometry(0.165, 0.052, 0.3), soleMat, 0, -0.032, 0);
    addMesh(shoeGroup, new THREE.BoxGeometry(0.15, 0.082, 0.25), shoeMat, 0, 0.032, 0.01);
    // Toe cap pointing toward local -Z
    addMesh(shoeGroup, new THREE.BoxGeometry(0.145, 0.042, 0.075), soleMat, 0, 0.016, -0.105);

    charGroup.add(hipPivot);
    return { hipPivot, kneePivot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Pelvis
  addMesh(charGroup, new THREE.BoxGeometry(0.44, 0.12, 0.26), pantsMat, 0, 0.81, 0);

  // --- Torso ---
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.86, 0);
  charGroup.add(torsoPivot);

  addMesh(torsoPivot, new THREE.BoxGeometry(0.49, 0.56, 0.3), jacketMat, 0, 0.28, 0);

  if (profile.style === 'hoodie_glasses') {
    // Foyez: burgundy hoodie with pocket, drawstrings & folded hood
    addMesh(torsoPivot, new THREE.BoxGeometry(0.5, 0.06, 0.31), accentMat, 0, 0.03, 0);
    addMesh(torsoPivot, new THREE.BoxGeometry(0.28, 0.13, 0.035), accentMat, 0, 0.15, -0.158);
    addMesh(torsoPivot, new THREE.BoxGeometry(0.02, 0.15, 0.018), soleMat, -0.06, 0.48, -0.156);
    addMesh(torsoPivot, new THREE.BoxGeometry(0.02, 0.15, 0.018), soleMat, 0.06, 0.48, -0.156);
    addMesh(torsoPivot, new THREE.BoxGeometry(0.31, 0.14, 0.16), jacketMat, 0, 0.55, 0.15);
    addMesh(torsoPivot, new THREE.CylinderGeometry(0.15, 0.175, 0.075, 8), accentMat, 0, 0.59, 0);
  } else if (profile.style === 'bomber_beanie') {
    // Jami: olive bomber jacket with front zipper & ribbed collar/hem
    addMesh(torsoPivot, new THREE.BoxGeometry(0.505, 0.065, 0.315), accentMat, 0, 0.035, 0);
    addMesh(torsoPivot, new THREE.BoxGeometry(0.032, 0.55, 0.022), metalMat, 0, 0.28, -0.156);
    addMesh(torsoPivot, new THREE.BoxGeometry(0.11, 0.035, 0.025), accentMat, -0.14, 0.2, -0.156);
    addMesh(torsoPivot, new THREE.BoxGeometry(0.11, 0.035, 0.025), accentMat, 0.14, 0.2, -0.156);
    addMesh(torsoPivot, new THREE.CylinderGeometry(0.155, 0.17, 0.065, 8), accentMat, 0, 0.585, 0);
  } else if (profile.style === 'sweater_wavy') {
    // Mehedi: mustard knit sweater with textured knit stripes
    addMesh(torsoPivot, new THREE.BoxGeometry(0.5, 0.06, 0.31), accentMat, 0, 0.03, 0);
    addMesh(torsoPivot, new THREE.BoxGeometry(0.505, 0.07, 0.312), accentMat, 0, 0.34, 0);
    addMesh(torsoPivot, new THREE.BoxGeometry(0.505, 0.045, 0.312), soleMat, 0, 0.43, 0);
    addMesh(torsoPivot, new THREE.CylinderGeometry(0.15, 0.17, 0.07, 8), accentMat, 0, 0.585, 0);
  } else if (profile.style === 'puffer_collar') {
    // Sunny: slate puffer with baffles, zipper & crisp white collar trim
    addMesh(torsoPivot, new THREE.BoxGeometry(0.52, 0.13, 0.33), jacketMat, 0, 0.12, 0);
    addMesh(torsoPivot, new THREE.BoxGeometry(0.525, 0.13, 0.335), jacketMat, 0, 0.29, 0);
    addMesh(torsoPivot, new THREE.BoxGeometry(0.515, 0.12, 0.325), jacketMat, 0, 0.46, 0);
    addMesh(torsoPivot, new THREE.BoxGeometry(0.034, 0.55, 0.022), soleMat, 0, 0.28, -0.172);
    addMesh(torsoPivot, new THREE.CylinderGeometry(0.18, 0.195, 0.095, 8), accentMat, 0, 0.595, 0.005);
    addMesh(torsoPivot, new THREE.BoxGeometry(0.32, 0.06, 0.18), accentMat, 0, 0.58, 0.15);
  } else {
    // Masud: cobalt hoodie with vibrant red scarf accent
    addMesh(torsoPivot, new THREE.BoxGeometry(0.28, 0.125, 0.03), makeMat(0x1e40af), 0, 0.15, -0.156);
    addMesh(torsoPivot, new THREE.BoxGeometry(0.31, 0.13, 0.155), jacketMat, 0, 0.54, 0.15);
    // Cozy wrapped red scarf + hanging tail on front (-Z)
    addMesh(torsoPivot, new THREE.CylinderGeometry(0.195, 0.205, 0.115, 8), accentMat, 0, 0.595, 0);
    const scarfTail1 = addMesh(torsoPivot, new THREE.BoxGeometry(0.095, 0.26, 0.036), accentMat, -0.075, 0.43, -0.172);
    scarfTail1.rotation.z = 0.1;
    const scarfTail2 = addMesh(torsoPivot, new THREE.BoxGeometry(0.085, 0.19, 0.032), accentMat, 0.055, 0.46, -0.168);
    scarfTail2.rotation.z = -0.14;
  }

  // --- Arms ---
  const buildArm = (side: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.315, 0.5, 0);

    addMesh(armPivot, new THREE.IcosahedronGeometry(0.09, 0), jacketMat, 0, -0.02, 0);
    addMesh(armPivot, new THREE.BoxGeometry(0.135, 0.27, 0.14), jacketMat, 0, -0.14, 0);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.25, 0);
    armPivot.add(forearmPivot);

    addMesh(forearmPivot, new THREE.BoxGeometry(0.122, 0.21, 0.126), jacketMat, 0, -0.1, 0);
    const cuffMat = profile.style === 'puffer_collar' ? accentMat : jacketMat;
    addMesh(forearmPivot, new THREE.BoxGeometry(0.13, 0.048, 0.134), cuffMat, 0, -0.205, 0);
    addMesh(forearmPivot, new THREE.BoxGeometry(0.09, 0.09, 0.09), skinMat, 0, -0.265, -0.01);

    torsoPivot.add(armPivot);
    return { armPivot, forearmPivot };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // --- Head & Facial Features (facing local -Z) ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.65, 0);
  torsoPivot.add(headPivot);

  addMesh(headPivot, new THREE.CylinderGeometry(0.072, 0.085, 0.09, 7), skinMat, 0, 0.02, 0);
  addMesh(headPivot, new THREE.BoxGeometry(0.31, 0.33, 0.3), skinMat, 0, 0.215, 0);
  addMesh(headPivot, new THREE.BoxGeometry(0.046, 0.08, 0.065), skinMat, -0.17, 0.21, 0.01);
  addMesh(headPivot, new THREE.BoxGeometry(0.046, 0.08, 0.065), skinMat, 0.17, 0.21, 0.01);

  for (const side of [-1, 1]) {
    addMesh(headPivot, new THREE.BoxGeometry(0.05, 0.05, 0.02), eyeDarkMat, side * 0.072, 0.22, -0.152, false);
    addMesh(headPivot, new THREE.BoxGeometry(0.015, 0.015, 0.01), eyeSparkMat, side * 0.062, 0.233, -0.163, false);
    addMesh(headPivot, new THREE.BoxGeometry(0.07, 0.019, 0.02), hairMat, side * 0.072, 0.272, -0.152, false);
  }
  addMesh(headPivot, new THREE.BoxGeometry(0.04, 0.062, 0.042), skinMat, 0, 0.18, -0.158, false);
  addMesh(headPivot, new THREE.BoxGeometry(0.095, 0.018, 0.015), smileMat, 0, 0.112, -0.15, false);

  // Distinct hairstyles & accessories
  if (profile.style === 'hoodie_glasses') {
    // Foyez: sleek dark hair + subtle glasses
    addMesh(headPivot, new THREE.BoxGeometry(0.34, 0.1, 0.33), hairMat, 0, 0.38, 0.01);
    const sweep = addMesh(headPivot, new THREE.BoxGeometry(0.24, 0.058, 0.09), hairMat, 0.02, 0.345, -0.135);
    sweep.rotation.z = -0.1;
    addMesh(headPivot, new THREE.BoxGeometry(0.33, 0.22, 0.105), hairMat, 0, 0.255, 0.12);

    const frameMat = makeMat(0x27272a, { roughness: 0.35, metalness: 0.55 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.24,
      roughness: 0.08,
      metalness: 0.3,
      side: THREE.DoubleSide,
    });
    const glasses = new THREE.Group();
    glasses.position.set(0, 0.222, -0.166);
    headPivot.add(glasses);
    for (const side of [-1, 1]) {
      const cx = side * 0.075;
      addMesh(glasses, new THREE.BoxGeometry(0.106, 0.014, 0.015), frameMat, cx, 0.039, 0, false);
      addMesh(glasses, new THREE.BoxGeometry(0.106, 0.013, 0.015), frameMat, cx, -0.035, 0, false);
      addMesh(glasses, new THREE.BoxGeometry(0.014, 0.086, 0.015), frameMat, cx + side * 0.047, 0.002, 0, false);
      addMesh(glasses, new THREE.BoxGeometry(0.012, 0.084, 0.015), frameMat, cx - side * 0.047, 0.002, 0, false);
      addMesh(glasses, new THREE.PlaneGeometry(0.084, 0.064), lensMat, cx, 0.002, -0.001, false);
      addMesh(glasses, new THREE.BoxGeometry(0.012, 0.012, 0.16), frameMat, cx + side * 0.048, 0.025, 0.08, false);
    }
    addMesh(glasses, new THREE.BoxGeometry(0.046, 0.013, 0.015), frameMat, 0, 0.02, 0, false);
  } else if (profile.style === 'bomber_beanie') {
    // Jami: stylish dark hair peeking out + cozy charcoal/olive beanie
    addMesh(headPivot, new THREE.BoxGeometry(0.33, 0.16, 0.11), hairMat, 0, 0.24, 0.115);
    addMesh(headPivot, new THREE.BoxGeometry(0.22, 0.045, 0.065), hairMat, -0.02, 0.31, -0.135);
    const beanieMat = makeMat(0x273026, { roughness: 0.9 });
    const beanieFoldMat = makeMat(0x3f6212, { roughness: 0.88 });
    addMesh(headPivot, new THREE.CylinderGeometry(0.18, 0.19, 0.075, 8), beanieFoldMat, 0, 0.345, 0.005);
    const beanieTop = addMesh(headPivot, new THREE.IcosahedronGeometry(0.182, 0), beanieMat, 0, 0.42, 0.02);
    beanieTop.scale.set(1.02, 0.72, 1.08);
    addMesh(headPivot, new THREE.IcosahedronGeometry(0.055, 0), beanieFoldMat, 0, 0.54, 0.05);
  } else if (profile.style === 'sweater_wavy') {
    // Mehedi: fuller wavy dark hair
    addMesh(headPivot, new THREE.BoxGeometry(0.35, 0.12, 0.34), hairMat, 0, 0.38, 0.005);
    addMesh(headPivot, new THREE.IcosahedronGeometry(0.11, 0), hairMat, -0.08, 0.42, -0.04);
    addMesh(headPivot, new THREE.IcosahedronGeometry(0.12, 0), hairMat, 0.05, 0.43, 0.02);
    addMesh(headPivot, new THREE.IcosahedronGeometry(0.1, 0), hairMat, 0.11, 0.39, -0.08);
    addMesh(headPivot, new THREE.BoxGeometry(0.345, 0.25, 0.115), hairMat, 0, 0.25, 0.12);
    addMesh(headPivot, new THREE.BoxGeometry(0.048, 0.14, 0.2), hairMat, -0.16, 0.29, 0.02);
    addMesh(headPivot, new THREE.BoxGeometry(0.048, 0.14, 0.2), hairMat, 0.16, 0.29, 0.02);
  } else if (profile.style === 'puffer_collar') {
    // Sunny: crisp short dark hair
    addMesh(headPivot, new THREE.BoxGeometry(0.33, 0.09, 0.32), hairMat, 0, 0.375, 0.008);
    addMesh(headPivot, new THREE.BoxGeometry(0.28, 0.045, 0.07), hairMat, 0, 0.345, -0.128);
    addMesh(headPivot, new THREE.BoxGeometry(0.32, 0.18, 0.095), hairMat, 0, 0.27, 0.118);
  } else {
    // Masud: neat dark hair with slight upward styled front
    addMesh(headPivot, new THREE.BoxGeometry(0.34, 0.105, 0.335), hairMat, 0, 0.382, 0.008);
    const quiff = addMesh(headPivot, new THREE.BoxGeometry(0.23, 0.075, 0.12), hairMat, 0, 0.43, -0.09);
    quiff.rotation.x = -0.22;
    addMesh(headPivot, new THREE.BoxGeometry(0.33, 0.22, 0.105), hairMat, 0, 0.26, 0.12);
    addMesh(headPivot, new THREE.BoxGeometry(0.042, 0.12, 0.18), hairMat, -0.158, 0.29, 0.02);
    addMesh(headPivot, new THREE.BoxGeometry(0.042, 0.12, 0.18), hairMat, 0.158, 0.29, 0.02);
  }

  // --- Floating Name Badge Sprite ---
  const badgeTex = createNameBadgeTexture(profile.name);
  const badgeMat = new THREE.SpriteMaterial({
    map: badgeTex,
    transparent: true,
    depthWrite: false,
  });
  const nameBadge = new THREE.Sprite(badgeMat);
  nameBadge.position.set(0, SEATED_BADGE_Y, 0);
  nameBadge.scale.set(1.06, 0.23, 1);
  group.add(nameBadge);

  return {
    index,
    profile,
    seat,
    group,
    charGroup,
    torsoPivot,
    headPivot,
    leftLegPivot: leftLeg.hipPivot,
    rightLegPivot: rightLeg.hipPivot,
    leftKneePivot: leftLeg.kneePivot,
    rightKneePivot: rightLeg.kneePivot,
    leftArmPivot: leftArm.armPivot,
    rightArmPivot: rightArm.armPivot,
    leftForearmPivot: leftArm.forearmPivot,
    rightForearmPivot: rightArm.forearmPivot,
    nameBadge,
    yaw: seat.charYaw,
    state: 'seated',
    sitBlend: 1,
    walkCycle: index * 1.1,
    mingleTimer: 0,
    waveTimer: 0,
    chatTurnTimer: 0,
    mingleTarget: new THREE.Vector3(),
    idlePhase: index * 1.37,
    lineCursor: 0,
    walkLineCursor: 0,
    personalJokeCursor: 0,
    streetLineCursor: 0,
    streetRouteIndex: index % SQUAD_STREET_ROUTES.length,
    streetDir: 1,
    streetPauseTimer: 0,
    streetGreetCooldown: 0,
  };
}

function nextFriendLine(
  friend: FriendEntity,
  pool: 'normal' | 'walk' | 'personal' | 'street'
): string {
  if (pool === 'street') {
    const line =
      friend.profile.streetLines[friend.streetLineCursor % friend.profile.streetLines.length];
    friend.streetLineCursor += 1;
    return line;
  }
  if (pool === 'walk') {
    const line = friend.profile.walkOverLines[friend.walkLineCursor % friend.profile.walkOverLines.length];
    friend.walkLineCursor += 1;
    return line;
  }
  if (pool === 'personal') {
    const line = friend.profile.personalJokes[friend.personalJokeCursor % friend.profile.personalJokes.length];
    friend.personalJokeCursor += 1;
    return line;
  }
  const line = friend.profile.lines[friend.lineCursor % friend.profile.lines.length];
  friend.lineCursor += 1;
  return line;
}

function segmentMinDistSqToCenter(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-6) {
    return (ax - cx) * (ax - cx) + (az - cz) * (az - cz);
  }
  const t = THREE.MathUtils.clamp(((cx - ax) * abx + (cz - az) * abz) / lenSq, 0, 1);
  const px = ax + abx * t;
  const pz = az + abz * t;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

function computeSafeSteerTarget(
  pos: THREE.Vector3,
  goal: THREE.Vector3,
  center: THREE.Vector3,
  out: THREE.Vector3
): THREE.Vector3 {
  const minDistSq = segmentMinDistSqToCenter(pos.x, pos.z, goal.x, goal.z, center.x, center.z);
  if (minDistSq >= FIREPIT_STEER_RADIUS * FIREPIT_STEER_RADIUS) {
    return out.copy(goal);
  }

  // Orbit around the firepit along the shorter angular arc
  const curAngle = Math.atan2(pos.z - center.z, pos.x - center.x);
  const goalAngle = Math.atan2(goal.z - center.z, goal.x - center.x);
  const delta = wrapAngle(goalAngle - curAngle);
  const dir = delta >= 0 ? 1 : -1;
  const stepAngle = curAngle + dir * Math.min(Math.abs(delta), 0.72);
  out.set(
    center.x + Math.cos(stepAngle) * FIREPIT_DETOUR_RADIUS,
    center.y,
    center.z + Math.sin(stepAngle) * FIREPIT_DETOUR_RADIUS
  );
  return out;
}

function pushOutsideFirepit(pos: THREE.Vector3, center: THREE.Vector3, minRadius: number): void {
  const dx = pos.x - center.x;
  const dz = pos.z - center.z;
  const dist = Math.hypot(dx, dz);
  if (dist < minRadius) {
    const nx = dist > 0.001 ? dx / dist : -1;
    const nz = dist > 0.001 ? dz / dist : 0;
    pos.x = center.x + nx * minRadius;
    pos.z = center.z + nz * minRadius;
  }
}

function chooseMingleSpot(
  friend: FriendEntity,
  playerPos: THREE.Vector3,
  center: THREE.Vector3,
  out: THREE.Vector3
): THREE.Vector3 {
  // Prefer a friendly spot ~2.2m from Siam, biased toward the friend's side and outside the firepit
  let vx = friend.group.position.x - playerPos.x;
  let vz = friend.group.position.z - playerPos.z;
  let len = Math.hypot(vx, vz);
  if (len < 0.001) {
    vx = center.x - playerPos.x;
    vz = center.z - playerPos.z;
    len = Math.hypot(vx, vz) || 1;
  }
  const baseAngle = Math.atan2(vz / len, vx / len);
  const candidateOffsets = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, Math.PI * 0.75, -Math.PI * 0.75];

  for (const offset of candidateOffsets) {
    const a = baseAngle + offset;
    const cx = playerPos.x + Math.cos(a) * 2.2;
    const cz = playerPos.z + Math.sin(a) * 2.2;
    const dCenter = Math.hypot(cx - center.x, cz - center.z);
    if (dCenter >= FIREPIT_STEER_RADIUS + 0.15) {
      return out.set(cx, center.y, cz);
    }
  }

  out.set(playerPos.x + Math.cos(baseAngle) * 2.2, center.y, playerPos.z + Math.sin(baseAngle) * 2.2);
  pushOutsideFirepit(out, center, FIREPIT_DETOUR_RADIUS);
  return out;
}

export function createCampusSquad(
  hangout: HangoutData,
  sound: SoundAPI,
  particles: ParticleAPI
): SquadAPI {
  const group = new THREE.Group();
  group.name = 'CampusSquad';

  const friends: FriendEntity[] = FRIEND_PROFILES.slice(0, hangout.seats.length).map((profile, idx) => {
    const entity = buildFriendEntity(profile, idx, hangout.seats[idx]);
    group.add(entity.group);
    return entity;
  });

  // Shared timers & queues (zero setTimeout leaks!)
  let ambientTimer = 4.2;
  let mingleCooldown = 12 + Math.random() * 4;
  let streetRotationTimer = 55 + Math.random() * 20;
  let laughTimer = 0;
  let feuerCheerTimer = 0;
  let cheersTimer = 0;
  let skitCursor = 0;
  let feuerCursor = 0;
  let cheersCursor = 0;
  let lastSpeakerIndex = -1;
  let lastSpeakerTimer = 0;
  let activeOnSpeak: ((name: string, text: string) => void) | null = null;

  const skitQueue: SkitLine[] = [];
  const pendingChat: Array<{ friendIndex: number; text: string }> = [];

  // Reusable scratch vectors
  const steerTarget = new THREE.Vector3();
  const fireBurstPos = new THREE.Vector3();
  const sparkPos = new THREE.Vector3();

  function sendFriendToStreet(friend: FriendEntity, routeIndex: number): void {
    const route = SQUAD_STREET_ROUTES[routeIndex % SQUAD_STREET_ROUTES.length];
    friend.state = 'street_roam';
    friend.streetRouteIndex = routeIndex % SQUAD_STREET_ROUTES.length;
    friend.streetDir = -1;
    friend.streetPauseTimer = 0;
    friend.streetGreetCooldown = 0;
    friend.sitBlend = 0;
    friend.waveTimer = 0;
    friend.chatTurnTimer = 0;
    const startZ = (route.minZ + route.maxZ) * 0.5 + 8;
    friend.group.position.set(route.x, route.y, startZ);
    friend.yaw = 0;
    friend.group.rotation.y = friend.yaw;
    friend.charGroup.position.set(0, 0, 0);
    friend.nameBadge.position.set(0, STAND_BADGE_Y, 0);
    friend.leftLegPivot.rotation.set(0, 0, 0);
    friend.rightLegPivot.rotation.set(0, 0, 0);
    friend.leftKneePivot.rotation.set(0, 0, 0);
    friend.rightKneePivot.rotation.set(0, 0, 0);
  }

  function getStreetNames(): string[] {
    return friends.filter((f) => f.state === 'street_roam').map((f) => f.profile.name);
  }

  function recallAll(onSpeak?: (name: string, text: string) => void): void {
    const recalled: string[] = [];
    for (const f of friends) {
      if (f.state !== 'street_roam') continue;
      recalled.push(f.profile.name);
      const dist = Math.hypot(
        f.group.position.x - hangout.center.x,
        f.group.position.z - hangout.center.z
      );
      if (dist <= 22) {
        f.state = 'walking_back';
        f.sitBlend = 0;
      } else {
        f.state = 'seated';
        f.sitBlend = 1;
        f.group.position.copy(f.seat.pos);
        f.yaw = f.seat.charYaw;
        f.group.rotation.y = f.yaw;
        f.charGroup.position.set(0, SEATED_CHAR_Y, 0);
        f.nameBadge.position.set(0, SEATED_BADGE_Y, 0);
        f.leftLegPivot.rotation.set(1.48, 0, 0);
        f.rightLegPivot.rotation.set(1.48, 0, 0);
        f.leftKneePivot.rotation.set(-1.48, 0, 0);
        f.rightKneePivot.rotation.set(-1.48, 0, 0);
      }
      f.waveTimer = 1.6;
      f.streetPauseTimer = 0;
    }
    streetRotationTimer = 60 + Math.random() * 15;
    if (recalled.length > 0 && onSpeak) {
      onSpeak(
        'Campus Squad',
        `${recalled.join(' & ')} walked back from Chemnitz street to join the Feuer circle!`
      );
    }
  }

  function speakFrom(
    friendIndex: number,
    text: string,
    onSpeak: (name: string, text: string) => void
  ): void {
    const friend = friends[friendIndex];
    if (!friend) return;
    lastSpeakerIndex = friendIndex;
    lastSpeakerTimer = 4.2;
    onSpeak(friend.profile.name, text);
  }

  function getPresentFriends(): FriendEntity[] {
    return friends.filter((f) => f.state !== 'street_roam');
  }

  function hasActiveWalker(): FriendEntity | null {
    for (const f of friends) {
      if (f.state !== 'seated' && f.state !== 'street_roam') return f;
    }
    return null;
  }

  function startFriendWalkOver(
    friend: FriendEntity,
    playerPos: THREE.Vector3,
    immediateGreet = false,
    onSpeak?: (name: string, text: string) => void
  ): void {
    chooseMingleSpot(friend, playerPos, hangout.center, friend.mingleTarget);
    friend.state = 'walking_out';
    friend.mingleTimer = MINGLE_LINGER_TIME;
    friend.waveTimer = immediateGreet ? 2.4 : 0;
    if (immediateGreet && onSpeak) {
      speakFrom(friend.index, nextFriendLine(friend, 'walk'), onSpeak);
    }
  }

  function beckonFriend(
    playerPos: THREE.Vector3,
    onSpeak: (name: string, text: string) => void
  ): void {
    if (getStreetNames().length > 0) {
      recallAll(onSpeak);
      return;
    }
    const existing = hasActiveWalker();
    if (existing) {
      if (existing.state === 'mingling') {
        existing.mingleTimer = MINGLE_LINGER_TIME;
        existing.waveTimer = 2.6;
        existing.chatTurnTimer = 3.5;
        speakFrom(existing.index, nextFriendLine(existing, 'personal'), onSpeak);
        return;
      }
      // Redirect walking friend smoothly toward Siam
      startFriendWalkOver(existing, playerPos, true, onSpeak);
      return;
    }

    const present = getPresentFriends();
    const pick = present[Math.floor(Math.random() * present.length)];
    if (!pick) return;
    startFriendWalkOver(pick, playerPos, true, onSpeak);
  }

  // Track last known player position so triggerAction('beckon') works immediately
  const lastPlayerPos = new THREE.Vector3().copy(hangout.siamSeat.standPos);

  function triggerAction(
    action: SquadAction,
    onSpeak: (name: string, text: string) => void
  ): void {
    activeOnSpeak = onSpeak;

    if (action === 'joke') {
      sound.playLaughChime();
      laughTimer = 3.2;
      skitQueue.length = 0;

      const skit = COMEDY_SKITS[skitCursor % COMEDY_SKITS.length];
      skitCursor += 1;

      const availableLines = skit.filter((entry) => friends[entry.friendIndex]?.state !== 'street_roam');
      if (availableLines.length > 0) {
        speakFrom(availableLines[0].friendIndex, availableLines[0].text, onSpeak);
        for (let i = 1; i < availableLines.length; i++) {
          skitQueue.push({
            friendIndex: availableLines[i].friendIndex,
            text: availableLines[i].text,
            delay: SKIT_LINE_SPACING,
          });
        }
      } else {
        const present = getPresentFriends();
        if (present.length > 0) {
          speakFrom(present[0].index, nextFriendLine(present[0], 'normal'), onSpeak);
        }
      }

      fireBurstPos.set(hangout.center.x, hangout.center.y + 1.4, hangout.center.z);
      particles.emitBurst(fireBurstPos, 0xfbbf24, 18, 4.4);
      ambientTimer = 8.5 + Math.random() * 2;
      return;
    }

    if (action === 'feuer') {
      hangout.stokeFeuer();
      sound.playCampfireFlare();
      feuerCheerTimer = 2.8;

      fireBurstPos.set(hangout.center.x, hangout.center.y + 0.9, hangout.center.z);
      particles.emitBurst(fireBurstPos, 0xff7b1a, 24, 5.2);
      particles.emitBurst(fireBurstPos, 0xfde047, 16, 4.0);

      const line = FEUER_REACTIONS[feuerCursor % FEUER_REACTIONS.length];
      feuerCursor += 1;
      const targetFriend =
        friends[line.friendIndex]?.state !== 'street_roam'
          ? friends[line.friendIndex]
          : getPresentFriends()[0];
      if (targetFriend) {
        speakFrom(targetFriend.index, line.text, onSpeak);
      }
      ambientTimer = 7.5 + Math.random() * 2;
      return;
    }

    if (action === 'cheers') {
      sound.playCheersClink();
      cheersTimer = 2.8;

      fireBurstPos.set(hangout.center.x, hangout.center.y + 1.85, hangout.center.z);
      particles.emitConfetti(fireBurstPos);

      const toast = CHEERS_TOASTS[cheersCursor % CHEERS_TOASTS.length];
      cheersCursor += 1;
      const targetFriend =
        friends[toast.friendIndex]?.state !== 'street_roam'
          ? friends[toast.friendIndex]
          : getPresentFriends()[0];
      if (targetFriend) {
        speakFrom(targetFriend.index, toast.text, onSpeak);
      }
      ambientTimer = 7.5 + Math.random() * 2;
      return;
    }

    if (action === 'beckon') {
      beckonFriend(lastPlayerPos, onSpeak);
      mingleCooldown = 14 + Math.random() * 2.5;
      ambientTimer = 7.5 + Math.random() * 2;
    }
  }

  function update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerInCircle: boolean,
    onSpeak: (name: string, text: string) => void
  ): void {
    const safeDt = Math.min(dt, 0.05);
    activeOnSpeak = onSpeak;
    lastPlayerPos.copy(playerPos);

    // Flush any queued individual chat interaction
    while (pendingChat.length > 0) {
      const chat = pendingChat.shift()!;
      speakFrom(chat.friendIndex, chat.text, onSpeak);
    }

    // Tick action timers
    laughTimer = Math.max(0, laughTimer - safeDt);
    feuerCheerTimer = Math.max(0, feuerCheerTimer - safeDt);
    cheersTimer = Math.max(0, cheersTimer - safeDt);
    lastSpeakerTimer = Math.max(0, lastSpeakerTimer - safeDt);
    if (lastSpeakerTimer <= 0) {
      lastSpeakerIndex = -1;
    }

    // Tick timed comedy skit queue (no setTimeout leaks!)
    if (skitQueue.length > 0) {
      skitQueue[0].delay -= safeDt;
      if (skitQueue[0].delay <= 0) {
        const next = skitQueue.shift()!;
        speakFrom(next.friendIndex, next.text, activeOnSpeak ?? onSpeak);
      }
    }

    const distPlayerToCenter = Math.hypot(
      playerPos.x - hangout.center.x,
      playerPos.z - hangout.center.z
    );

    // Ambient circle banter every 7-9.5s when Siam is close or sitting in circle
    if (skitQueue.length === 0 && (playerInCircle || distPlayerToCenter <= AMBIENT_RANGE)) {
      ambientTimer -= safeDt;
      if (ambientTimer <= 0) {
        const present = getPresentFriends();
        const speaker = present[Math.floor(Math.random() * present.length)];
        if (speaker) {
          speakFrom(speaker.index, nextFriendLine(speaker, 'normal'), onSpeak);
        }
        ambientTimer = 7 + Math.random() * 2.5;
      }
    }

    // Living stand-up / walk-over mingling every 12-16s (max 1 standing at a time)
    if (distPlayerToCenter <= MINGLE_TRIGGER_DIST && !hasActiveWalker()) {
      mingleCooldown -= safeDt;
      if (mingleCooldown <= 0) {
        const present = getPresentFriends();
        const pick = present[Math.floor(Math.random() * present.length)];
        if (pick) {
          startFriendWalkOver(pick, playerPos, false);
        }
        mingleCooldown = 12 + Math.random() * 4;
      }
    }

    // Natural street-excursion rotation when Siam is away from Campus Circle
    if (distPlayerToCenter > 30 && getStreetNames().length === 0) {
      streetRotationTimer -= safeDt;
      if (streetRotationTimer <= 0) {
        const pick = friends[Math.floor(Math.random() * friends.length)];
        if (pick && pick.state === 'seated') {
          sendFriendToStreet(pick, Math.floor(Math.random() * SQUAD_STREET_ROUTES.length));
        }
        streetRotationTimer = 55 + Math.random() * 20;
      }
    }

    // Update each friend's AI & articulated pose
    const poseLerp = 1 - Math.exp(-10 * safeDt);
    const cheerActive = feuerCheerTimer > 0;
    const toastActive = cheersTimer > 0;
    const laughActive = laughTimer > 0;

    for (const f of friends) {
      f.waveTimer = Math.max(0, f.waveTimer - safeDt);
      f.chatTurnTimer = Math.max(0, f.chatTurnTimer - safeDt);
      f.streetGreetCooldown = Math.max(0, f.streetGreetCooldown - safeDt);

      let movingSpeed = 0;

      if (f.state === 'street_roam') {
        const route = SQUAD_STREET_ROUTES[f.streetRouteIndex % SQUAD_STREET_ROUTES.length];
        const distPlayer = Math.hypot(
          playerPos.x - f.group.position.x,
          playerPos.z - f.group.position.z
        );

        if (distPlayer <= 5.2) {
          const facePlayerYaw = Math.atan2(
            -(playerPos.x - f.group.position.x),
            -(playerPos.z - f.group.position.z)
          );
          f.yaw = lerpAngle(f.yaw, facePlayerYaw, 1 - Math.exp(-7 * safeDt));
          f.group.rotation.y = f.yaw;
          f.waveTimer = Math.max(f.waveTimer, 1.2);
          f.chatTurnTimer = Math.max(f.chatTurnTimer, 1.5);
          if (f.streetGreetCooldown <= 0) {
            f.streetGreetCooldown = 14.0;
            speakFrom(f.index, nextFriendLine(f, 'street'), onSpeak);
          }
        } else if (f.streetPauseTimer > 0) {
          f.streetPauseTimer -= safeDt;
        } else {
          const speed = 1.85;
          f.group.position.x = THREE.MathUtils.lerp(f.group.position.x, route.x, 1 - Math.exp(-4 * safeDt));
          f.group.position.z += f.streetDir * speed * safeDt;
          f.group.position.y = route.y;
          movingSpeed = speed;

          if (f.group.position.z <= route.minZ) {
            f.group.position.z = route.minZ;
            f.streetDir = 1;
            f.streetPauseTimer = 2.5 + Math.random() * 1.5;
          } else if (f.group.position.z >= route.maxZ) {
            f.group.position.z = route.maxZ;
            f.streetDir = -1;
            f.streetPauseTimer = 2.5 + Math.random() * 1.5;
          }
          const targetYaw = f.streetDir < 0 ? 0 : Math.PI;
          f.yaw = lerpAngle(f.yaw, targetYaw, 1 - Math.exp(-7.5 * safeDt));
          f.group.rotation.y = f.yaw;
        }
      } else if (f.state === 'walking_out') {
        // Keep destination gently respecting current firepit safety
        pushOutsideFirepit(f.mingleTarget, hangout.center, FIREPIT_STEER_RADIUS);
        const distToGoal = Math.hypot(
          f.mingleTarget.x - f.group.position.x,
          f.mingleTarget.z - f.group.position.z
        );

        if (distToGoal <= 0.25) {
          f.state = 'mingling';
          f.mingleTimer = MINGLE_LINGER_TIME;
          f.waveTimer = 2.6;
          speakFrom(f.index, nextFriendLine(f, 'walk'), onSpeak);
        } else {
          computeSafeSteerTarget(f.group.position, f.mingleTarget, hangout.center, steerTarget);
          const dx = steerTarget.x - f.group.position.x;
          const dz = steerTarget.z - f.group.position.z;
          const d = Math.hypot(dx, dz) || 1;
          const step = Math.min(d, FRIEND_WALK_SPEED * safeDt);
          f.group.position.x += (dx / d) * step;
          f.group.position.z += (dz / d) * step;
          f.group.position.y = hangout.center.y;
          pushOutsideFirepit(f.group.position, hangout.center, Math.max(FIREPIT_SAFE_RADIUS + 0.08, 1.63));

          const targetYaw = Math.atan2(-dx, -dz);
          f.yaw = lerpAngle(f.yaw, targetYaw, 1 - Math.exp(-8.5 * safeDt));
          f.group.rotation.y = f.yaw;
          movingSpeed = step / Math.max(safeDt, 0.001);
        }
      } else if (f.state === 'mingling') {
        f.mingleTimer -= safeDt;
        const toPlayerX = playerPos.x - f.group.position.x;
        const toPlayerZ = playerPos.z - f.group.position.z;
        const facePlayerYaw = Math.atan2(-toPlayerX, -toPlayerZ);
        f.yaw = lerpAngle(f.yaw, facePlayerYaw, 1 - Math.exp(-6.5 * safeDt));
        f.group.rotation.y = f.yaw;
        pushOutsideFirepit(f.group.position, hangout.center, Math.max(FIREPIT_SAFE_RADIUS + 0.08, 1.63));

        if (f.mingleTimer <= 0) {
          f.state = 'walking_back';
        }
      } else if (f.state === 'walking_back') {
        const seatPos = f.seat.pos;
        const distToSeat = Math.hypot(
          seatPos.x - f.group.position.x,
          seatPos.z - f.group.position.z
        );

        if (distToSeat <= 0.16) {
          f.group.position.copy(seatPos);
          f.yaw = f.seat.charYaw;
          f.group.rotation.y = f.yaw;
          f.state = 'seated';
        } else {
          computeSafeSteerTarget(f.group.position, seatPos, hangout.center, steerTarget);
          const dx = steerTarget.x - f.group.position.x;
          const dz = steerTarget.z - f.group.position.z;
          const d = Math.hypot(dx, dz) || 1;
          const step = Math.min(d, FRIEND_WALK_SPEED * safeDt);
          f.group.position.x += (dx / d) * step;
          f.group.position.z += (dz / d) * step;
          f.group.position.y = hangout.center.y;
          pushOutsideFirepit(f.group.position, hangout.center, Math.max(FIREPIT_SAFE_RADIUS + 0.08, 1.63));

          const targetYaw = Math.atan2(-dx, -dz);
          f.yaw = lerpAngle(f.yaw, targetYaw, 1 - Math.exp(-8.5 * safeDt));
          f.group.rotation.y = f.yaw;
          movingSpeed = step / Math.max(safeDt, 0.001);
        }
      } else {
        // Seated smoothly at assigned bench facing inward
        f.group.position.lerp(f.seat.pos, poseLerp);
        f.yaw = lerpAngle(f.yaw, f.seat.charYaw, poseLerp);
        f.group.rotation.y = f.yaw;
      }

      // Smooth sit/stand blend
      const targetSit = f.state === 'seated' ? 1 : 0;
      f.sitBlend += (targetSit - f.sitBlend) * (1 - Math.exp(-8 * safeDt));

      // Vertical character offset & badge height
      const laughBounce = laughActive
        ? Math.abs(Math.sin(elapsed * 11 + f.idlePhase)) * 0.065
        : 0;
      const breath = Math.sin(elapsed * 1.7 + f.idlePhase) * 0.028;

      if (movingSpeed > 0.15) {
        f.walkCycle += safeDt * movingSpeed * 3.1;
      }

      const isWalking = movingSpeed > 0.25 && f.sitBlend < 0.3;
      const walkBob = isWalking ? Math.abs(Math.sin(f.walkCycle)) * 0.05 : 0;
      f.charGroup.position.y = THREE.MathUtils.lerp(walkBob, SEATED_CHAR_Y, f.sitBlend) + laughBounce;
      f.nameBadge.position.y = THREE.MathUtils.lerp(STAND_BADGE_Y, SEATED_BADGE_Y, f.sitBlend) + laughBounce;

      // Leg pose (seated vs walking vs standing)
      const stride = isWalking ? Math.sin(f.walkCycle) * 0.62 : 0;
      const leftKneeWalk = isWalking ? -Math.max(0, Math.sin(f.walkCycle + 0.5)) * 0.55 : 0;
      const rightKneeWalk = isWalking ? -Math.max(0, Math.sin(f.walkCycle + Math.PI + 0.5)) * 0.55 : 0;

      const targetLeftLegX = THREE.MathUtils.lerp(stride, 1.48, f.sitBlend);
      const targetRightLegX = THREE.MathUtils.lerp(-stride, 1.48, f.sitBlend);
      const targetLeftKneeX = THREE.MathUtils.lerp(leftKneeWalk, -1.48, f.sitBlend);
      const targetRightKneeX = THREE.MathUtils.lerp(rightKneeWalk, -1.48, f.sitBlend);

      f.leftLegPivot.rotation.x += (targetLeftLegX - f.leftLegPivot.rotation.x) * poseLerp;
      f.rightLegPivot.rotation.x += (targetRightLegX - f.rightLegPivot.rotation.x) * poseLerp;
      f.leftKneePivot.rotation.x += (targetLeftKneeX - f.leftKneePivot.rotation.x) * poseLerp;
      f.rightKneePivot.rotation.x += (targetRightKneeX - f.rightKneePivot.rotation.x) * poseLerp;

      // Torso breathing / laughing nod
      const onStreet = f.state === 'street_roam';
      const activeCheer = cheerActive && !onStreet;
      const activeToast = toastActive && !onStreet;
      const activeLaugh = laughActive && !onStreet;
      const torsoPitch = activeLaugh
        ? 0.12 + Math.sin(elapsed * 14 + f.idlePhase) * 0.1
        : isWalking
          ? -0.06
          : -0.06 - breath;
      const torsoRoll = activeLaugh
        ? Math.sin(elapsed * 9 + f.idlePhase) * 0.055
        : Math.sin(elapsed * 0.9 + f.idlePhase) * 0.018;
      f.torsoPivot.rotation.x += (torsoPitch - f.torsoPivot.rotation.x) * poseLerp;
      f.torsoPivot.rotation.z += (torsoRoll - f.torsoPivot.rotation.z) * poseLerp;

      // Arm animation priority: cheers toast > feuer cheer > wave > walking swing > warming hands at firepit
      let lArmX = 0.6 + Math.sin(elapsed * 1.45 + f.idlePhase) * 0.08;
      let lArmZ = 0.08 + Math.sin(elapsed * 1.1 + f.idlePhase) * 0.03;
      let lForeX = 0.52;
      let rArmX = 0.6 + Math.sin(elapsed * 1.45 + f.idlePhase + 0.5) * 0.08;
      let rArmZ = -0.08 - Math.sin(elapsed * 1.1 + f.idlePhase) * 0.03;
      let rForeX = 0.52;

      if (f.sitBlend < 0.35 && isWalking) {
        lArmX = -stride * 0.65;
        rArmX = stride * 0.65;
        lArmZ = -0.06;
        rArmZ = 0.06;
        lForeX = Math.max(0.1, -stride * 0.35);
        rForeX = Math.max(0.1, stride * 0.35);
      } else if (f.sitBlend < 0.35 && (f.state === 'mingling' || f.state === 'street_roam')) {
        lArmX = 0.08;
        rArmX = 0.08;
        lArmZ = -0.08;
        rArmZ = 0.08;
        lForeX = 0.12;
        rForeX = 0.12;
      }

      if (activeLaugh && !activeCheer && !activeToast && f.sitBlend > 0.5) {
        // Slap-knee / hearty laugh sway
        lArmX = 0.85 + Math.sin(elapsed * 13 + f.idlePhase) * 0.14;
        rArmX = 0.85 + Math.cos(elapsed * 13 + f.idlePhase) * 0.14;
        lForeX = 0.65;
        rForeX = 0.65;
      }

      if (f.waveTimer > 0) {
        rArmX = 0.45;
        rArmZ = 2.45 + Math.sin(elapsed * 13 + f.idlePhase) * 0.36;
        rForeX = 0.18;
      }

      if (activeToast) {
        // Synchronized right-arm cheers toast!
        rArmX = 1.95 + Math.sin(elapsed * 6.5 + f.idlePhase * 0.3) * 0.14;
        rArmZ = 0.22;
        rForeX = 0.35;
      }

      if (activeCheer) {
        // Both arms raised cheering "FEUER FREI!!"
        const pump = Math.sin(elapsed * 14 + f.idlePhase) * 0.24;
        lArmX = 2.55 + pump;
        lArmZ = -0.35;
        lForeX = 0.22;
        rArmX = 2.55 - pump;
        rArmZ = 0.35;
        rForeX = 0.22;
      }

      f.leftArmPivot.rotation.x += (lArmX - f.leftArmPivot.rotation.x) * poseLerp;
      f.leftArmPivot.rotation.z += (lArmZ - f.leftArmPivot.rotation.z) * poseLerp;
      f.leftForearmPivot.rotation.x += (lForeX - f.leftForearmPivot.rotation.x) * poseLerp;
      f.rightArmPivot.rotation.x += (rArmX - f.rightArmPivot.rotation.x) * poseLerp;
      f.rightArmPivot.rotation.z += (rArmZ - f.rightArmPivot.rotation.z) * poseLerp;
      f.rightForearmPivot.rotation.x += (rForeX - f.rightForearmPivot.rotation.x) * poseLerp;

      // Head look-at: speaker > nearby Siam > gentle idle scan
      let targetHeadYaw = Math.sin(elapsed * 0.65 + f.idlePhase) * 0.18;
      let targetHeadPitch = laughActive
        ? 0.18 + Math.sin(elapsed * 16 + f.idlePhase) * 0.14
        : Math.sin(elapsed * 1.15 + f.idlePhase) * 0.05;

      const distToPlayer = Math.hypot(
        playerPos.x - f.group.position.x,
        playerPos.z - f.group.position.z
      );

      let lookTargetX: number | null = null;
      let lookTargetZ: number | null = null;

      if (f.chatTurnTimer > 0 || f.state === 'mingling' || (playerInCircle && lastSpeakerIndex === -1)) {
        lookTargetX = playerPos.x;
        lookTargetZ = playerPos.z;
      } else if (lastSpeakerIndex >= 0 && lastSpeakerIndex !== f.index && friends[lastSpeakerIndex]) {
        const sp = friends[lastSpeakerIndex].group.position;
        lookTargetX = sp.x;
        lookTargetZ = sp.z;
      } else if (distToPlayer < 12) {
        lookTargetX = playerPos.x;
        lookTargetZ = playerPos.z;
      }

      if (lookTargetX !== null && lookTargetZ !== null) {
        const worldLookYaw = Math.atan2(
          -(lookTargetX - f.group.position.x),
          -(lookTargetZ - f.group.position.z)
        );
        const relYaw = wrapAngle(worldLookYaw - f.yaw);
        targetHeadYaw = THREE.MathUtils.clamp(relYaw, -0.78, 0.78);
      }

      if (activeCheer) {
        targetHeadPitch = 0.22;
      }

      f.headPivot.rotation.y += (targetHeadYaw - f.headPivot.rotation.y) * (1 - Math.exp(-6 * safeDt));
      f.headPivot.rotation.x += (targetHeadPitch - f.headPivot.rotation.x) * (1 - Math.exp(-7 * safeDt));
    }
  }

  function getInteractable(
    playerPos: THREE.Vector3,
    sittingInCircle: boolean
  ): Interactable | null {
    if (!sittingInCircle) {
      const distSeat = Math.hypot(
        playerPos.x - hangout.siamSeat.pos.x,
        playerPos.z - hangout.siamSeat.pos.z
      );
      const distCenter = Math.hypot(
        playerPos.x - hangout.center.x,
        playerPos.z - hangout.center.z
      );
      if (distSeat <= 3.6 || distCenter <= 4.4) {
        return {
          id: 'squad-sit',
          label: 'Sit in Circle with Squad (Foyez, Jami & Co.)',
          position: hangout.siamSeat.pos,
          radius: 4.4,
          active: true,
          onInteract: () => {},
        };
      }
    }

    // Check individual friend chat interaction (anywhere for street_roam friends, or near circle)
    let closest: FriendEntity | null = null;
    let closestDist = 3.8;
    for (const f of friends) {
      const d = Math.hypot(playerPos.x - f.group.position.x, playerPos.z - f.group.position.z);
      if (d <= closestDist) {
        closestDist = d;
        closest = f;
      }
    }

    if (closest) {
      const friend = closest;
      return {
        id: `squad-chat-${friend.profile.name.toLowerCase()}`,
        label: `Chat with ${friend.profile.name}`,
        position: friend.group.position.clone(),
        radius: 3.8,
        active: true,
        onInteract: () => {
          friend.waveTimer = 2.4;
          friend.chatTurnTimer = 4.0;
          if (friend.state === 'mingling') {
            friend.mingleTimer = Math.max(friend.mingleTimer, 3.8);
          }
          const line =
            friend.state === 'street_roam'
              ? nextFriendLine(friend, 'street')
              : friend.state === 'mingling'
                ? nextFriendLine(friend, 'personal')
                : nextFriendLine(friend, 'normal');
          pendingChat.push({ friendIndex: friend.index, text: line });
          sparkPos.set(friend.group.position.x, friend.group.position.y + 1.9, friend.group.position.z);
          particles.emitBurst(sparkPos, 0xfde047, 8, 2.8);
        },
      };
    }

    return null;
  }

  function reset(): void {
    skitQueue.length = 0;
    pendingChat.length = 0;
    ambientTimer = 4.2;
    mingleCooldown = 12 + Math.random() * 4;
    streetRotationTimer = 55 + Math.random() * 20;
    laughTimer = 0;
    feuerCheerTimer = 0;
    cheersTimer = 0;
    lastSpeakerIndex = -1;
    lastSpeakerTimer = 0;

    for (const f of friends) {
      f.state = 'seated';
      f.sitBlend = 1;
      f.mingleTimer = 0;
      f.waveTimer = 0;
      f.chatTurnTimer = 0;
      f.streetPauseTimer = 0;
      f.streetGreetCooldown = 0;
      f.walkCycle = f.index * 1.1;
      f.group.position.copy(f.seat.pos);
      f.yaw = f.seat.charYaw;
      f.group.rotation.y = f.yaw;
      f.charGroup.position.set(0, SEATED_CHAR_Y, 0);
      f.nameBadge.position.set(0, SEATED_BADGE_Y, 0);
      f.torsoPivot.rotation.set(-0.06, 0, 0);
      f.headPivot.rotation.set(0, 0, 0);
      f.leftLegPivot.rotation.set(1.48, 0, 0);
      f.rightLegPivot.rotation.set(1.48, 0, 0);
      f.leftKneePivot.rotation.set(-1.48, 0, 0);
      f.rightKneePivot.rotation.set(-1.48, 0, 0);
      f.leftArmPivot.rotation.set(0.6, 0, 0.08);
      f.rightArmPivot.rotation.set(0.6, 0, -0.08);
      f.leftForearmPivot.rotation.set(0.52, 0, 0);
      f.rightForearmPivot.rotation.set(0.52, 0, 0);
    }

    // Physically send Foyez out for his flatmate ALDI/Allende-Str. grocery stroll on reset!
    if (friends[0]) {
      sendFriendToStreet(friends[0], 0);
    }
  }

  // Send Foyez out onto ALDI/Allende-Str. sidewalk immediately at boot!
  if (friends[0]) {
    sendFriendToStreet(friends[0], 0);
  }

  return {
    group,
    update,
    getInteractable,
    triggerAction,
    recallAll,
    getStreetNames,
    reset,
  };
}
