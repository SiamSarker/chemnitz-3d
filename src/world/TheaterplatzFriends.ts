import * as THREE from 'three';
import type {
  FriendAnchor,
  Interactable,
  ParticleAPI,
  ReunionAPI,
  ReunionFormation,
  SoundAPI,
  TheaterplatzData,
} from '../types';
import { createNameBadgeTexture } from '../utils/textures';

type FriendActivity = 'teach' | 'tech' | 'music' | 'camera' | 'coffee' | 'chat' | 'couple';
type FriendGender = 'male' | 'female';
type MingleState = 'seated' | 'walking_out' | 'mingling' | 'walking_back';
type RoamState = 'walking' | 'chatting_friend' | 'chatting_player' | 'stroll_pause';
type FriendStyle =
  | 'anas'
  | 'sooha'
  | 'jannatul'
  | 'aurpy'
  | 'rajeet'
  | 'shakil'
  | 'swapnil'
  | 'jobayer'
  | 'mahi'
  | 'mizan';

export interface CrewBioEntry {
  name: string;
  location: string;
  fact: string;
}

export const REUNION_CREW_BIOS: CrewBioEntry[] = [
  {
    name: 'Siam',
    location: 'Chemnitz • TU Chemnitz',
    fact: 'From Cumilla to UIU CSE (Dhaka) to 3.5 yrs as a Backend Dev at Bit Mascot — now M.Sc. Automotive Software Engineering at TU Chemnitz! Living on the 5th floor (no elevator!) with flatmate Foyez, learning DaF A1 German, and bringing the whole crew together.',
  },
  {
    name: 'Anas',
    location: 'Married to Sooha',
    fact: 'Classic professor energy who used to teach everyone in class — still loves cracking jokes, having fun, and telling stories about Siam.',
  },
  {
    name: 'Sooha',
    location: 'Married to Anas',
    fact: 'The warm heart of the crew who checks on everyone’s well-being, keeps everyone fed, and gently balances Anas’s professor mode.',
  },
  {
    name: 'Jannatul',
    location: 'Uni Squad',
    fact: 'Sharp, witty friend who remembers every chaotic Bangladesh uni story and teams up with Sooha & Aurpy for the best banter.',
  },
  {
    name: 'Aurpy',
    location: 'USA',
    fact: 'Married with a child in America, Swapnil’s housemate right now, and the group’s social-media & Snapchat queen sending snaps nonstop.',
  },
  {
    name: 'Rajeet',
    location: 'Tech Guy',
    fact: 'Deep into tech, gadgets, and setups — spends hours tinkering, debugging life, and rescuing everyone’s devices.',
  },
  {
    name: 'Shakil',
    location: 'USA',
    fact: 'Living in America, goes out on spontaneous hangouts with Jobayer, and used to talk for hours with Mahi back in Bangladesh.',
  },
  {
    name: 'Swapnil',
    location: 'USA',
    fact: 'Currently living with Aurpy and her family in America — ultra-chill music guy who stays relaxed no matter what.',
  },
  {
    name: 'Jobayer',
    location: 'USA',
    fact: 'Recently moved from Bangladesh to America — super chill vibe, adjusting to US life, and goes out hanging with Shakil.',
  },
  {
    name: 'Mahi',
    location: 'Uni Squad',
    fact: 'Warm, funny close friend of Shakil from Bangladesh days — checks in sweetly, then occasionally disappears before popping back up!',
  },
  {
    name: 'Mizan',
    location: 'Bangladesh',
    fact: 'Still back home in Bangladesh, recently married, super normal and down-to-earth — and quietly quite rich.',
  },
];

interface FriendProfile {
  name: string;
  bio: string;
  gender: FriendGender;
  style: FriendStyle;
  defaultActivity: FriendActivity;
  primaryHex: number;
  secondaryHex: number;
  accentHex: number;
  skinHex: number;
  hairHex: number;
  pantsHex: number;
  shoeHex: number;
  isFuller?: boolean;
  lines: string[];
  chatLines: string[];
}

interface SkitEntry {
  friendIndex: number;
  text: string;
  delay: number;
  sparkle?: boolean;
}

interface FriendEntity {
  index: number;
  profile: FriendProfile;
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
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  targetYaw: number;
  yaw: number;
  activity: FriendActivity;
  anchorSeated: boolean;
  seatPos: THREE.Vector3;
  seatYaw: number;
  mingleState: MingleState;
  mingleTimer: number;
  roamState: RoamState;
  roamTimer: number;
  chatPartnerIndex: number;
  mingleGroupId: number;
  playerGreetCooldown: number;
  pairListenCooldown: number;
  waypoints: THREE.Vector3[];
  moving: boolean;
  walkCycle: number;
  idlePhase: number;
  waveTimer: number;
  talkTimer: number;
  turnTimer: number;
  turnTargetYaw: number;
  lineCursor: number;
  chatCursor: number;
  streetLineCursor: number;
  onStreet: boolean;
  streetRouteIndex: number;
  streetDir: 1 | -1;
  streetPauseTimer: number;
  streetGreetCooldown: number;
}

interface StreetRoute {
  x: number;
  minZ: number;
  maxZ: number;
  y: number;
  label: string;
}

const STREET_ROUTES: StreetRoute[] = [
  { x: 10.4, minZ: -136, maxZ: -84, y: 0.16, label: 'Kiosk East sidewalk' },
  { x: -10.6, minZ: -224, maxZ: -182, y: 0.16, label: 'Der Nischel West sidewalk' },
  { x: 10.4, minZ: -260, maxZ: -212, y: 0.16, label: 'Roter Turm East sidewalk' },
];

const STREET_LINES_BY_STYLE: Record<FriendStyle, string[]> = {
  anas: [
    'Mahlzeit Siam! Checking out the Chemnitz boulevard — wait, you REALLY climb five floors with no elevator every day?!',
    'From UIU lecture halls to German tram stops — class dismissed for now, heading back to Theaterplatz soon!',
  ],
  sooha: [
    'Hi Siam! Walking past the shops to grab warm drinks — tell me honestly, did you eat properly today?',
    'This street is so calm and clean! Come back to Theaterplatz whenever you’re ready for hot cha!',
  ],
  jannatul: [
    'Hey Siam! Checking out the boulevard architecture — feels way calmer than Dhaka rush hour!',
    'Catching a quick stroll before heading back to Sooha and Aurpy at Theaterplatz!',
  ],
  aurpy: [
    'Siam!! Stand right there by Der Nischel — I need a quick Snap for my USA story! People won’t believe we’re all here!',
    'Snapping Chemnitz landmarks nonstop! Heading back to Theaterplatz soon — hit Recall whenever you want a group shot!',
  ],
  rajeet: [
    'Yo Siam! Testing Chemnitz mobile signal near the Kiosk and grabbing an espresso — Bit Mascot flashbacks!',
    'Checking battery thermals on this German winter walk! Hit Recall at Theaterplatz when you want all ten of us together!',
  ],
  shakil: [
    'Bro! Scouting Döner spots along the boulevard — way easier to pick a spot here than my weekend plans with Jobayer!',
    'Na, Siam? Loving the Chemnitz vibe! Let’s catch up back at Theaterplatz!',
  ],
  swapnil: [
    'Easy bro! Just soaking in the quiet street and humming a few chords on the walk.',
    'Super chill boulevard you picked, Siam — see you back by the Opernhaus fountain!',
  ],
  jobayer: [
    'Hey Siam! Still getting used to quiet Western sidewalks after leaving Bangladesh — really peaceful here!',
    'Taking a quick photo stroll before heading back to Shakil and the crew at Theaterplatz!',
  ],
  mahi: [
    'Surprise! No I didn’t disappear — I was just taking a walk down the Chemnitz boulevard!',
    'Hey Siam! Let’s head back to the fountain before Shakil thinks I vanished from the chat again!',
  ],
  mizan: [
    'Siam bro! Exploring Chemnitz streets — clean sidewalks, zero Dhaka honking, very nice!',
    'I’ll scout the best pastry shop on the way back to Theaterplatz — my treat!',
  ],
};

const FOUNTAIN_X = -62;
const FOUNTAIN_Z = -327;
const FOUNTAIN_SAFE_RADIUS = 2.95;
const FOUNTAIN_STEER_RADIUS = 3.55;
const FOUNTAIN_DETOUR_RADIUS = 4.05;

// Long Two-Sided Dining Table clearance box (centered at x = -62.0, z = -320.2)
const TABLE_MIN_X = -68.0;
const TABLE_MAX_X = -56.0;
const TABLE_MIN_Z = -321.1;
const TABLE_MAX_Z = -319.3;
const TABLE_CENTER_Z = (TABLE_MIN_Z + TABLE_MAX_Z) * 0.5; // -320.2
const NORTH_CLEAR_Z = -322.5;
const SOUTH_CLEAR_Z = -317.8;
const WEST_CLEAR_X = -69.2;
const EAST_CLEAR_X = -54.8;

const WALK_SPEED = 5.2;
const ROAM_WALK_SPEED = 2.05;
const INTERACT_RADIUS = 3.6;
const TABLE_INTERACT_RADIUS = 3.8;
const SKIT_SPACING = 2.4;
const BADGE_Y = 2.08;
const SEATED_BADGE_Y = 1.84;
const BADGE_SCALE_X = 1.05;
const BADGE_SCALE_Y = 0.23;
const MAX_CAFE_MINGLERS = 3;

// Exact order matching Theaterplatz.ts friendSpots[0..9]:
// [Anas, Sooha, Jannatul, Aurpy, Rajeet, Shakil, Swapnil, Jobayer, Mahi, Mizan]
const FRIEND_PROFILES: FriendProfile[] = [
  {
    name: 'Anas',
    bio: REUNION_CREW_BIOS[1].fact,
    gender: 'male',
    style: 'anas',
    defaultActivity: 'teach',
    primaryHex: 0x8a7e53, // warm camel-olive blazer
    secondaryHex: 0x262b33, // dark charcoal shirt
    accentHex: 0x5c5337,
    skinHex: 0xc88d64,
    hairHex: 0x17161c,
    pantsHex: 0x272c36,
    shoeHex: 0x3b2a1e,
    lines: [
      'People think professor mode means strict rules, but half my lectures back in Bangladesh ended in everyone laughing.',
      'Ask me anything about Siam! I still remember his legendary exam-night pep talks and last-minute canteen dashes.',
      'Notice the symmetry of the Opernhaus portico — okay fine, Sooha says no grading until after hot cha!',
      'In Bangladesh you couldn’t walk five steps without running into a friend. Look at us recreating that right here!',
      'Even on vacation I bring a backup clipboard — mostly to keep track of who owes singara now.',
    ],
    chatLines: [
      'Siam bro! Want me to tell the crew about your iconic Bangladesh uni moments? Ten out of ten memories!',
      'Still can’t believe you went from Bit Mascot backend APIs to climbing 5 floors with no elevator in Chemnitz!',
      'Funny how we started in noisy Bangladesh classrooms and now we’re all laughing in Chemnitz.',
      'Relax, bro — zero surprise quizzes today! Though Sooha is definitely checking if you’ve eaten.',
      'Teaching this bunch was easy; getting everyone in the same time zone was the real final exam!',
    ],
  },
  {
    name: 'Sooha',
    bio: REUNION_CREW_BIOS[2].fact,
    gender: 'female',
    style: 'sooha',
    defaultActivity: 'couple',
    primaryHex: 0xdcaeb3, // stylish soft rose coat
    secondaryHex: 0xf5ece8, // cream inner coat & trim
    accentHex: 0xd4a373, // warm gold pendant/scarf accent
    skinHex: 0xd29c74,
    hairHex: 0x1a1518,
    pantsHex: 0x302f38,
    shoeHex: 0x4b2e36,
    lines: [
      'Alright quick check-in: has everyone eaten, slept properly, and drunk enough water today? Yes, I keep tabs on all of you!',
      'Yes, I married the fun professor — and yes, I confiscate his clipboard whenever he tries to lecture on vacation.',
      'Mahi pops in sweetly then vanishes for a week, so whenever she replies I screenshot it for proof!',
      'Life abroad gets quiet, which is why I miss the chaotic warmth of our Bangladesh evenings so much.',
      'Seeing Aurpy, Shakil, Swapnil, Jobayer, and Mizan together in one square makes my heart so full.',
    ],
    chatLines: [
      'Siam! First tell me honestly — are you eating well in Germany and not surviving only on ramen and coffee?',
      'Foyez told us you batch-cook like a pro and still tackle DaF A1 German — proud of you, honestly!',
      'So glad you built this place! Way better than chasing replies across three different time zones.',
      'Ask Anas about you and he’ll turn a two-minute story into a full heartwarming lecture!',
      'Take care of yourself, okay? Everyone here genuinely loves catching up with you.',
    ],
  },
  {
    name: 'Jannatul',
    bio: REUNION_CREW_BIOS[3].fact,
    gender: 'female',
    style: 'jannatul',
    defaultActivity: 'coffee',
    primaryHex: 0x155e75, // teal tailored blazer
    secondaryHex: 0x1e3a5f, // navy undershirt/lapels
    accentHex: 0xf5d0c5, // cozy blush-cream scarf
    skinHex: 0xcf966f,
    hairHex: 0x171418,
    pantsHex: 0x1e293b,
    shoeHex: 0x2c3e50,
    lines: [
      'I swear my notebook holds every chaotic story from our Bangladesh bachelor days — rainy rooftops, canteen tea, all of it.',
      'Team Sooha forever! Somebody has to keep everyone organized while Anas cracks professor jokes.',
      'Between Aurpy sending 40 snaps a day and Shakil debating US plans, our group chat never sleeps.',
      'Who else remembers surviving 8 AM Bangladesh lectures solely on singara and borrowed notes?',
      'Look at this European square — peaceful, crisp air, zero traffic jams, and the best squad around.',
    ],
    chatLines: [
      'Siam, this square is gorgeous! Feels like a calm break from all the crazy schedules lately.',
      'How are you liking life outside Bangladesh compared to our loud, lovable Dhaka days?',
      'Don’t let Aurpy catch you blinking — that snap will live on the group chat forever!',
      'Tell everyone to hold still when Jobayer counts to three — we need one clean postcard shot!',
    ],
  },
  {
    name: 'Aurpy',
    bio: REUNION_CREW_BIOS[4].fact,
    gender: 'female',
    style: 'aurpy',
    defaultActivity: 'chat',
    primaryHex: 0x7f1d45, // stylish burgundy/plum coat
    secondaryHex: 0x4c1229,
    accentHex: 0xd4a373, // tan/gold crossbody bag
    skinHex: 0xcf956c,
    hairHex: 0x19151a,
    pantsHex: 0x262933,
    shoeHex: 0x3b1b29,
    lines: [
      'Hold still everyone — Snapchat streak won’t maintain itself! Smile for a quick Theaterplatz snap!',
      'Living in America with a married life and a little one keeps me busy, so Swapnil living with us makes the house way funnier!',
      'I send so many pictures and snaps from the USA just so nobody feels far away from Bangladesh.',
      'America is clean and organized, sure, but I still miss spontaneous evening adda and street food back home.',
      'If my baby wakes up during another acoustic guitar session from Swapnil, he’s officially on lullaby duty!',
    ],
    chatLines: [
      'Siam! Wait, stand right there — I need a snap of the Chemnitz host to blast on my social media!',
      'Honestly, US life feels fast and quiet sometimes, so hanging out like our Bangladesh days feels amazing.',
      'Swapnil stays so chill at our house even while I’m chasing my kid and spamming photos!',
      'Cute city you picked, bro — way cozier than rushing between American grocery runs!',
    ],
  },
  {
    name: 'Rajeet',
    bio: REUNION_CREW_BIOS[5].fact,
    gender: 'male',
    style: 'rajeet',
    defaultActivity: 'tech',
    primaryHex: 0x1f2937, // dark tech hoodie
    secondaryHex: 0x374151,
    accentHex: 0x38bdf8, // cyan tech trim
    skinHex: 0xc48860,
    hairHex: 0x15151a,
    pantsHex: 0x1f242e,
    shoeHex: 0x2d3748,
    isFuller: true,
    lines: [
      'Spend half my life knee-deep in tech, specs, and setups — and the other half fixing everyone’s phone storage.',
      'Running diagnostics on Chemnitz Wi-Fi... latency is decent, cha levels critically low.',
      'Don’t mind the open laptop, bro — just tweaking one tiny thing before Aurpy posts another 20 snaps.',
      'Remember Bangladesh uni project night? Four laptops, one extension cord, zero sleep, pure legendary chaos.',
      'Mizan stays humble and chill back in Bangladesh, meanwhile I’m trying to convince him to upgrade his home router!',
    ],
    chatLines: [
      'Yo Siam! Ask me about any gadget, laptop, or app — tech talk is my natural habitat.',
      'From UIU CSE labs to Bit Mascot backend deploys to TU Chemnitz Automotive Software — solid upgrade path, bro!',
      'Crazy to think we went from borrowing pendrives in Bangladesh labs to meeting in 3D Chemnitz!',
      'Need an app that pings Mahi whenever she disappears from the chat? Give me ten minutes!',
      'Comfort fit hoodie, clean laptop thermals, full squad online — zero bugs detected today!',
    ],
  },
  {
    name: 'Shakil',
    bio: REUNION_CREW_BIOS[6].fact,
    gender: 'male',
    style: 'shakil',
    defaultActivity: 'coffee',
    primaryHex: 0x047857, // sporty emerald jacket
    secondaryHex: 0x1f2937, // charcoal panels
    accentHex: 0xf1f5f9, // crisp white cap emblem & sleeve
    skinHex: 0xbf8259,
    hairHex: 0x16161b,
    pantsHex: 0x252b36,
    shoeHex: 0x0f3d2e,
    lines: [
      'Life in America moves fast, so whenever Jobayer and I are free we debate heading out for coffee, food, or a random drive.',
      'Back in Bangladesh Mahi and I could talk for hours about absolutely nothing — honestly those were peak days.',
      'US iced coffee is basically flavored ice cubes! Nothing hits like warm roadside cha back home.',
      'Baseball cap stays on even in Europe. Gotta represent the USA crew properly!',
      'Wait, if Jobayer actually agrees on a hangout spot without rescheduling, somebody mark the calendar!',
    ],
    chatLines: [
      'Siam bro! How are you feeling living abroad? In the USA the streets are quiet, so I really miss Bangladesh energy.',
      'Jobayer just got here recently, so we’re always trying to plan random outings together.',
      'Whenever Mahi pops back into the chat after disappearing, we pick right up like zero time passed!',
      'Crossed oceans and time zones for this adda — totally worth it, bro!',
    ],
  },
  {
    name: 'Swapnil',
    bio: REUNION_CREW_BIOS[7].fact,
    gender: 'male',
    style: 'swapnil',
    defaultActivity: 'music',
    primaryHex: 0xc28538, // trendy ochre/tan jacket
    secondaryHex: 0x7c5320,
    accentHex: 0xfef3c7,
    skinHex: 0xc68a62,
    hairHex: 0x191512,
    pantsHex: 0x272d38,
    shoeHex: 0x452f1c,
    lines: [
      'Living with Aurpy and her family in America right now — noisy in the best way, lots of baby laughs and snaps!',
      'No stress, no rush. Give me a guitar, a chill playlist, and good company and I’m totally set.',
      'In the USA everything runs by schedule, so I just stay relaxed and keep the music playing.',
      'One strum here and suddenly we’re all sitting on the Bangladesh campus steps singing off-key.',
      'Mizan, stop tapping your foot off-beat or I’m putting you on permanent tambourine duty!',
    ],
    chatLines: [
      'Siam, bro! Just take it easy and soak this in — the golden light here matches an acoustic chorus.',
      'America feels pretty calm and spacious, though nothing beats a rainy evening in Bangladesh with friends.',
      'Living at Aurpy’s place keeps life fun — I play soft chords while she’s sending snaps to everyone!',
      'After the group photo we owe everyone an unplugged Theaterplatz jam session!',
    ],
  },
  {
    name: 'Jobayer',
    bio: REUNION_CREW_BIOS[8].fact,
    gender: 'male',
    style: 'jobayer',
    defaultActivity: 'camera',
    primaryHex: 0x1e3a8a, // navy casual bomber jacket
    secondaryHex: 0x172554,
    accentHex: 0x94a3b8,
    skinHex: 0xc2865d,
    hairHex: 0x15151b,
    pantsHex: 0x242a34,
    shoeHex: 0x1e293b,
    lines: [
      'Left Bangladesh recently and still adjusting to America — super wide roads, quiet nights, way less honking!',
      'Staying chill about the transition. Going out with Shakil definitely makes US weekends way more fun.',
      'Should Shakil and I grab dinner tonight or just go on a random road drive? Classic weekend dilemma.',
      'Nobody blink! The golden light hitting Opernhaus Chemnitz right now is pure cinema.',
      'Back home we complained about Dhaka traffic — funny how I actually miss that noise a little now!',
    ],
    chatLines: [
      'Siam bro! Feels great catching up — leaving Bangladesh recently made me appreciate moments like this twice as much.',
      'How do you feel living abroad? In the USA it’s peaceful and bright, just misses that spontaneous friend drop-in vibe.',
      'Shakil keeps pitching weekend plans, so we’re definitely turning one of them into a real outing soon!',
      'Hit Photo Mode whenever you’re ready — I already dialed in the Opernhaus framing!',
    ],
  },
  {
    name: 'Mahi',
    bio: REUNION_CREW_BIOS[9].fact,
    gender: 'female',
    style: 'mahi',
    defaultActivity: 'chat',
    primaryHex: 0xd98aa0, // warm pastel lavender-coral sweater-coat
    secondaryHex: 0xe8a598, // soft coral knit accent
    accentHex: 0xfef2f2,
    skinHex: 0xd19870,
    hairHex: 0x191518,
    pantsHex: 0x312e3d,
    shoeHex: 0x5c374c,
    lines: [
      'Hi everyone, yes I’m alive! I check in, vanish mysteriously for a bit, and then appear right when the tea gets good.',
      'Shakil and I used to talk nonstop back in Bangladesh — best uni memories ever, hands down.',
      'Who else misses racing to the uni canteen between labs just to claim the corner table?',
      'Sooha always checks if I’m okay when I go quiet. Honestly, best caretaker in the squad!',
      'Can we pause time right here? Every single one of us laughing in the same square feels surreal!',
    ],
    chatLines: [
      'Siam! I promise I won’t disappear right after this chat — this 3D Chemnitz reunion is too good to leave!',
      'Funny how noisy, crowded Bangladesh felt tiring back then, and now it’s the warmest memory we all share.',
      'Ask Shakil how many hours we used to talk back home — we basically kept the telecom network busy!',
      'Promise me we’re doing a group wave in front of the Opernhaus steps before sunset!',
    ],
  },
  {
    name: 'Mizan',
    bio: REUNION_CREW_BIOS[10].fact,
    gender: 'male',
    style: 'mizan',
    defaultActivity: 'chat',
    primaryHex: 0x1f4d3a, // relaxed dark forest jacket
    secondaryHex: 0x2c353d, // charcoal collar & trim
    accentHex: 0xa7f3d0,
    skinHex: 0xc1835a,
    hairHex: 0x16161b,
    pantsHex: 0x232832,
    shoeHex: 0x1e3026,
    lines: [
      'Still holding down the fort back in Bangladesh! Got married recently and life’s been super normal and peaceful.',
      'No flexing here, bro — regular guy, simple tea, happy married life... okay maybe I can cover the singaras.',
      'You US & Europe folks complain about missing traffic horns until you visit Dhaka on a rainy evening!',
      'We used to debate life over half a cup of canteen cha in Bangladesh — now look at us in Chemnitz!',
      'If anyone calls this a short meet-up, I’m buying everyone’s return cha just to keep you here longer.',
    ],
    chatLines: [
      'Siam bro! Still in Bangladesh representing the home crew — married life is treating me well!',
      'Just tell me whenever you visit home again; I’m keeping it low-key, normal, and treating the whole squad!',
      'You guys abroad feel the quiet streets; back home it’s loud, chaotic, and somehow still feels like home.',
      'Swapnil’s chill guitar + Anas’s Siam stories + Rajeet’s tech talk = peak reunion pack!',
    ],
  },
];

// 7 varied, warm, hilarious timed English comedy skits (2.4s spacing)
const COMEDY_SKITS: Array<Array<{ friendIndex: number; text: string }>> = [
  // Skit 1: Aurpy's social-media Snaps, baby, and chill housemate Swapnil in America
  [
    {
      friendIndex: 3,
      text: 'Okay everybody freeze — quick Snap for the story! Living in the USA with a baby keeps me running, so I document everything!',
    },
    {
      friendIndex: 6,
      text: 'Can confirm — I live with Aurpy and her family now, and I’ve accidentally appeared in at least nine Snap streaks before breakfast.',
    },
    {
      friendIndex: 3,
      text: 'Hey, you’re super chill with that guitar, Swapnil! You basically provide the background music for my whole feed!',
    },
    {
      friendIndex: 2,
      text: 'Honestly the funniest roommate combo in America right now!',
    },
  ],
  // Skit 2: Shakil & Jobayer planning a US outing while Mahi pops back up after disappearing
  [
    {
      friendIndex: 5,
      text: 'Jobayer, real talk — are we actually going out this weekend in the USA or are we going to debate plans until Sunday night?',
    },
    {
      friendIndex: 7,
      text: 'Bro I just left Bangladesh recently, give me a second to enjoy not sitting in traffic! Maybe a chill drive and good food?',
    },
    {
      friendIndex: 8,
      text: 'Hey guys! Sorry I vanished again for a bit — did I just hear food and hangout plans without inviting me?!',
    },
    {
      friendIndex: 5,
      text: 'Ladies and gentlemen, Mahi has returned to the chat! Instant flashback to our four-hour Bangladesh talks!',
    },
  ],
  // Skit 3: Anas sharing Siam's uni lore while Sooha runs a full well-being check on everyone
  [
    {
      friendIndex: 0,
      text: 'You know, anyone who wants the real lore on Siam back in Bangladesh should just ask me — professor’s memory never forgets!',
    },
    {
      friendIndex: 1,
      text: 'Before storytime starts: everyone slept enough? Eaten properly? Drinking water? Yes, I am checking on all ten of you!',
    },
    {
      friendIndex: 0,
      text: 'See? I bring the jokes and Siam stories, and Sooha makes sure nobody skips lunch. Balanced team!',
    },
  ],
  // Skit 4: Newlywed Mizan in Bangladesh (normal & quietly rich) while Rajeet pitches tech gear
  [
    {
      friendIndex: 4,
      text: 'Yo Mizan, congrats on getting married in Bangladesh! Since you’re living well, ready to upgrade to a ridiculous smart-home setup?',
    },
    {
      friendIndex: 9,
      text: 'Haha chill Rajeet, I’m just a normal guy enjoying married life and plain cha! Though... okay, send me the link later.',
    },
    {
      friendIndex: 4,
      text: 'YES! That’s basically a green light. Opening three benchmark tabs right now!',
    },
  ],
  // Skit 5: USA life vs. living in Bangladesh (quiet streets vs. warm chaotic adda)
  [
    {
      friendIndex: 3,
      text: 'Weirdest thing about living in the USA? Everything is so quiet and spotless — sometimes I miss random evening noise in Bangladesh.',
    },
    {
      friendIndex: 7,
      text: '100%. Leaving Bangladesh recently made me realize how much charm those chaotic streets and spontaneous friend drop-ins had.',
    },
    {
      friendIndex: 5,
      text: 'We spent years wishing for calm roads, and now we’re abroad getting nostalgic for horns and roadside singara!',
    },
    {
      friendIndex: 9,
      text: 'Don’t worry, I’m keeping the Bangladesh fort warm until you all visit — first round of cha is on me!',
    },
  ],
  // Skit 6: Anas's playful professor pop-quiz shut down by Sooha & Jannatul
  [
    {
      friendIndex: 0,
      text: 'Okay class, quick fun quiz: spot the Neo-Baroque cornice on the Opernhaus — worth five bonus marks toward absolutely nothing!',
    },
    {
      friendIndex: 1,
      text: 'Husband dear, zero quizzes on reunion day! Only mandatory assignment is smiling for Aurpy’s Snap.',
    },
    {
      friendIndex: 2,
      text: 'Motion seconded! Team Sooha wins — syllabus officially cancelled!',
    },
  ],
  // Skit 7: Shakil & Mahi's classic Bangladesh talks + Swapnil's chill acoustic soundtrack
  [
    {
      friendIndex: 8,
      text: 'Remember in Bangladesh how Shakil and I would start a five-minute chat and suddenly it was midnight?',
    },
    {
      friendIndex: 5,
      text: 'Every single time! Canteen gossip, life advice, random jokes — zero boredom ever.',
    },
    {
      friendIndex: 6,
      text: 'Queue up a chill guitar chord for that memory — honestly, those Bangladesh uni days really hit different.',
    },
  ],
];

const FORMATION_TOASTS: Record<ReunionFormation, { name: string; text: string }> = {
  cafe: {
    name: 'Anas',
    text: 'Grab a seat at the long table, everyone! Cha & singara are hot!',
  },
  roam: {
    name: 'Mizan',
    text: 'Free roaming time! Enjoy Theaterplatz — no surprise quiz today, promise!',
  },
  photo: {
    name: 'Jobayer',
    text: 'Everybody on the Opernhaus steps! Smile for the Chemnitz postcard!',
  },
};

const MINGLE_STROLL_LINES: string[] = [
  'Just stretching my legs for a sec — save my spot at the table!',
  'Checking in on Siam! Plenty of room left on the bench, bro!',
  'Ooh the breeze by the Opernhaus hits different after hot cha!',
  'Be right back for round two of singara — nobody touch my cup!',
  'Gotta walk off Anas’s surprise architectural lecture for a minute!',
  'Best long table adda in all of Chemnitz, hands down!',
];

interface PairDialogue {
  pair?: [number, number];
  a: string;
  b: string;
  c?: string;
}

const PAIR_DIALOGUES: PairDialogue[] = [
  {
    pair: [3, 6],
    a: 'Swapnil, hold on — let me get one Snap of you with the guitar for my story!',
    b: 'Living with you and your little one in America keeps me famous on social media already.',
    c: 'At least you stay chill while I’m juggling baby snacks and twenty photo uploads!',
  },
  {
    pair: [5, 7],
    a: 'So Jobayer, are we actually going out this weekend in the USA or staying in?',
    b: 'Since leaving Bangladesh recently I’m keeping it chill — maybe coffee and a drive?',
    c: 'Deal! Let’s pick a spot before Sunday night sneaks up on us again.',
  },
  {
    pair: [5, 8],
    a: 'Mahi! Look who popped back into the chat after disappearing for a bit!',
    b: 'I always come back! Remember how we used to talk for hours back in Bangladesh?',
    c: 'Could never forget — those nonstop talks honestly carried us through uni!',
  },
  {
    pair: [0, 1],
    a: 'Wait till everyone asks me about Siam’s best Bangladesh university stories!',
    b: 'First make sure everyone’s doing okay and eaten something warm today, professor!',
    c: 'Fine, fine — fun stories right after Sooha finishes her official well-being check!',
  },
  {
    pair: [9, 4],
    a: 'Married life back in Bangladesh is chill and normal, bro — nothing flashy.',
    b: 'Come on Mizan, you’re quietly rich! Let me help you pick one crazy tech upgrade!',
    c: 'Haha send the specs later, Rajeet — right now I’m just enjoying tea with everyone.',
  },
  {
    pair: [3, 2],
    a: 'Look at this Snap of my kid from back in the USA — growing up so fast!',
    b: 'Aww Aurpy! Your social media keeps all of us connected across oceans!',
    c: 'Miss having everyone drop by randomly like we used to in Bangladesh though.',
  },
  {
    pair: [8, 1],
    a: 'Hey Sooha, sorry I went quiet on the chat again — life got busy!',
    b: 'You know I’ll always check in on you, Mahi! As long as you’re happy and healthy.',
    c: 'That’s why you’re the heart of this whole crew.',
  },
  {
    pair: [6, 7],
    a: 'How’s America feeling so far since you left Bangladesh recently, Jobayer?',
    b: 'Super quiet and smooth — honestly I’m just staying chill and taking it day by day.',
    c: 'Same vibe here at Aurpy’s place. Hanging out with Shakil makes weekends fly too!',
  },
  {
    pair: [0, 9],
    a: 'Look at newlywed Mizan still holding down Bangladesh for all of us!',
    b: 'Haha someone had to stay home, bro! Tell Siam we need a proper adda next time he visits.',
    c: 'Count on it — I’ve got a whole folder of Siam stories waiting for that reunion!',
  },
  {
    pair: [4, 5],
    a: 'Shakil, how’s daily life in the USA compared to our wild Bangladesh schedule?',
    b: 'Way calmer and more predictable — though I miss the chaotic street tea and long talks.',
    c: 'Good thing tech keeps us on calls even when time zones try to fight us!',
  },
  {
    a: 'Remember standing in the campus corridor in Bangladesh right before viva exams?',
    b: 'Half panic, half cracking jokes — and somehow we all still look back smiling!',
    c: 'Honestly the most fun years of our lives.',
  },
  {
    a: 'Weird how life in the USA feels so quiet compared to Dhaka traffic and horns.',
    b: 'Right? We complained about the noise back then, and now we kind of miss it!',
    c: 'Nothing matches spontaneous evening adda with friends in Bangladesh.',
  },
  {
    a: 'Rainy evenings in Bangladesh, hot singara, and roadside cha — unbeatable combo.',
    b: 'Stop, you’re making me nostalgic right here in the middle of Chemnitz!',
    c: 'Next time we’re all in Bangladesh together, Mizan’s buying round one!',
  },
  {
    a: 'Even spread across Bangladesh, the USA, and Chemnitz, the vibe feels unchanged.',
    b: 'Ten minutes together and it’s literally like we never left uni campus!',
    c: 'That’s how you know it’s a real lifelong crew.',
  },
  {
    a: 'Who’s up for another round of hot cha and more Bangladesh throwbacks?',
    b: 'Don’t even ask twice — ask Anas to drop his favorite Siam story next!',
    c: 'Deal! Aurpy, get your camera ready for the group laugh.',
  },
];

interface MingleGroup {
  id: number;
  spotIndex: number;
  center: THREE.Vector3;
  memberIndices: number[]; // 2, 3, or 4 friends
  listenCooldown: number;
  includingPlayer: boolean;
  playerAngle: number;
}

const HUDDLE_SPOTS: Array<[number, number]> = [
  [-64.2, -338.4], // North-West Opernhaus promenade
  [-57.6, -337.8], // North-East Opernhaus promenade
  [-69.0, -330.6], // West fountain courtyard
  [-55.0, -330.2], // East fountain courtyard
  [-68.2, -324.4], // South-West fountain edge
  [-55.8, -324.4], // South-East fountain edge
];

const GROUP_PARTITIONS: number[][] = [
  [4, 3, 3],
  [4, 4, 2],
  [3, 3, 2, 2],
  [4, 2, 2, 2],
];

const GROUP_CHIME_INS: string[] = [
  'Haha honestly same — nothing beats our Bangladesh uni days!',
  'Wait, ask Anas to spill one more classic Siam story!',
  'Aurpy is definitely turning this moment into a Snapchat streak!',
  'And yes, Sooha already checked if we all ate lunch today!',
  'Tell Mizan to cover the next round of singara when we visit Bangladesh!',
  'USA streets are quiet, but this crew brings full Dhaka noise anywhere!',
  'Mahi, please stay online long enough to hear the end of this story!',
  'Shakil and Jobayer better actually commit to their next weekend outing!',
];

const GROUP_WELCOME_SIAM: string[] = [
  'Siam! Step right in, bro — we saved you a spot in the circle!',
  'Hey Siam, how are you feeling abroad? We were just comparing USA and Bangladesh life!',
  'Slide in, Siam! Anas was literally about to share one of your uni stories!',
  'Make room for the Chemnitz host! Aurpy, get Siam in the Snap!',
  'Glad you joined us, Siam! Tell us honestly — what do you miss most about Bangladesh?',
  'Perfect timing, Siam! Grab a spot before Mahi disappears to check her phone!',
];

const GROUP_CHEER_TOASTS: Array<{ name: string; text: string }> = [
  {
    name: 'All 10 Friends',
    text: 'TO OUR UNI CREW!! From canteen adda to Chemnitz Theaterplatz — cheers forever!',
  },
  {
    name: 'All 10 Friends',
    text: 'WOOOO!! Hands up for Siam, Chemnitz golden hour, and the best reunion ever!',
  },
  {
    name: 'All 10 Friends',
    text: 'HIP HIP HOORAY!! Ten friends, three time zones, one unforgettable square!',
  },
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

function distSqToSegment2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-6) {
    const dx = px - ax;
    const dz = pz - az;
    return dx * dx + dz * dz;
  }
  const t = THREE.MathUtils.clamp(((px - ax) * abx + (pz - az) * abz) / lenSq, 0, 1);
  const cx = ax + abx * t;
  const cz = az + abz * t;
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz;
}

function isInsideTableBox(x: number, z: number, pad = 0): boolean {
  return (
    x >= TABLE_MIN_X - pad &&
    x <= TABLE_MAX_X + pad &&
    z >= TABLE_MIN_Z - pad &&
    z <= TABLE_MAX_Z + pad
  );
}

function segmentIntersectsAABB(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = bx - ax;
  const dz = bz - az;
  const checks: Array<[number, number]> = [
    [-dx, ax - minX],
    [dx, maxX - ax],
    [-dz, az - minZ],
    [dz, maxZ - az],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}

function getBenchClearZ(z: number): number {
  return z < TABLE_CENTER_Z ? NORTH_CLEAR_Z : SOUTH_CLEAR_Z;
}

function buildMiniClipboard(): THREE.Group {
  const g = new THREE.Group();
  const boardMat = makeMat(0x5c4033, { roughness: 0.78 });
  const paperMat = makeMat(0xf8fafc, { roughness: 0.9 });
  const inkMat = makeMat(0x334155, { roughness: 0.85 });
  const headerMat = makeMat(0x0f766e, { roughness: 0.7 });
  const clipMat = makeMat(0xcbd5e1, { roughness: 0.3, metalness: 0.75 });

  addMesh(g, new THREE.BoxGeometry(0.2, 0.27, 0.02), boardMat, 0, 0, 0);
  addMesh(g, new THREE.BoxGeometry(0.17, 0.23, 0.008), paperMat, 0, -0.008, -0.014, false);
  addMesh(g, new THREE.BoxGeometry(0.13, 0.028, 0.006), headerMat, 0, 0.075, -0.019, false);
  addMesh(g, new THREE.BoxGeometry(0.12, 0.012, 0.006), inkMat, 0, 0.025, -0.019, false);
  addMesh(g, new THREE.BoxGeometry(0.1, 0.012, 0.006), inkMat, -0.01, -0.015, -0.019, false);
  addMesh(g, new THREE.BoxGeometry(0.115, 0.012, 0.006), inkMat, 0, -0.055, -0.019, false);
  addMesh(g, new THREE.BoxGeometry(0.08, 0.032, 0.02), clipMat, 0, 0.125, -0.012, false);
  return g;
}

function buildSmartNotebook(): THREE.Group {
  const g = new THREE.Group();
  const coverMat = makeMat(0x0f766e, { roughness: 0.72 });
  const pageMat = makeMat(0xfefce8, { roughness: 0.92 });
  const ribbonMat = makeMat(0xdc2626, { roughness: 0.8 });

  addMesh(g, new THREE.BoxGeometry(0.17, 0.22, 0.032), coverMat, 0, 0, 0);
  addMesh(g, new THREE.BoxGeometry(0.156, 0.205, 0.024), pageMat, 0.008, 0, 0, false);
  addMesh(g, new THREE.BoxGeometry(0.018, 0.06, 0.01), ribbonMat, 0.02, -0.125, -0.012, false);
  return g;
}

function buildChaCup(): THREE.Group {
  const g = new THREE.Group();
  const cupMat = makeMat(0xf8fafc, { roughness: 0.72 });
  const sleeveMat = makeMat(0xb45309, { roughness: 0.88 });
  const lidMat = makeMat(0x27272a, { roughness: 0.55 });

  addMesh(g, new THREE.CylinderGeometry(0.048, 0.036, 0.13, 8), cupMat, 0, 0, 0);
  addMesh(g, new THREE.CylinderGeometry(0.046, 0.04, 0.052, 8), sleeveMat, 0, -0.005, 0, false);
  addMesh(g, new THREE.CylinderGeometry(0.052, 0.05, 0.02, 8), lidMat, 0, 0.072, 0, false);
  return g;
}

function buildGlowingLaptop(): THREE.Group {
  const g = new THREE.Group();
  const alumMat = makeMat(0xcbd5e1, { roughness: 0.28, metalness: 0.72 });
  const keyMat = makeMat(0x1e293b, { roughness: 0.75 });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.1,
    flatShading: true,
  });
  const codeLineMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });

  // Base chassis
  addMesh(g, new THREE.BoxGeometry(0.32, 0.022, 0.22), alumMat, 0, 0, 0);
  addMesh(g, new THREE.BoxGeometry(0.28, 0.01, 0.13), keyMat, 0, 0.014, 0.015, false);
  addMesh(g, new THREE.BoxGeometry(0.09, 0.008, 0.055), keyMat, 0, 0.014, -0.075, false);

  // Open angled lid facing Rajeet (+Z) and slightly up so viewer sees the glow too
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.012, -0.105);
  lidPivot.rotation.x = -0.35;
  g.add(lidPivot);
  addMesh(lidPivot, new THREE.BoxGeometry(0.32, 0.21, 0.018), alumMat, 0, 0.105, 0);
  addMesh(lidPivot, new THREE.BoxGeometry(0.285, 0.175, 0.008), screenMat, 0, 0.105, 0.011, false);
  // Subtle code-bar glow accents
  addMesh(lidPivot, new THREE.BoxGeometry(0.14, 0.012, 0.005), codeLineMat, -0.05, 0.15, 0.016, false);
  addMesh(lidPivot, new THREE.BoxGeometry(0.2, 0.012, 0.005), codeLineMat, -0.02, 0.12, 0.016, false);
  addMesh(lidPivot, new THREE.BoxGeometry(0.11, 0.012, 0.005), codeLineMat, -0.065, 0.09, 0.016, false);
  // Tiny subtle glowing logo dot on back lid (-Z)
  addMesh(lidPivot, new THREE.CylinderGeometry(0.022, 0.022, 0.008, 8), codeLineMat, 0, 0.11, -0.011, false).rotation.x =
    Math.PI / 2;

  return g;
}

function buildAcousticGuitar(): THREE.Group {
  const g = new THREE.Group();
  const topWoodMat = makeMat(0xd99443, { roughness: 0.56 });
  const sideWoodMat = makeMat(0x7c441e, { roughness: 0.72 });
  const neckMat = makeMat(0x4a2c16, { roughness: 0.78 });
  const darkMat = makeMat(0x1f1712, { roughness: 0.85 });
  const ivoryMat = makeMat(0xfef3c7, { roughness: 0.65 });
  const strapMat = makeMat(0x27272a, { roughness: 0.86 });

  // Lower bout
  const lower = addMesh(g, new THREE.CylinderGeometry(0.175, 0.175, 0.085, 10), sideWoodMat, 0, -0.1, 0);
  lower.rotation.x = Math.PI / 2;
  const lowerTop = addMesh(g, new THREE.CylinderGeometry(0.165, 0.165, 0.016, 10), topWoodMat, 0, -0.1, -0.038, false);
  lowerTop.rotation.x = Math.PI / 2;

  // Upper bout
  const upper = addMesh(g, new THREE.CylinderGeometry(0.13, 0.13, 0.085, 10), sideWoodMat, 0, 0.11, 0);
  upper.rotation.x = Math.PI / 2;
  const upperTop = addMesh(g, new THREE.CylinderGeometry(0.122, 0.122, 0.016, 10), topWoodMat, 0, 0.11, -0.038, false);
  upperTop.rotation.x = Math.PI / 2;

  // Sound hole & bridge
  const hole = addMesh(g, new THREE.CylinderGeometry(0.056, 0.056, 0.014, 10), darkMat, 0, 0.04, -0.046, false);
  hole.rotation.x = Math.PI / 2;
  addMesh(g, new THREE.BoxGeometry(0.11, 0.025, 0.018), darkMat, 0, -0.13, -0.048, false);
  addMesh(g, new THREE.BoxGeometry(0.082, 0.008, 0.01), ivoryMat, 0, -0.13, -0.056, false);

  // Neck & headstock extending upward
  addMesh(g, new THREE.BoxGeometry(0.056, 0.42, 0.032), neckMat, 0, 0.36, -0.018);
  addMesh(g, new THREE.BoxGeometry(0.075, 0.11, 0.028), sideWoodMat, 0, 0.61, -0.016);
  // Tuning pegs
  for (const side of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.022, 0.016, 0.016), ivoryMat, side * 0.046, 0.59, -0.016, false);
    addMesh(g, new THREE.BoxGeometry(0.022, 0.016, 0.016), ivoryMat, side * 0.046, 0.635, -0.016, false);
  }
  // Subtle string band
  addMesh(g, new THREE.BoxGeometry(0.036, 0.52, 0.006), ivoryMat, 0, 0.15, -0.052, false);
  // Strap edge hint
  addMesh(g, new THREE.BoxGeometry(0.035, 0.28, 0.016), strapMat, 0.09, 0.26, 0.05, false).rotation.z = -0.35;

  return g;
}

function buildCompactCamera(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = makeMat(0x1f2937, { roughness: 0.45, metalness: 0.35 });
  const silverMat = makeMat(0xdbe2ea, { roughness: 0.25, metalness: 0.8 });
  const glassMat = makeMat(0x0f172a, { roughness: 0.1, metalness: 0.85 });
  const redMat = makeMat(0xef4444, { roughness: 0.45 });

  // Camera body facing local -Z
  addMesh(g, new THREE.BoxGeometry(0.17, 0.105, 0.075), bodyMat, 0, 0, 0);
  addMesh(g, new THREE.BoxGeometry(0.168, 0.022, 0.072), silverMat, 0, 0.048, 0, false);
  // Viewfinder bump
  addMesh(g, new THREE.BoxGeometry(0.06, 0.032, 0.06), bodyMat, 0, 0.068, 0, false);
  // Lens barrel pointing -Z
  const barrel = addMesh(g, new THREE.CylinderGeometry(0.038, 0.042, 0.068, 10), silverMat, 0, -0.004, -0.056);
  barrel.rotation.x = Math.PI / 2;
  const lens = addMesh(g, new THREE.CylinderGeometry(0.028, 0.028, 0.014, 10), glassMat, 0, -0.004, -0.09, false);
  lens.rotation.x = Math.PI / 2;
  // Red shutter button
  addMesh(g, new THREE.CylinderGeometry(0.012, 0.012, 0.016, 6), redMat, -0.052, 0.064, -0.01, false);
  return g;
}

function buildFriendEntity(
  profile: FriendProfile,
  index: number,
  anchor: FriendAnchor
): FriendEntity {
  const group = new THREE.Group();
  group.name = `TheaterplatzFriend_${profile.name}`;
  group.position.copy(anchor.pos);
  group.rotation.y = anchor.yaw;

  const charGroup = new THREE.Group();
  group.add(charGroup);

  const primaryMat = makeMat(profile.primaryHex, { roughness: 0.78 });
  const secondaryMat = makeMat(profile.secondaryHex, { roughness: 0.78 });
  const accentMat = makeMat(profile.accentHex, { roughness: 0.72 });
  const pantsMat = makeMat(profile.pantsHex, { roughness: 0.88 });
  const shoeMat = makeMat(profile.shoeHex, { roughness: 0.78 });
  const soleMat = makeMat(0xf1f5f9, { roughness: 0.68 });
  const skinMat = makeMat(profile.skinHex, { roughness: 0.72 });
  const hairMat = makeMat(profile.hairHex, { roughness: 0.84 });
  const eyeDarkMat = makeMat(0x14171d, { roughness: 0.2, metalness: 0.1 });
  const eyeSparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const smileMat = makeMat(profile.gender === 'female' ? 0xa34b5b : 0x7c4333, { roughness: 0.78 });
  const blushMat = makeMat(0xe5989b, { roughness: 0.85, transparent: true, opacity: 0.35 });
  const metalMat = makeMat(0xcbd5e1, { roughness: 0.3, metalness: 0.72 });

  const isFemale = profile.gender === 'female';
  const isFuller = profile.isFuller === true;
  const shoulderOffset = isFuller ? 0.365 : isFemale ? 0.292 : 0.315;
  const thighScaleX = isFuller ? 1.18 : isFemale ? 0.94 : 1.0;
  const thighScaleZ = isFuller ? 1.16 : isFemale ? 0.95 : 1.0;

  // --- Legs (front faces local -Z) ---
  const buildLeg = (side: number) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(side * (isFuller ? 0.145 : isFemale ? 0.12 : 0.13), 0.8, 0);

    const thigh = addMesh(hipPivot, new THREE.BoxGeometry(0.175, 0.4, 0.185), pantsMat, 0, -0.19, 0);
    thigh.scale.set(thighScaleX, 1.0, thighScaleZ);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.38, 0);
    hipPivot.add(kneePivot);

    const shin = addMesh(kneePivot, new THREE.BoxGeometry(0.15, 0.34, 0.16), pantsMat, 0, -0.16, 0);
    if (isFuller) shin.scale.set(1.09, 1.0, 1.08);
    else if (isFemale) shin.scale.set(0.92, 1.0, 0.92);

    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.36, -0.04);
    kneePivot.add(shoeGroup);
    addMesh(shoeGroup, new THREE.BoxGeometry(0.165, 0.052, 0.3), soleMat, 0, -0.032, 0);
    addMesh(shoeGroup, new THREE.BoxGeometry(0.15, 0.082, 0.25), shoeMat, 0, 0.032, 0.01);
    addMesh(shoeGroup, new THREE.BoxGeometry(0.145, 0.042, 0.075), soleMat, 0, 0.016, -0.105);

    charGroup.add(hipPivot);
    return { hipPivot, kneePivot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Pelvis
  addMesh(
    charGroup,
    new THREE.BoxGeometry(isFuller ? 0.52 : 0.44, 0.12, isFuller ? 0.31 : 0.26),
    isFemale && (profile.style === 'sooha' || profile.style === 'aurpy') ? primaryMat : pantsMat,
    0,
    0.81,
    0
  );
  if (isFemale && (profile.style === 'sooha' || profile.style === 'aurpy' || profile.style === 'mahi')) {
    // Stylish flared long coat hem below waist
    addMesh(charGroup, new THREE.BoxGeometry(0.49, 0.24, 0.3), primaryMat, 0, 0.72, 0.01);
  }

  // --- Torso Pivot ---
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.86, 0);
  charGroup.add(torsoPivot);

  // Inner torso visual group (scaled cleanly for Rajeet without distorting arms/head)
  const torsoMeshGroup = new THREE.Group();
  if (isFuller) {
    torsoMeshGroup.scale.set(1.24, 1.0, 1.22);
  } else if (isFemale) {
    torsoMeshGroup.scale.set(0.94, 1.0, 0.94);
  }
  torsoPivot.add(torsoMeshGroup);

  addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.49, 0.56, 0.3), primaryMat, 0, 0.28, 0);

  // Outfit details per unique friend
  switch (profile.style) {
    case 'anas': {
      // Camel-olive professor blazer over dark shirt + subtle lapels
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.16, 0.53, 0.025), secondaryMat, 0, 0.28, -0.145);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.08, 0.34, 0.022), accentMat, -0.1, 0.36, -0.152).rotation.z = 0.16;
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.08, 0.34, 0.022), accentMat, 0.1, 0.36, -0.152).rotation.z = -0.16;
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.09, 0.032, 0.018), soleMat, 0.14, 0.41, -0.158);
      addMesh(torsoMeshGroup, new THREE.CylinderGeometry(0.15, 0.175, 0.07, 8), secondaryMat, 0, 0.59, 0);
      break;
    }
    case 'sooha': {
      // Stylish cream & soft-rose long coat + warm gold pendant scarf accent
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.17, 0.54, 0.028), secondaryMat, 0, 0.27, -0.146);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.51, 0.06, 0.32), secondaryMat, 0, 0.03, 0);
      addMesh(torsoMeshGroup, new THREE.CylinderGeometry(0.16, 0.185, 0.085, 8), secondaryMat, 0, 0.585, 0);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.515, 0.045, 0.315), accentMat, 0, 0.15, 0);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.075, 0.055, 0.026), accentMat, 0, 0.15, -0.165);
      break;
    }
    case 'jannatul': {
      // Chic teal/navy tailored blazer + cozy blush scarf
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.16, 0.52, 0.024), secondaryMat, 0, 0.28, -0.146);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.075, 0.3, 0.022), secondaryMat, -0.1, 0.37, -0.154).rotation.z = 0.16;
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.075, 0.3, 0.022), secondaryMat, 0.1, 0.37, -0.154).rotation.z = -0.16;
      addMesh(torsoMeshGroup, new THREE.CylinderGeometry(0.185, 0.195, 0.105, 8), accentMat, 0, 0.59, 0);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.088, 0.25, 0.032), accentMat, -0.07, 0.43, -0.17).rotation.z = 0.1;
      break;
    }
    case 'aurpy': {
      // Burgundy/plum coat + diagonal crossbody bag strap & cute tan pouch
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.505, 0.06, 0.315), secondaryMat, 0, 0.04, 0);
      addMesh(torsoMeshGroup, new THREE.CylinderGeometry(0.155, 0.175, 0.075, 8), secondaryMat, 0, 0.585, 0);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.026, 0.52, 0.026), secondaryMat, 0, 0.28, -0.156);
      // Crossbody strap from left shoulder to right hip
      const strap = addMesh(torsoPivot, new THREE.BoxGeometry(0.038, 0.68, 0.024), accentMat, 0.01, 0.32, -0.155);
      strap.rotation.z = 0.52;
      const backStrap = addMesh(torsoPivot, new THREE.BoxGeometry(0.038, 0.68, 0.024), accentMat, 0.01, 0.32, 0.155);
      backStrap.rotation.z = 0.52;
      // Little bag pouch on right hip
      addMesh(torsoPivot, new THREE.BoxGeometry(0.17, 0.145, 0.085), accentMat, 0.24, 0.03, -0.04);
      addMesh(torsoPivot, new THREE.BoxGeometry(0.045, 0.028, 0.018), metalMat, 0.24, 0.055, -0.088, false);
      break;
    }
    case 'rajeet': {
      // Tech hoodie with pocket, cyan drawstrings & folded hood
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.5, 0.06, 0.31), secondaryMat, 0, 0.03, 0);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.28, 0.13, 0.035), secondaryMat, 0, 0.15, -0.158);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.02, 0.16, 0.018), accentMat, -0.065, 0.48, -0.156);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.02, 0.16, 0.018), accentMat, 0.065, 0.48, -0.156);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.32, 0.14, 0.16), primaryMat, 0, 0.55, 0.15);
      addMesh(torsoMeshGroup, new THREE.CylinderGeometry(0.15, 0.175, 0.075, 8), accentMat, 0, 0.59, 0);
      break;
    }
    case 'shakil': {
      // Sporty emerald/charcoal jacket with athletic chest band
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.505, 0.12, 0.315), secondaryMat, 0, 0.49, 0);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.505, 0.065, 0.315), secondaryMat, 0, 0.035, 0);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.032, 0.54, 0.022), accentMat, 0, 0.28, -0.156);
      addMesh(torsoMeshGroup, new THREE.CylinderGeometry(0.155, 0.172, 0.07, 8), secondaryMat, 0, 0.585, 0);
      break;
    }
    case 'swapnil': {
      // Trendy ochre/tan jacket over dark tee
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.16, 0.54, 0.024), makeMat(0x27272a), 0, 0.28, -0.146);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.505, 0.06, 0.312), secondaryMat, 0, 0.035, 0);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.1, 0.034, 0.022), secondaryMat, -0.14, 0.22, -0.158);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.1, 0.034, 0.022), secondaryMat, 0.14, 0.22, -0.158);
      addMesh(torsoMeshGroup, new THREE.CylinderGeometry(0.155, 0.175, 0.075, 8), secondaryMat, 0, 0.585, 0);
      break;
    }
    case 'jobayer': {
      // Navy casual bomber jacket with zipper & silver collar trim
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.505, 0.065, 0.315), secondaryMat, 0, 0.035, 0);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.034, 0.55, 0.022), accentMat, 0, 0.28, -0.156);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.11, 0.032, 0.022), secondaryMat, -0.14, 0.2, -0.158);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.11, 0.032, 0.022), secondaryMat, 0.14, 0.2, -0.158);
      addMesh(torsoMeshGroup, new THREE.CylinderGeometry(0.155, 0.175, 0.07, 8), secondaryMat, 0, 0.585, 0);
      break;
    }
    case 'mahi': {
      // Warm pastel coral/lavender sweater-coat with cozy knit bands
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.505, 0.06, 0.312), secondaryMat, 0, 0.035, 0);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.505, 0.07, 0.314), secondaryMat, 0, 0.32, 0);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.505, 0.045, 0.314), accentMat, 0, 0.42, 0);
      addMesh(torsoMeshGroup, new THREE.CylinderGeometry(0.16, 0.18, 0.08, 8), accentMat, 0, 0.585, 0);
      break;
    }
    case 'mizan': {
      // Relaxed dark forest/charcoal jacket with cozy zipper trim
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.505, 0.06, 0.315), secondaryMat, 0, 0.035, 0);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.032, 0.55, 0.022), secondaryMat, 0, 0.28, -0.156);
      addMesh(torsoMeshGroup, new THREE.BoxGeometry(0.505, 0.075, 0.312), secondaryMat, 0, 0.48, 0);
      addMesh(torsoMeshGroup, new THREE.CylinderGeometry(0.155, 0.175, 0.072, 8), secondaryMat, 0, 0.585, 0);
      break;
    }
  }

  // --- Arms ---
  const buildArm = (side: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * shoulderOffset, 0.5, 0);

    addMesh(armPivot, new THREE.IcosahedronGeometry(isFemale ? 0.082 : 0.09, 0), primaryMat, 0, -0.02, 0);
    addMesh(armPivot, new THREE.BoxGeometry(isFemale ? 0.12 : 0.135, 0.27, isFemale ? 0.125 : 0.14), primaryMat, 0, -0.14, 0);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.25, 0);
    armPivot.add(forearmPivot);

    addMesh(forearmPivot, new THREE.BoxGeometry(isFemale ? 0.11 : 0.122, 0.21, isFemale ? 0.114 : 0.126), primaryMat, 0, -0.1, 0);
    addMesh(forearmPivot, new THREE.BoxGeometry(isFemale ? 0.116 : 0.13, 0.048, isFemale ? 0.12 : 0.134), secondaryMat, 0, -0.205, 0);
    addMesh(forearmPivot, new THREE.BoxGeometry(0.088, 0.088, 0.088), skinMat, 0, -0.265, -0.01);

    torsoPivot.add(armPivot);
    return { armPivot, forearmPivot };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // --- Signature Props ---
  if (profile.style === 'anas') {
    const board = buildMiniClipboard();
    board.position.set(0.02, -0.28, -0.09);
    board.rotation.set(-0.35, 0.25, 0.15);
    leftArm.forearmPivot.add(board);
  } else if (profile.style === 'jannatul') {
    const notebook = buildSmartNotebook();
    notebook.position.set(0.03, -0.27, -0.08);
    notebook.rotation.set(-0.35, 0.2, 0.12);
    leftArm.forearmPivot.add(notebook);

    const cup = buildChaCup();
    cup.position.set(0, -0.27, -0.075);
    cup.rotation.set(-0.2, 0, 0);
    rightArm.forearmPivot.add(cup);
  } else if (profile.style === 'rajeet') {
    const laptop = buildGlowingLaptop();
    laptop.position.set(0, 0.25, -0.34);
    torsoPivot.add(laptop);
  } else if (profile.style === 'shakil') {
    const cup = buildChaCup();
    cup.position.set(0, -0.27, -0.075);
    cup.rotation.set(-0.18, 0, 0);
    rightArm.forearmPivot.add(cup);
  } else if (profile.style === 'swapnil') {
    const guitar = buildAcousticGuitar();
    guitar.position.set(0.04, 0.24, -0.23);
    guitar.rotation.set(0.08, -0.08, 0.78);
    torsoPivot.add(guitar);
  } else if (profile.style === 'jobayer' || profile.style === 'aurpy') {
    const camera = buildCompactCamera();
    camera.position.set(-0.01, -0.27, -0.085);
    camera.rotation.set(-0.2, 0, 0);
    rightArm.forearmPivot.add(camera);
  }

  // --- Head & Facial Features (facing local -Z) ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.65, 0);
  torsoPivot.add(headPivot);

  addMesh(headPivot, new THREE.CylinderGeometry(0.072, 0.085, 0.09, 7), skinMat, 0, 0.02, 0);
  addMesh(headPivot, new THREE.BoxGeometry(0.31, 0.33, 0.3), skinMat, 0, 0.215, 0);
  addMesh(headPivot, new THREE.BoxGeometry(0.044, 0.078, 0.062), skinMat, -0.17, 0.21, 0.01);
  addMesh(headPivot, new THREE.BoxGeometry(0.044, 0.078, 0.062), skinMat, 0.17, 0.21, 0.01);

  for (const side of [-1, 1]) {
    addMesh(headPivot, new THREE.BoxGeometry(0.05, 0.05, 0.02), eyeDarkMat, side * 0.072, 0.22, -0.152, false);
    addMesh(headPivot, new THREE.BoxGeometry(0.015, 0.015, 0.01), eyeSparkMat, side * 0.062, 0.233, -0.163, false);
    addMesh(headPivot, new THREE.BoxGeometry(0.07, 0.018, 0.02), hairMat, side * 0.072, 0.272, -0.152, false);
    if (isFemale) {
      addMesh(headPivot, new THREE.BoxGeometry(0.055, 0.028, 0.012), blushMat, side * 0.105, 0.155, -0.151, false);
    }
  }
  addMesh(headPivot, new THREE.BoxGeometry(0.04, 0.06, 0.042), skinMat, 0, 0.18, -0.158, false);
  addMesh(headPivot, new THREE.BoxGeometry(0.095, 0.019, 0.015), smileMat, 0, 0.112, -0.15, false);

  // Subtle helper for glasses (Anas & Rajeet)
  const addGlasses = (frameHex: number) => {
    const frameMat = makeMat(frameHex, { roughness: 0.35, metalness: 0.55 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.25,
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
  };

  // Distinct hairstyles & headwear
  if (isFemale) {
    // Top volume + parted side-framing locks
    addMesh(headPivot, new THREE.BoxGeometry(0.35, 0.115, 0.34), hairMat, 0, 0.382, 0.01);
    addMesh(headPivot, new THREE.BoxGeometry(0.16, 0.055, 0.095), hairMat, -0.075, 0.35, -0.125).rotation.z = 0.18;
    addMesh(headPivot, new THREE.BoxGeometry(0.16, 0.055, 0.095), hairMat, 0.075, 0.35, -0.125).rotation.z = -0.18;

    const longDrop = profile.style === 'aurpy' ? 0.36 : 0.56; // Aurpy shoulder-length, others flowing past shoulders
    const backY = 0.34 - longDrop * 0.5;
    addMesh(headPivot, new THREE.BoxGeometry(0.36, longDrop, 0.12), hairMat, 0, backY, 0.125);
    addMesh(headPivot, new THREE.BoxGeometry(0.062, longDrop * 0.72, 0.16), hairMat, -0.168, 0.32 - longDrop * 0.34, 0.025);
    addMesh(headPivot, new THREE.BoxGeometry(0.062, longDrop * 0.72, 0.16), hairMat, 0.168, 0.32 - longDrop * 0.34, 0.025);
  } else if (profile.style === 'shakil') {
    // Hair peeks beneath sporty baseball cap (visor facing -Z)
    addMesh(headPivot, new THREE.BoxGeometry(0.325, 0.15, 0.11), hairMat, 0, 0.24, 0.115);
    addMesh(headPivot, new THREE.BoxGeometry(0.345, 0.11, 0.34), primaryMat, 0, 0.375, 0.01);
    const dome = addMesh(headPivot, new THREE.IcosahedronGeometry(0.175, 0), secondaryMat, 0, 0.42, 0.02);
    dome.scale.set(1.04, 0.58, 1.08);
    // Visor pointing straight forward (-Z)
    addMesh(headPivot, new THREE.BoxGeometry(0.28, 0.028, 0.18), secondaryMat, 0, 0.335, -0.2);
    // Crisp white cap emblem
    addMesh(headPivot, new THREE.BoxGeometry(0.065, 0.045, 0.016), accentMat, 0, 0.388, -0.165, false);
  } else if (profile.style === 'anas') {
    // Neat dark professor hair + glasses
    addMesh(headPivot, new THREE.BoxGeometry(0.34, 0.1, 0.33), hairMat, 0, 0.38, 0.008);
    addMesh(headPivot, new THREE.BoxGeometry(0.25, 0.052, 0.085), hairMat, -0.02, 0.348, -0.132).rotation.z = 0.08;
    addMesh(headPivot, new THREE.BoxGeometry(0.33, 0.22, 0.105), hairMat, 0, 0.255, 0.12);
    addGlasses(0x3f2e1d);
  } else if (profile.style === 'rajeet') {
    // Friendly neat dark hair + sleek tech glasses
    addMesh(headPivot, new THREE.BoxGeometry(0.345, 0.105, 0.335), hairMat, 0, 0.382, 0.008);
    addMesh(headPivot, new THREE.BoxGeometry(0.26, 0.052, 0.08), hairMat, 0.02, 0.346, -0.132).rotation.z = -0.08;
    addMesh(headPivot, new THREE.BoxGeometry(0.335, 0.22, 0.11), hairMat, 0, 0.255, 0.12);
    addGlasses(0x1f2937);
  } else if (profile.style === 'swapnil') {
    // Trendy styled wavy volume hair
    addMesh(headPivot, new THREE.BoxGeometry(0.348, 0.115, 0.34), hairMat, 0, 0.384, 0.008);
    addMesh(headPivot, new THREE.IcosahedronGeometry(0.115, 0), hairMat, -0.06, 0.435, -0.05);
    addMesh(headPivot, new THREE.IcosahedronGeometry(0.12, 0), hairMat, 0.06, 0.43, -0.02);
    addMesh(headPivot, new THREE.BoxGeometry(0.335, 0.23, 0.11), hairMat, 0, 0.255, 0.12);
  } else if (profile.style === 'jobayer') {
    // Crisp swept quiff hair
    addMesh(headPivot, new THREE.BoxGeometry(0.34, 0.105, 0.335), hairMat, 0, 0.382, 0.008);
    const quiff = addMesh(headPivot, new THREE.BoxGeometry(0.23, 0.072, 0.115), hairMat, 0, 0.432, -0.095);
    quiff.rotation.x = -0.2;
    addMesh(headPivot, new THREE.BoxGeometry(0.33, 0.21, 0.105), hairMat, 0, 0.258, 0.118);
  } else {
    // Mizan: relaxed friendly short dark hair
    addMesh(headPivot, new THREE.BoxGeometry(0.335, 0.1, 0.33), hairMat, 0, 0.38, 0.008);
    addMesh(headPivot, new THREE.BoxGeometry(0.26, 0.048, 0.075), hairMat, 0, 0.346, -0.13);
    addMesh(headPivot, new THREE.BoxGeometry(0.325, 0.2, 0.105), hairMat, 0, 0.262, 0.118);
  }

  // --- Crisp Floating Name Badge Sprite ---
  const badgeTex = createNameBadgeTexture(profile.name);
  const badgeMat = new THREE.SpriteMaterial({
    map: badgeTex,
    transparent: true,
    depthWrite: false,
  });
  const nameBadge = new THREE.Sprite(badgeMat);
  nameBadge.position.set(0, BADGE_Y, 0);
  nameBadge.scale.set(BADGE_SCALE_X, BADGE_SCALE_Y, 1);
  group.add(nameBadge);

  return {
    index,
    profile,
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
    pos: anchor.pos.clone(),
    targetPos: anchor.pos.clone(),
    targetYaw: anchor.yaw,
    yaw: anchor.yaw,
    activity: anchor.activity ?? profile.defaultActivity,
    anchorSeated: anchor.seated ?? false,
    seatPos: anchor.pos.clone(),
    seatYaw: anchor.yaw,
    mingleState: anchor.seated ? 'seated' : 'mingling',
    mingleTimer: 0,
    roamState: 'walking',
    roamTimer: 0,
    chatPartnerIndex: -1,
    mingleGroupId: -1,
    playerGreetCooldown: 0,
    pairListenCooldown: 0,
    waypoints: [],
    moving: false,
    walkCycle: index * 0.7,
    idlePhase: index * 1.17 + 0.3,
    waveTimer: 0,
    talkTimer: 0,
    turnTimer: 0,
    turnTargetYaw: anchor.yaw,
    lineCursor: 0,
    chatCursor: 0,
    streetLineCursor: 0,
    onStreet: false,
    streetRouteIndex: index % STREET_ROUTES.length,
    streetDir: 1,
    streetPauseTimer: 0,
    streetGreetCooldown: 0,
  };
}

export function createTheaterplatzFriends(
  plaza: TheaterplatzData,
  sound: SoundAPI,
  particles: ParticleAPI
): ReunionAPI {
  const group = new THREE.Group();
  group.name = 'TheaterplatzFriends_ReunionCrew';

  const getGroundY = (x: number, z: number): number => plaza.getGroundHeight(x, z) ?? 0.16;

  const getAnchorFor = (f: ReunionFormation, idx: number): FriendAnchor => {
    const list = plaza.friendSpots[f];
    const spot = list?.[idx];
    if (spot) {
      return {
        pos: new THREE.Vector3(spot.pos.x, getGroundY(spot.pos.x, spot.pos.z), spot.pos.z),
        yaw: spot.yaw,
        seated: spot.seated ?? f === 'cafe',
        activity: spot.activity,
      };
    }
    // Safe fallback around plaza fountain if spots array is ever shorter
    const angle = (idx / FRIEND_PROFILES.length) * Math.PI * 2;
    const fx = FOUNTAIN_X + Math.cos(angle) * 6.5;
    const fz = FOUNTAIN_Z + Math.sin(angle) * 6.5;
    return {
      pos: new THREE.Vector3(fx, getGroundY(fx, fz), fz),
      yaw: Math.atan2(-(FOUNTAIN_X - fx), -(FOUNTAIN_Z - fz)),
      seated: false,
      activity: FRIEND_PROFILES[idx].defaultActivity,
    };
  };

  const makeWaypoint = (x: number, z: number): THREE.Vector3 =>
    new THREE.Vector3(x, getGroundY(x, z), z);

  const pushUniqueWaypoint = (pts: THREE.Vector3[], x: number, z: number) => {
    const last = pts[pts.length - 1];
    if (last && Math.hypot(last.x - x, last.z - z) < 0.12) return;
    pts.push(makeWaypoint(x, z));
  };

  const buildWaypoints = (
    startX: number,
    startZ: number,
    fromSeated: boolean,
    destX: number,
    destZ: number,
    toSeated: boolean
  ): THREE.Vector3[] => {
    const pts: THREE.Vector3[] = [];
    let curX = startX;
    let curZ = startZ;

    // Step straight back off the bench first so we never clip sideways through the table
    if (fromSeated || isInsideTableBox(curX, curZ, 0.05)) {
      const clearZ = getBenchClearZ(curZ);
      pushUniqueWaypoint(pts, curX, clearZ);
      curZ = clearZ;
    }

    // Approach seated destination from directly behind its bench
    const approachX = destX;
    const approachZ = toSeated ? getBenchClearZ(destZ) : destZ;

    // If the segment crosses the long table footprint, route cleanly around the nearer end
    if (
      segmentIntersectsAABB(
        curX,
        curZ,
        approachX,
        approachZ,
        TABLE_MIN_X,
        TABLE_MAX_X,
        TABLE_MIN_Z,
        TABLE_MAX_Z
      )
    ) {
      const westDist = Math.abs(curX - WEST_CLEAR_X) + Math.abs(approachX - WEST_CLEAR_X);
      const eastDist = Math.abs(curX - EAST_CLEAR_X) + Math.abs(approachX - EAST_CLEAR_X);
      const endX = westDist <= eastDist ? WEST_CLEAR_X : EAST_CLEAR_X;

      const curSideZ =
        curZ <= NORTH_CLEAR_Z
          ? curZ
          : curZ >= SOUTH_CLEAR_Z
            ? curZ
            : getBenchClearZ(curZ);
      const destSideZ =
        approachZ <= NORTH_CLEAR_Z
          ? approachZ
          : approachZ >= SOUTH_CLEAR_Z
            ? approachZ
            : getBenchClearZ(approachZ);

      // Only add corner waypoints that lie strictly outside the table X/Z span
      if (curX > TABLE_MIN_X && curX < TABLE_MAX_X) {
        pushUniqueWaypoint(pts, curX, curSideZ);
      }
      pushUniqueWaypoint(pts, endX, curSideZ);
      pushUniqueWaypoint(pts, endX, destSideZ);
      if (approachX > TABLE_MIN_X && approachX < TABLE_MAX_X) {
        pushUniqueWaypoint(pts, approachX, destSideZ);
      }
    }

    if (toSeated) {
      pushUniqueWaypoint(pts, approachX, approachZ);
    }
    pushUniqueWaypoint(pts, destX, destZ);
    return pts;
  };

  let formation: ReunionFormation = 'roam';
  let lastOnSpeak: ((name: string, text: string) => void) | null = null;
  let skitQueue: SkitEntry[] = [];
  let skitTimer = 0;
  let skitCursor = 0;
  let ambientTimer = 7.8;
  let ambientCursor = 0;
  let cheerCursor = 0;
  let groupWaveTimer = 0;
  let lastSpeakerIndex = -1;
  let cafeMingleCooldown = 10.5 + Math.random() * 3.5;
  let mingleLineCursor = 0;
  let pairChatToastCooldown = 0;
  let playerApproachToastCooldown = 0;
  let pairDialogueCursor = 0;
  let groupChimeCursor = 0;
  let welcomeCursor = 0;
  let mingleGroups: MingleGroup[] = [];
  let groupHopTimer = 8.5;
  let streetRotationTimer = 60 + Math.random() * 20;
  const lastPlayerPos = new THREE.Vector3(-62, 0.16, -333.5);

  const friends: FriendEntity[] = FRIEND_PROFILES.map((profile, idx) => {
    const anchor = getAnchorFor('cafe', idx);
    const entity = buildFriendEntity(profile, idx, anchor);
    group.add(entity.group);
    return entity;
  });

  const sendFriendToStreet = (friend: FriendEntity, routeIndex: number) => {
    const route = STREET_ROUTES[routeIndex % STREET_ROUTES.length];
    friend.onStreet = true;
    friend.streetRouteIndex = routeIndex % STREET_ROUTES.length;
    friend.streetDir = routeIndex % 2 === 0 ? -1 : 1;
    friend.streetPauseTimer = 0;
    friend.streetGreetCooldown = 0;
    friend.anchorSeated = false;
    friend.mingleState = 'mingling';
    friend.roamState = 'walking';
    friend.mingleGroupId = -1;
    friend.chatPartnerIndex = -1;
    friend.waypoints = [];
    friend.moving = true;
    const midZ = (route.minZ + route.maxZ) * 0.5;
    friend.pos.set(route.x, route.y, midZ);
    friend.yaw = friend.streetDir < 0 ? 0 : Math.PI;
    friend.targetYaw = friend.yaw;
    friend.charGroup.position.y = 0;
    friend.leftLegPivot.rotation.set(0, 0, 0);
    friend.rightLegPivot.rotation.set(0, 0, 0);
    friend.leftKneePivot.rotation.set(0, 0, 0);
    friend.rightKneePivot.rotation.set(0, 0, 0);
    friend.nameBadge.position.y = BADGE_Y;
    friend.group.position.copy(friend.pos);
    friend.group.rotation.y = friend.yaw;
  };

  const getStreetNames = (): string[] =>
    friends.filter((f) => f.onStreet).map((f) => f.profile.name);

  const recallAll = (onSpeak?: (name: string, text: string) => void): void => {
    const recalled: string[] = [];
    for (const f of friends) {
      if (f.onStreet) {
        f.onStreet = false;
        f.streetPauseTimer = 0;
        recalled.push(f.profile.name);
      }
    }
    streetRotationTimer = 60 + Math.random() * 20;
    if (recalled.length > 0) {
      applyFormationTargets(formation, true);
      if (onSpeak) {
        onSpeak(
          'Back at Theaterplatz!',
          `${recalled.join(' & ')} hurried back from the boulevard to join everyone!`
        );
      }
    }
  };

  const emitSparkle = (friend: FriendEntity, color = 0xfef08a, count = 10) => {
    const p = new THREE.Vector3(friend.pos.x, friend.pos.y + 1.85, friend.pos.z);
    particles.emitBurst(p, color, count, 2.8);
  };

  const applySeatedPoseImmediate = (friend: FriendEntity) => {
    friend.charGroup.position.y = -0.22;
    friend.leftLegPivot.rotation.set(1.48, 0, 0);
    friend.rightLegPivot.rotation.set(1.48, 0, 0);
    friend.leftKneePivot.rotation.set(-1.48, 0, 0);
    friend.rightKneePivot.rotation.set(-1.48, 0, 0);
    friend.nameBadge.position.y = SEATED_BADGE_Y;
  };

  const clampSlotOutsideObstacles = (sx: number, sz: number): [number, number] => {
    let x = sx;
    let z = sz;
    const fx = x - FOUNTAIN_X;
    const fz = z - FOUNTAIN_Z;
    const fDist = Math.hypot(fx, fz);
    const minF = FOUNTAIN_SAFE_RADIUS + 0.25;
    if (fDist < minF && fDist > 1e-4) {
      x = FOUNTAIN_X + (fx / fDist) * minF;
      z = FOUNTAIN_Z + (fz / fDist) * minF;
    }
    if (isInsideTableBox(x, z, 0.1)) {
      const distN = Math.abs(z - TABLE_MIN_Z);
      const distS = Math.abs(TABLE_MAX_Z - z);
      const distW = Math.abs(x - TABLE_MIN_X);
      const distE = Math.abs(TABLE_MAX_X - x);
      const minD = Math.min(distN, distS, distW, distE);
      if (minD === distN) z = TABLE_MIN_Z - 0.25;
      else if (minD === distS) z = TABLE_MAX_Z + 0.25;
      else if (minD === distW) x = TABLE_MIN_X - 0.25;
      else x = TABLE_MAX_X + 0.25;
    }
    return [x, z];
  };

  const assignGroupSlots = (grp: MingleGroup, snap: boolean) => {
    const n = grp.memberIndices.length;
    const twoPi = Math.PI * 2;
    let slotAngles: number[];
    let orderedMembers: number[];
    let radius: number;

    if (grp.includingPlayer) {
      // Open slot 0 at grp.playerAngle for Siam and expand comfortably!
      const total = n + 1;
      radius = n === 2 ? 1.2 : n === 3 ? 1.4 : 1.56;
      slotAngles = [];
      for (let k = 0; k < n; k++) {
        slotAngles.push(grp.playerAngle + ((k + 1) / total) * twoPi);
      }
      orderedMembers = grp.memberIndices.slice().sort((ia, ib) => {
        const fa = friends[ia];
        const fb = friends[ib];
        const angA = ((Math.atan2(fa.pos.z - grp.center.z, fa.pos.x - grp.center.x) - grp.playerAngle) % twoPi + twoPi) % twoPi;
        const angB = ((Math.atan2(fb.pos.z - grp.center.z, fb.pos.x - grp.center.x) - grp.playerAngle) % twoPi + twoPi) % twoPi;
        return angA - angB;
      });
    } else {
      radius = n === 2 ? 0.85 : n === 3 ? 1.1 : 1.3;
      const baseAngle = grp.id * 0.7;
      slotAngles = [];
      for (let k = 0; k < n; k++) {
        slotAngles.push(baseAngle + (k / n) * twoPi);
      }
      orderedMembers = grp.memberIndices;
    }

    for (let i = 0; i < n; i++) {
      const idx = orderedMembers[i];
      const friend = friends[idx];
      if (!friend) continue;
      const angle = slotAngles[i];
      const rawX = grp.center.x + Math.cos(angle) * radius;
      const rawZ = grp.center.z + Math.sin(angle) * radius;
      const [sx, sz] = clampSlotOutsideObstacles(rawX, rawZ);
      const sy = getGroundY(sx, sz);
      const faceCenterYaw = Math.atan2(-(grp.center.x - sx), -(grp.center.z - sz));

      friend.mingleGroupId = grp.id;
      friend.chatPartnerIndex = orderedMembers[(i + 1) % n];
      friend.targetPos.set(sx, sy, sz);
      friend.targetYaw = faceCenterYaw;
      friend.anchorSeated = false;

      if (snap) {
        friend.pos.set(sx, sy, sz);
        friend.yaw = faceCenterYaw;
        friend.waypoints = [];
        friend.moving = false;
        friend.mingleState = 'mingling';
        friend.roamState = 'chatting_friend';
        friend.roamTimer = 999;
        friend.turnTimer = 0;
        friend.group.position.copy(friend.pos);
        friend.group.rotation.y = friend.yaw;
      } else {
        const dist = Math.hypot(sx - friend.pos.x, sz - friend.pos.z);
        if (dist <= 0.24) {
          friend.waypoints = [];
          friend.moving = false;
          friend.roamState = 'chatting_friend';
          friend.roamTimer = 999;
        } else {
          const fromSeated = friend.anchorSeated || friend.mingleState === 'seated';
          friend.waypoints = buildWaypoints(friend.pos.x, friend.pos.z, fromSeated, sx, sz, false);
          friend.moving = true;
          friend.mingleState = 'mingling';
          friend.roamState = 'walking';
        }
        friend.turnTimer = 0;
      }
    }
  };

  const initRandomMingleGroups = (snap: boolean) => {
    const presentPool = friends.filter((fr) => !fr.onStreet).map((fr) => fr.index);
    if (presentPool.length === 0) {
      mingleGroups = [];
      return;
    }
    // Shuffle present friends cleanly (70% chance Anas & Sooha stay adjacent if both present!)
    const pool = presentPool.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    if (Math.random() < 0.7) {
      const i0 = pool.indexOf(0);
      const i1 = pool.indexOf(1);
      if (i0 >= 0 && i1 >= 0 && Math.abs(i0 - i1) > 1) {
        const swapIdx = i0 < pool.length - 1 ? i0 + 1 : i0 - 1;
        pool[i1] = pool[swapIdx];
        pool[swapIdx] = 1;
      }
    }

    // Build valid 2/3/4-person partition matching pool.length exactly
    let partition: number[];
    if (pool.length === 10) {
      partition = GROUP_PARTITIONS[Math.floor(Math.random() * GROUP_PARTITIONS.length)];
    } else if (pool.length === 8) {
      const p8 = [[4, 4], [3, 3, 2], [4, 2, 2]];
      partition = p8[Math.floor(Math.random() * p8.length)];
    } else if (pool.length === 9) {
      const p9 = [[3, 3, 3], [4, 3, 2]];
      partition = p9[Math.floor(Math.random() * p9.length)];
    } else {
      partition = [];
      let rem = pool.length;
      while (rem > 4) {
        partition.push(rem === 5 ? 3 : 2);
        rem -= partition[partition.length - 1];
      }
      if (rem > 0) partition.push(rem);
    }

    // Pick distinct cozy central courtyard HUDDLE_SPOTS
    const spotOrder = HUDDLE_SPOTS.map((_, idx) => idx);
    for (let i = spotOrder.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = spotOrder[i];
      spotOrder[i] = spotOrder[j];
      spotOrder[j] = tmp;
    }

    mingleGroups = [];
    groupHopTimer = 7.5 + Math.random() * 4.0;
    let cursor = 0;
    for (let g = 0; g < partition.length; g++) {
      const size = partition[g];
      const spotIndex = spotOrder[g % spotOrder.length];
      const [cx, cz] = HUDDLE_SPOTS[spotIndex];
      const memberIndices = pool.slice(cursor, cursor + size);
      cursor += size;
      const grp: MingleGroup = {
        id: g,
        spotIndex,
        center: new THREE.Vector3(cx, getGroundY(cx, cz), cz),
        memberIndices,
        listenCooldown: 0,
        includingPlayer: false,
        playerAngle: 0,
      };
      mingleGroups.push(grp);
      assignGroupSlots(grp, snap);
    }
  };

  const applyFormationTargets = (f: ReunionFormation, snapImmediately: boolean) => {
    formation = f;
    cafeMingleCooldown = 10.0 + Math.random() * 4.0;
    if (f !== 'roam') {
      mingleGroups = [];
    }
    for (const friend of friends) {
      if (friend.onStreet) continue;
      const wasSeated = friend.anchorSeated && !friend.moving && friend.mingleState === 'seated';
      const anchor = getAnchorFor(f, friend.index);
      const nextSeated = Boolean(anchor.seated);

      friend.targetPos.copy(anchor.pos);
      friend.targetYaw = anchor.yaw;
      friend.activity = anchor.activity ?? friend.profile.defaultActivity;
      friend.anchorSeated = nextSeated;
      friend.seatPos.copy(anchor.pos);
      friend.seatYaw = anchor.yaw;
      friend.mingleTimer = 0;
      friend.chatPartnerIndex = -1;
      friend.mingleGroupId = -1;
      friend.playerGreetCooldown = 0;
      friend.pairListenCooldown = 0;

      if (snapImmediately) {
        friend.pos.copy(anchor.pos);
        friend.yaw = anchor.yaw;
        friend.waypoints = [];
        friend.moving = false;
        friend.mingleState = nextSeated ? 'seated' : 'mingling';
        friend.roamState = f === 'roam' ? 'chatting_friend' : 'walking';
        friend.roamTimer = 0;
        friend.turnTimer = 0;
        friend.waveTimer = 0;
        friend.talkTimer = 0;
        friend.group.position.copy(friend.pos);
        friend.group.rotation.y = friend.yaw;
        if (nextSeated) {
          applySeatedPoseImmediate(friend);
        } else {
          friend.charGroup.position.y = 0;
          friend.leftLegPivot.rotation.set(0, 0, 0);
          friend.rightLegPivot.rotation.set(0, 0, 0);
          friend.leftKneePivot.rotation.set(0, 0, 0);
          friend.rightKneePivot.rotation.set(0, 0, 0);
          friend.nameBadge.position.y = BADGE_Y;
        }
      } else {
        const dx = anchor.pos.x - friend.pos.x;
        const dz = anchor.pos.z - friend.pos.z;
        if (dx * dx + dz * dz > 0.01) {
          friend.waypoints = buildWaypoints(
            friend.pos.x,
            friend.pos.z,
            wasSeated,
            anchor.pos.x,
            anchor.pos.z,
            nextSeated
          );
          friend.moving = true;
          friend.mingleState = nextSeated ? 'walking_back' : 'mingling';
          friend.roamState = 'walking';
          friend.roamTimer = 0;
        } else {
          friend.waypoints = [];
          friend.moving = false;
          friend.mingleState = nextSeated ? 'seated' : 'mingling';
          friend.roamState = f === 'roam' ? 'chatting_friend' : 'walking';
          friend.roamTimer = 0;
        }
        friend.turnTimer = 0;
      }
    }

    // Form cozy random hangout groups of 2, 3, or 4 around the central fountain & Opernhaus!
    if (f === 'roam') {
      initRandomMingleGroups(snapImmediately);
    }
  };

  const setFormation = (f: ReunionFormation, onSpeak?: (name: string, text: string) => void): void => {
    if (onSpeak) lastOnSpeak = onSpeak;
    // Always bring any street-strolling friends back so all 10 are present when changing formations!
    for (const fr of friends) {
      fr.onStreet = false;
      fr.streetPauseTimer = 0;
    }
    streetRotationTimer = 60 + Math.random() * 20;
    applyFormationTargets(f, false);
    if (f === 'photo') {
      const burstCenter = new THREE.Vector3(-62, 1.9, -348.5);
      particles.emitBurst(burstCenter, 0xfde68a, 14, 3.6);
    }
    const toast = FORMATION_TOASTS[f];
    if (onSpeak) {
      onSpeak(toast.name, toast.text);
    }
  };

  const cycleFormation = (onSpeak: (name: string, text: string) => void): ReunionFormation => {
    lastOnSpeak = onSpeak;
    const next: ReunionFormation =
      formation === 'roam' ? 'cafe' : formation === 'cafe' ? 'photo' : 'roam';
    setFormation(next, onSpeak);
    return next;
  };

  const triggerAction = (
    action: 'wave' | 'banter',
    onSpeak: (name: string, text: string) => void
  ): void => {
    lastOnSpeak = onSpeak;
    if (action === 'wave') {
      groupWaveTimer = 2.7;
      let cx = 0;
      let cy = 0;
      let cz = 0;
      let count = 0;
      for (const friend of friends) {
        if (friend.onStreet) continue;
        friend.waveTimer = 2.7 + (friend.index % 3) * 0.14;
        cx += friend.pos.x;
        cy += friend.pos.y;
        cz += friend.pos.z;
        count += 1;
      }
      sound.playCheersClink();
      if (count > 0) {
        const inv = 1 / count;
        const center = new THREE.Vector3(cx * inv, cy * inv + 2.4, cz * inv);
        particles.emitConfetti(center);
        particles.emitConfetti(new THREE.Vector3(center.x - 1.8, center.y + 0.3, center.z));
        particles.emitConfetti(new THREE.Vector3(center.x + 1.8, center.y + 0.3, center.z));
      }

      const toast = GROUP_CHEER_TOASTS[cheerCursor % GROUP_CHEER_TOASTS.length];
      cheerCursor += 1;
      onSpeak(toast.name, toast.text);
      return;
    }

    // action === 'banter': launch next hilarious timed comedy skit with present friends!
    const skit = COMEDY_SKITS[skitCursor % COMEDY_SKITS.length];
    skitCursor += 1;
    sound.playLaughChime();

    const presentSkit = skit.filter((line) => !friends[line.friendIndex]?.onStreet);
    skitQueue = (presentSkit.length > 0 ? presentSkit : []).map((line, i) => ({
      friendIndex: line.friendIndex,
      text: line.text,
      delay: i === 0 ? 0 : SKIT_SPACING,
      sparkle: true,
    }));
    skitTimer = 0;

    // Fire first line immediately so feedback feels instant!
    const first = skitQueue.shift();
    if (first) {
      const speaker = friends[first.friendIndex];
      speaker.talkTimer = 2.3;
      lastSpeakerIndex = speaker.index;
      emitSparkle(speaker, 0xfef08a, 12);
      onSpeak(speaker.profile.name, first.text);
      if (skitQueue.length > 0) {
        skitTimer = skitQueue[0].delay;
      }
    } else {
      const fallback = friends.find((fr) => !fr.onStreet);
      if (fallback) {
        const line = fallback.profile.lines[fallback.lineCursor % fallback.profile.lines.length];
        fallback.lineCursor += 1;
        fallback.talkTimer = 2.3;
        lastSpeakerIndex = fallback.index;
        emitSparkle(fallback, 0xfef08a, 10);
        onSpeak(fallback.profile.name, line);
      }
    }
    ambientTimer = 9.5;
  };

  const getInteractable = (playerPos: THREE.Vector3): Interactable | null => {
    // Street-strolling Reunion friends come FIRST so Siam can chat with them anywhere on Chemnitz sidewalks!
    let streetClosest: FriendEntity | null = null;
    let streetDistSq = 3.8 * 3.8;
    for (const friend of friends) {
      if (!friend.onStreet) continue;
      const dx = playerPos.x - friend.pos.x;
      const dz = playerPos.z - friend.pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= streetDistSq) {
        streetDistSq = dSq;
        streetClosest = friend;
      }
    }
    if (streetClosest) {
      const target = streetClosest;
      return {
        id: `reunion-street-${target.profile.name.toLowerCase()}`,
        label: `Chat with ${target.profile.name}`,
        position: new THREE.Vector3(target.pos.x, target.pos.y + 1.0, target.pos.z),
        radius: 3.8,
        active: true,
        onInteract: () => {
          target.waveTimer = 2.2;
          target.talkTimer = 2.6;
          target.streetPauseTimer = Math.max(target.streetPauseTimer, 3.2);
          const pool = STREET_LINES_BY_STYLE[target.profile.style];
          const line = pool[target.streetLineCursor % pool.length];
          target.streetLineCursor += 1;
          sound.playLaughChime();
          emitSparkle(target, 0xfde68a, 10);
          lastOnSpeak?.(target.profile.name, line);
        },
      };
    }

    // Priority interaction near Siam's open seat at the long dining table!
    if (formation === 'cafe') {
      const siamSpot = plaza.siamCafeSpot.pos;
      const sdx = playerPos.x - siamSpot.x;
      const sdz = playerPos.z - siamSpot.z;
      if (sdx * sdx + sdz * sdz <= TABLE_INTERACT_RADIUS * TABLE_INTERACT_RADIUS) {
        return {
          id: 'reunion-table-sit',
          label: 'Sit at Table with Everyone',
          position: siamSpot.clone(),
          radius: TABLE_INTERACT_RADIUS,
          active: true,
          onInteract: () => {},
        };
      }
    }

    let closest: FriendEntity | null = null;
    let closestDistSq = INTERACT_RADIUS * INTERACT_RADIUS;

    for (const friend of friends) {
      const dx = playerPos.x - friend.pos.x;
      const dz = playerPos.z - friend.pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= closestDistSq) {
        closestDistSq = dSq;
        closest = friend;
      }
    }

    if (!closest) return null;
    const target = closest;
    let promptLabel = `Chat with ${target.profile.name}`;
    if (formation === 'roam' && target.roamState === 'chatting_friend' && target.mingleGroupId >= 0) {
      const grp = mingleGroups.find((g) => g.id === target.mingleGroupId);
      if (grp && grp.memberIndices.length >= 2) {
        const otherNames = grp.memberIndices
          .filter((idx) => idx !== target.index)
          .map((idx) => friends[idx].profile.name);
        promptLabel =
          grp.memberIndices.length === 2
            ? `Join ${target.profile.name} & ${otherNames[0]}`
            : `Join ${target.profile.name}, ${otherNames[0]} & crew`;
      }
    }
    return {
      id: `reunion-chat-${target.profile.name.toLowerCase()}`,
      label: promptLabel,
      position: new THREE.Vector3(target.pos.x, target.pos.y + 1.0, target.pos.z),
      radius: INTERACT_RADIUS,
      active: true,
      onInteract: () => {
        if (formation === 'roam' && target.mingleGroupId >= 0) {
          const grp = mingleGroups.find((g) => g.id === target.mingleGroupId);
          if (grp) {
            const curAngle = Math.atan2(
              playerPos.z - grp.center.z,
              playerPos.x - grp.center.x
            );
            for (const other of mingleGroups) {
              if (other.id !== grp.id && other.includingPlayer) {
                other.includingPlayer = false;
                assignGroupSlots(other, false);
              }
            }
            if (!grp.includingPlayer || Math.abs(wrapAngle(curAngle - grp.playerAngle)) > 0.35) {
              grp.includingPlayer = true;
              grp.playerAngle = curAngle;
              assignGroupSlots(grp, false);
            }
            for (const idx of grp.memberIndices) {
              friends[idx].waveTimer = 1.65;
            }
            sound.playLaughChime();
            if (lastOnSpeak) {
              triggerGroupDialogue(grp, lastOnSpeak, true);
              grp.listenCooldown = 11.5;
            }
            return;
          }
        }
        const dx = playerPos.x - target.pos.x;
        const dz = playerPos.z - target.pos.z;
        target.turnTargetYaw = Math.atan2(-dx, -dz);
        target.turnTimer = 3.2;
        target.waveTimer = 1.65;
        target.talkTimer = 2.4;
        lastSpeakerIndex = target.index;
        emitSparkle(target, 0xfde68a, 10);
        sound.playLaughChime();

        const usePersonal = target.chatCursor % 2 === 0;
        let line: string;
        if (usePersonal) {
          line = target.profile.chatLines[(target.chatCursor >> 1) % target.profile.chatLines.length];
        } else {
          line = target.profile.lines[target.lineCursor % target.profile.lines.length];
          target.lineCursor += 1;
        }
        target.chatCursor += 1;
        if (lastOnSpeak) {
          lastOnSpeak(target.profile.name, line);
        }
      },
    };
  };

  const isSafeMinglePoint = (x: number, z: number): boolean => {
    if (x < -75.5 || x > -48.5 || z < -337.0 || z > -312.5) return false;
    if (isInsideTableBox(x, z, 0.7)) return false;
    const fx = x - FOUNTAIN_X;
    const fz = z - FOUNTAIN_Z;
    if (fx * fx + fz * fz < 4.2 * 4.2) return false;
    return true;
  };

  const triggerGroupDialogue = (
    grp: MingleGroup,
    onSpeak: (name: string, text: string) => void,
    forceWelcome = false
  ) => {
    const members = grp.memberIndices.map((idx) => friends[idx]);
    if (members.length < 2) return;

    let chosen: PairDialogue | null = null;
    let first = members[0];
    let second = members[1];
    for (const d of PAIR_DIALOGUES) {
      if (!d.pair) continue;
      const [pa, pb] = d.pair;
      if (grp.memberIndices.includes(pa) && grp.memberIndices.includes(pb)) {
        chosen = d;
        first = friends[pa];
        second = friends[pb];
        break;
      }
    }
    const genericPool = PAIR_DIALOGUES.filter((d) => !d.pair);
    const dialogue = chosen ?? genericPool[pairDialogueCursor % genericPool.length];
    pairDialogueCursor += 1;

    if (grp.includingPlayer || forceWelcome) {
      const greeter = members.slice().sort(
        (a, b) =>
          Math.hypot(a.pos.x - lastPlayerPos.x, a.pos.z - lastPlayerPos.z) -
          Math.hypot(b.pos.x - lastPlayerPos.x, b.pos.z - lastPlayerPos.z)
      )[0];
      const welcomeLine = GROUP_WELCOME_SIAM[welcomeCursor % GROUP_WELCOME_SIAM.length];
      welcomeCursor += 1;
      greeter.waveTimer = 1.5;
      greeter.talkTimer = 2.2;
      lastSpeakerIndex = greeter.index;
      emitSparkle(greeter, 0xfde68a, 10);
      onSpeak(greeter.profile.name, welcomeLine);

      const speakerA = members.find((m) => m.index !== greeter.index) ?? first;
      const speakerB =
        members.find((m) => m.index !== greeter.index && m.index !== speakerA.index) ?? second;
      const followUp =
        members.length >= 3
          ? GROUP_CHIME_INS[groupChimeCursor % GROUP_CHIME_INS.length]
          : dialogue.b;
      if (members.length >= 3) groupChimeCursor += 1;

      skitQueue = [
        {
          friendIndex: speakerA.index,
          text: dialogue.a,
          delay: SKIT_SPACING,
          sparkle: true,
        },
        {
          friendIndex: speakerB.index,
          text: followUp,
          delay: SKIT_SPACING,
          sparkle: false,
        },
      ];
      skitTimer = SKIT_SPACING;
      pairChatToastCooldown = 4.5;
      ambientTimer = Math.max(ambientTimer, 7.5);
      return;
    }

    const third = members.find((m) => m.index !== first.index && m.index !== second.index);

    first.talkTimer = 2.2;
    lastSpeakerIndex = first.index;
    emitSparkle(first, 0xbae6fd, 6);
    onSpeak(first.profile.name, dialogue.a);

    skitQueue = [
      {
        friendIndex: second.index,
        text: dialogue.b,
        delay: SKIT_SPACING,
        sparkle: true,
      },
    ];
    if (third) {
      const chime =
        dialogue.c ?? GROUP_CHIME_INS[groupChimeCursor % GROUP_CHIME_INS.length];
      groupChimeCursor += 1;
      skitQueue.push({
        friendIndex: third.index,
        text: chime,
        delay: SKIT_SPACING,
        sparkle: true,
      });
    } else if (dialogue.c) {
      skitQueue.push({
        friendIndex: first.index,
        text: dialogue.c,
        delay: SKIT_SPACING,
        sparkle: false,
      });
    }
    skitTimer = SKIT_SPACING;
    pairChatToastCooldown = 4.5;
    ambientTimer = Math.max(ambientTimer, 7.5);
  };

  const pickMingleTarget = (friend: FriendEntity, playerPos: THREE.Vector3): THREE.Vector3 => {
    const candidates: THREE.Vector3[] = [];
    // Prefer strolling near Siam when Siam is hanging out near the plaza
    const playerInArea =
      playerPos.x >= -78 && playerPos.x <= -46 && playerPos.z >= -340 && playerPos.z <= -310;
    if (playerInArea) {
      const angles = [0.4, -0.4, 1.1, -1.1, Math.PI - 0.5, -Math.PI + 0.5, 0, Math.PI];
      for (const a of angles) {
        const cx = playerPos.x + Math.sin(a) * 2.4;
        const cz = playerPos.z + Math.cos(a) * 2.4;
        if (isSafeMinglePoint(cx, cz)) {
          candidates.push(makeWaypoint(cx, cz));
        }
      }
      if (candidates.length > 0 && Math.random() < 0.72) {
        return candidates[Math.floor(Math.random() * candidates.length)];
      }
    }

    // Scenic safe stroll spots framing the ends & north/south edges of the long table
    const fallbacks: Array<[number, number]> = [
      [WEST_CLEAR_X - 0.9, -317.5],
      [EAST_CLEAR_X + 0.9, -317.5],
      [-66.5, -321.5],
      [-57.5, -321.5],
      [-62.0, -321.2],
      [-64.8, -313.6],
      [-59.2, -313.6],
      [-70.6, -320.2],
      [-53.4, -320.2],
    ];
    const safeFallbacks = fallbacks.filter(([x, z]) => isSafeMinglePoint(x, z));
    if (safeFallbacks.length === 0) {
      return makeWaypoint(WEST_CLEAR_X - 0.8, -317.5);
    }
    // Avoid picking right next to the friend's own seat if possible
    const sorted = safeFallbacks.slice().sort((a, b) => {
      const da = Math.hypot(a[0] - friend.seatPos.x, a[1] - friend.seatPos.z);
      const db = Math.hypot(b[0] - friend.seatPos.x, b[1] - friend.seatPos.z);
      return da - db;
    });
    const pickPool = sorted.slice(0, Math.max(3, Math.floor(sorted.length * 0.7)));
    const [px, pz] = pickPool[Math.floor(Math.random() * pickPool.length)];
    return makeWaypoint(px, pz);
  };

  const updateMovement = (
    friend: FriendEntity,
    dt: number,
    playerPos: THREE.Vector3,
    onSpeak: (name: string, text: string) => void
  ) => {
    const activeTarget = friend.waypoints.length > 0 ? friend.waypoints[0] : friend.targetPos;
    const toTargetX = activeTarget.x - friend.pos.x;
    const toTargetZ = activeTarget.z - friend.pos.z;
    const dist = Math.hypot(toTargetX, toTargetZ);

    if (dist <= 0.1) {
      friend.pos.x = activeTarget.x;
      friend.pos.z = activeTarget.z;

      if (friend.waypoints.length > 1) {
        friend.waypoints.shift();
        const groundY = getGroundY(friend.pos.x, friend.pos.z);
        friend.pos.y += (groundY - friend.pos.y) * Math.min(1, dt * 16);
        friend.moving = true;
        return;
      }

      // Arrived at final destination!
      friend.waypoints = [];
      friend.pos.x = friend.targetPos.x;
      friend.pos.z = friend.targetPos.z;
      const groundY = getGroundY(friend.pos.x, friend.pos.z);
      friend.pos.y += (groundY - friend.pos.y) * Math.min(1, dt * 14);
      const wasMoving = friend.moving;
      friend.moving = false;

      if (wasMoving && formation === 'roam') {
        const grp = mingleGroups.find((g) => g.id === friend.mingleGroupId);
        friend.roamState = 'chatting_friend';
        friend.roamTimer = 999;
        if (grp) {
          friend.targetYaw = Math.atan2(
            -(grp.center.x - friend.pos.x),
            -(grp.center.z - friend.pos.z)
          );
        }
        friend.turnTimer = 0;
        friend.talkTimer = 1.4;
      }

      if (wasMoving && formation === 'cafe') {
        if (friend.mingleState === 'walking_out') {
          friend.mingleState = 'mingling';
          friend.mingleTimer = 4.2 + Math.random() * 0.8;
          friend.waveTimer = 1.9;
          friend.talkTimer = 2.4;
          lastSpeakerIndex = friend.index;
          const dxP = playerPos.x - friend.pos.x;
          const dzP = playerPos.z - friend.pos.z;
          const playerNear = dxP * dxP + dzP * dzP < 12 * 12;
          if (playerNear) {
            friend.targetYaw = Math.atan2(-dxP, -dzP);
          } else {
            friend.targetYaw = Math.atan2(-(-62 - friend.pos.x), -(TABLE_CENTER_Z - friend.pos.z));
          }
          friend.turnTargetYaw = friend.targetYaw;
          friend.turnTimer = 3.0;
          emitSparkle(friend, 0xfef08a, 8);
          const line = MINGLE_STROLL_LINES[mingleLineCursor % MINGLE_STROLL_LINES.length];
          mingleLineCursor += 1;
          ambientTimer = Math.max(ambientTimer, 6.0);
          onSpeak(friend.profile.name, line);
        } else if (friend.mingleState === 'walking_back') {
          friend.mingleState = friend.anchorSeated ? 'seated' : 'mingling';
          friend.turnTimer = 0;
          friend.targetYaw = friend.seatYaw;
        }
      }

      const isSeatedNow =
        friend.anchorSeated && !friend.moving && friend.mingleState === 'seated';
      // Seated friends stay oriented cleanly facing across the table (heads turn toward speaker/Siam!)
      const desiredYaw = isSeatedNow
        ? friend.seatYaw
        : friend.turnTimer > 0
          ? friend.turnTargetYaw
          : friend.targetYaw;
      friend.yaw = lerpAngle(friend.yaw, desiredYaw, 1 - Math.exp(-8.5 * dt));
      return;
    }

    friend.moving = true;
    let steerX = toTargetX / dist;
    let steerZ = toTargetZ / dist;

    // Steer gently around Theaterplatz fountain at (-62, -327)
    const dSegSq = distSqToSegment2D(
      FOUNTAIN_X,
      FOUNTAIN_Z,
      friend.pos.x,
      friend.pos.z,
      activeTarget.x,
      activeTarget.z
    );
    const fx = friend.pos.x - FOUNTAIN_X;
    const fz = friend.pos.z - FOUNTAIN_Z;
    const fDist = Math.hypot(fx, fz);

    if (dSegSq < FOUNTAIN_STEER_RADIUS * FOUNTAIN_STEER_RADIUS && fDist > 0.01) {
      // Smooth outward tangent direction around the fountain (never stalls on opposite side)
      const nx = fx / fDist;
      const nz = fz / fDist;
      const t1x = -nz;
      const t1z = nx;
      const t2x = nz;
      const t2z = -nx;
      const dot1 = t1x * steerX + t1z * steerZ;
      const dot2 = t2x * steerX + t2z * steerZ;
      const tx = dot1 >= dot2 ? t1x : t2x;
      const tz = dot1 >= dot2 ? t1z : t2z;

      const pushOut = fDist < FOUNTAIN_DETOUR_RADIUS ? 0.55 : 0.15;
      let ax = tx + nx * pushOut;
      let az = tz + nz * pushOut;
      const aLen = Math.hypot(ax, az);
      if (aLen > 1e-4) {
        ax /= aLen;
        az /= aLen;
      }
      const blend = THREE.MathUtils.clamp((FOUNTAIN_DETOUR_RADIUS + 2.0 - fDist) / 2.6, 0.45, 0.96);
      steerX = THREE.MathUtils.lerp(steerX, ax, blend);
      steerZ = THREE.MathUtils.lerp(steerZ, az, blend);
      const sLen = Math.hypot(steerX, steerZ);
      if (sLen > 1e-4) {
        steerX /= sLen;
        steerZ /= sLen;
      }
    }

    // Stronger personal-space separation steering while strolling in Mingle ('roam') mode
    if (formation === 'roam') {
      let sepX = 0;
      let sepZ = 0;
      for (const other of friends) {
        if (other.index === friend.index) continue;
        const ox = friend.pos.x - other.pos.x;
        const oz = friend.pos.z - other.pos.z;
        const oDist = Math.hypot(ox, oz);
        if (oDist > 0.01 && oDist < 1.8) {
          const push = (1.8 - oDist) / 1.8;
          sepX += (ox / oDist) * push * 1.15;
          sepZ += (oz / oDist) * push * 1.15;
        }
      }
      // Also steer gently around Siam
      const px = friend.pos.x - playerPos.x;
      const pz = friend.pos.z - playerPos.z;
      const pDist = Math.hypot(px, pz);
      if (pDist > 0.01 && pDist < 1.5) {
        const push = (1.5 - pDist) / 1.5;
        sepX += (px / pDist) * push * 0.9;
        sepZ += (pz / pDist) * push * 0.9;
      }
      if (sepX !== 0 || sepZ !== 0) {
        steerX += sepX;
        steerZ += sepZ;
        const sLen = Math.hypot(steerX, steerZ);
        if (sLen > 1e-4) {
          steerX /= sLen;
          steerZ /= sLen;
        }
      }
    }

    const isIntermediateWaypoint = friend.waypoints.length > 1;
    const baseSpeed =
      formation === 'cafe' ? 3.2 : formation === 'roam' ? ROAM_WALK_SPEED : WALK_SPEED;
    const speed =
      !isIntermediateWaypoint && dist < 1.2 ? baseSpeed * Math.max(0.45, dist / 1.2) : baseSpeed;
    const step = Math.min(dist, speed * dt);
    friend.pos.x += steerX * step;
    friend.pos.z += steerZ * step;

    // Hard safety push outside fountain basin
    const postFx = friend.pos.x - FOUNTAIN_X;
    const postFz = friend.pos.z - FOUNTAIN_Z;
    const postFDist = Math.hypot(postFx, postFz);
    if (postFDist < FOUNTAIN_SAFE_RADIUS && postFDist > 1e-4) {
      friend.pos.x = FOUNTAIN_X + (postFx / postFDist) * FOUNTAIN_SAFE_RADIUS;
      friend.pos.z = FOUNTAIN_Z + (postFz / postFDist) * FOUNTAIN_SAFE_RADIUS;
    }

    // Hard safety push outside the long dining table when traversing intermediate waypoints
    // (skip when stepping straight back off a bench seat so there is zero snap!)
    const isBenchStep =
      friend.mingleState === 'walking_out' &&
      Math.abs(friend.pos.x - friend.seatPos.x) < 0.25 &&
      Math.abs(friend.pos.z - friend.seatPos.z) < 1.25;
    if (isIntermediateWaypoint && !isBenchStep && isInsideTableBox(friend.pos.x, friend.pos.z, 0)) {
      const distN = Math.abs(friend.pos.z - TABLE_MIN_Z);
      const distS = Math.abs(TABLE_MAX_Z - friend.pos.z);
      const distW = Math.abs(friend.pos.x - TABLE_MIN_X);
      const distE = Math.abs(TABLE_MAX_X - friend.pos.x);
      const minD = Math.min(distN, distS, distW, distE);
      if (minD === distN) friend.pos.z = TABLE_MIN_Z - 0.15;
      else if (minD === distS) friend.pos.z = TABLE_MAX_Z + 0.15;
      else if (minD === distW) friend.pos.x = TABLE_MIN_X - 0.15;
      else friend.pos.x = TABLE_MAX_X + 0.15;
    }

    const groundY = getGroundY(friend.pos.x, friend.pos.z);
    friend.pos.y += (groundY - friend.pos.y) * Math.min(1, dt * 16);

    const moveYaw = Math.atan2(-steerX, -steerZ);
    friend.yaw = lerpAngle(friend.yaw, moveYaw, 1 - Math.exp(-11 * dt));
    friend.walkCycle += dt * (speed * 2.15);
  };

  const animateFriend = (friend: FriendEntity, elapsed: number, playerPos: THREE.Vector3) => {
    const p = friend.idlePhase;
    const isPhoto = formation === 'photo';
    const isTalking = friend.talkTimer > 0;
    const isWaving = friend.waveTimer > 0 || groupWaveTimer > 0;

    // Smooth torso/limb defaults
    if (friend.moving) {
      const s = Math.sin(friend.walkCycle);
      const bob = Math.abs(Math.cos(friend.walkCycle)) * 0.055;
      friend.charGroup.position.y = bob;
      friend.torsoPivot.rotation.set(0.08, s * 0.07, -s * 0.03);
      friend.headPivot.rotation.set(-0.04, -s * 0.05, 0);

      friend.leftLegPivot.rotation.set(s * 0.62, 0, 0);
      friend.rightLegPivot.rotation.set(-s * 0.62, 0, 0);
      friend.leftKneePivot.rotation.set(Math.max(0, -s) * -0.58, 0, 0);
      friend.rightKneePivot.rotation.set(Math.max(0, s) * -0.58, 0, 0);

      if (friend.profile.style === 'rajeet') {
        // Keep hands nicely over laptop while walking
        friend.leftArmPivot.rotation.set(0.75, 0, -0.14);
        friend.rightArmPivot.rotation.set(0.75, 0, 0.14);
        friend.leftForearmPivot.rotation.set(0.65, 0.18, 0);
        friend.rightForearmPivot.rotation.set(0.65, -0.18, 0);
      } else if (friend.profile.style === 'swapnil') {
        // Cradles guitar while walking
        friend.leftArmPivot.rotation.set(0.55, 0.25, -0.1);
        friend.leftForearmPivot.rotation.set(0.72, 0.2, 0);
        friend.rightArmPivot.rotation.set(0.45, -0.2, 0.12);
        friend.rightForearmPivot.rotation.set(0.68, -0.2, 0);
      } else {
        friend.leftArmPivot.rotation.set(-s * 0.45, 0, -0.06);
        friend.rightArmPivot.rotation.set(s * 0.45, 0, 0.06);
        friend.leftForearmPivot.rotation.set(0.28 + Math.max(0, s) * 0.2, 0, 0);
        friend.rightForearmPivot.rotation.set(0.28 + Math.max(0, -s) * 0.2, 0, 0);
      }
      return;
    }

    // Standing / seated arrived poses
    const isSeatedPose =
      friend.anchorSeated && !friend.moving && friend.mingleState === 'seated';
    const talkBounce = isTalking ? Math.abs(Math.sin(elapsed * 8.5 + p)) * (isSeatedPose ? 0.016 : 0.032) : 0;

    if (isSeatedPose) {
      // Articulated seated pose cleanly at the long dining table (knees under/at table, facing forward)
      friend.charGroup.position.y = -0.22 + Math.sin(elapsed * 1.9 + p) * 0.008 + talkBounce;
      friend.leftLegPivot.rotation.set(1.48, 0, 0);
      friend.rightLegPivot.rotation.set(1.48, 0, 0);
      friend.leftKneePivot.rotation.set(-1.48, 0, 0);
      friend.rightKneePivot.rotation.set(-1.48, 0, 0);
    } else {
      friend.charGroup.position.y = Math.sin(elapsed * 1.9 + p) * 0.012 + talkBounce;
      friend.leftLegPivot.rotation.set(0, 0, 0);
      friend.rightLegPivot.rotation.set(0, 0, 0);
      friend.leftKneePivot.rotation.set(0, 0, 0);
      friend.rightKneePivot.rotation.set(0, 0, 0);
    }

    // Base breathing torso & gentle head gaze
    let torsoX = Math.sin(elapsed * 1.6 + p) * 0.02;
    let torsoY = Math.sin(elapsed * 0.9 + p) * 0.035;
    let torsoZ = Math.sin(elapsed * 1.1 + p) * 0.02;
    let headX = Math.sin(elapsed * 1.3 + p) * 0.03;
    let headY = Math.sin(elapsed * 0.75 + p) * 0.08;
    let headZ = Math.sin(elapsed * 1.05 + p) * 0.03;

    // Gentle default relaxed arms
    let lArmX = 0.06;
    let lArmY = 0;
    let lArmZ = -0.1;
    let lForeX = 0.2;
    let lForeY = 0;

    let rArmX = 0.06;
    let rArmY = 0;
    let rArmZ = 0.1;
    let rForeX = 0.2;
    let rForeY = 0;

    if (isPhoto) {
      // Cozy tight 3-tier seated step huddle facing Siam's close-up selfie lens!
      friend.charGroup.position.y = -0.22 + Math.sin(elapsed * 1.9 + p) * 0.008;
      friend.leftLegPivot.rotation.set(1.48, 0, 0);
      friend.rightLegPivot.rotation.set(1.48, 0, 0);
      friend.leftKneePivot.rotation.set(-1.48, 0, 0);
      friend.rightKneePivot.rotation.set(-1.48, 0, 0);

      switch (friend.index) {
        case 0: {
          // Anas: warm lean toward Sooha, relaxed smile
          torsoX = -0.06; torsoZ = -0.1; headZ = -0.06;
          lArmX = 0.45; lForeX = 0.5;
          rArmX = 0.35; rArmZ = 0.2; rForeX = 0.55;
          break;
        }
        case 1: {
          // Sooha: cute lean toward Anas + gentle wave
          torsoX = -0.05; torsoZ = 0.12; headZ = 0.12;
          lArmX = 0.32; lForeX = 0.55;
          rArmX = 0.42; rArmZ = 1.65 + Math.sin(elapsed * 4.2 + p) * 0.12; rForeX = 0.28;
          break;
        }
        case 2: {
          // Jannatul: cozy smile leaning slightly forward, notebook on lap
          torsoX = -0.08; headZ = -0.06;
          lArmX = 0.55; lForeX = 0.65;
          rArmX = 0.48; rForeX = 0.55;
          break;
        }
        case 3: {
          // Aurpy: friendly head tilt & playful peace wave
          torsoZ = -0.06; headZ = 0.09;
          lArmX = 0.35; lForeX = 0.58;
          rArmX = 0.4; rArmZ = 1.85 + Math.sin(elapsed * 4.8 + p) * 0.12; rForeX = 0.22;
          break;
        }
        case 4: {
          // Rajeet: grinning warmly right behind Siam's shoulder!
          torsoX = -0.1; headX = -0.04; headZ = 0.05;
          lArmX = 0.62; lForeX = 0.58;
          rArmX = 0.62; rForeX = 0.58;
          break;
        }
        case 5: {
          // Shakil: beside Mahi raising a friendly cha toast!
          torsoX = -0.06; headZ = -0.06;
          lArmX = 0.32; lForeX = 0.55;
          rArmX = 1.05; rArmZ = 0.26; rForeX = 0.42;
          break;
        }
        case 6: {
          // Swapnil: top step cradling guitar with a relaxed grin
          torsoX = -0.06; headZ = 0.06;
          lArmX = 0.55; lArmY = 0.2; lForeX = 0.72;
          rArmX = 0.48; rArmY = -0.2; rForeX = 0.62;
          break;
        }
        case 7: {
          // Jobayer: top step with Mizan & Swapnil raising compact camera
          torsoX = -0.08; headZ = -0.05;
          lArmX = 0.45; lForeX = 0.55;
          rArmX = 0.92; rArmZ = 0.18; rForeX = 0.55;
          break;
        }
        case 8: {
          // Mahi: beside Shakil leaning in happily with cheerful wave
          torsoX = -0.08; torsoZ = -0.06; headZ = 0.08;
          lArmX = 0.35; lForeX = 0.55;
          rArmX = 0.35; rArmZ = 2.15 + Math.sin(elapsed * 5.0 + p) * 0.14; rForeX = 0.18;
          break;
        }
        case 9:
        default: {
          // Mizan: top step between Swapnil & Jobayer with friendly nod
          torsoX = -0.08; headX = -0.03; headZ = 0.04;
          lArmX = 0.42; lForeX = 0.55;
          rArmX = 0.42; rArmZ = 0.32; rForeX = 0.55;
          break;
        }
      }

      // Lock every friend's torso steady & gaze directly toward Siam & his phone lens
      torsoY = 0;
      const pdx = playerPos.x - 0.2 - friend.pos.x;
      const pdz = playerPos.z + 0.3 - friend.pos.z;
      if (pdx * pdx + pdz * pdz > 0.04) {
        const toSiam = Math.atan2(-pdx, -pdz);
        const relYaw = wrapAngle(toSiam - friend.yaw);
        headY = THREE.MathUtils.clamp(relYaw, -0.78, 0.78);
      }
    } else {
      // Signature expressive idle animations
      switch (friend.activity) {
        case 'teach': {
          // Anas: lively lecturing right-hand gestures while holding mini clipboard
          lArmX = 0.55;
          lArmZ = -0.12;
          lForeX = 0.62;
          rArmX = 0.45 + Math.sin(elapsed * 3.1 + p) * 0.28;
          rArmZ = 0.26 + Math.cos(elapsed * 2.2 + p) * 0.16;
          rForeX = 0.58 + Math.sin(elapsed * 4.2 + p) * 0.26;
          headX = Math.sin(elapsed * 2.4 + p) * 0.08;
          torsoY = Math.sin(elapsed * 1.4 + p) * 0.12;
          break;
        }
        case 'couple': {
          // Sooha: playful amused head tilt & warm conversational hand beside Anas
          headZ = 0.11 + Math.sin(elapsed * 1.9 + p) * 0.06;
          headX = Math.sin(elapsed * 2.8 + p) * 0.05;
          rArmX = 0.28 + Math.sin(elapsed * 2.2 + p) * 0.1;
          rArmZ = 0.18;
          rForeX = 0.62 + Math.sin(elapsed * 2.6 + p) * 0.15;
          lArmX = 0.18;
          lForeX = 0.42;
          torsoZ = Math.sin(elapsed * 1.3 + p) * 0.04;
          break;
        }
        case 'tech': {
          // Rajeet: rapid friendly typing hands over glowing mini silver laptop
          lArmX = 0.72 + Math.sin(elapsed * 9.5 + p) * 0.04;
          lArmZ = -0.14;
          lForeX = 0.66 + Math.sin(elapsed * 11.2 + p) * 0.08;
          lForeY = 0.2;
          rArmX = 0.72 + Math.cos(elapsed * 9.8 + p) * 0.04;
          rArmZ = 0.14;
          rForeX = 0.66 + Math.cos(elapsed * 12.1 + p) * 0.08;
          rForeY = -0.2;
          headX = 0.12 + Math.sin(elapsed * 1.6 + p) * 0.04;
          break;
        }
        case 'music': {
          // Swapnil: rhythmic acoustic guitar strum + happy head bob!
          lArmX = 0.62;
          lArmY = 0.26;
          lArmZ = -0.06;
          lForeX = 0.85;
          lForeY = 0.2;
          rArmX = 0.5 + Math.sin(elapsed * 6.8 + p) * 0.12;
          rArmY = -0.24;
          rArmZ = 0.14;
          rForeX = 0.68 + Math.sin(elapsed * 6.8 + p) * 0.22;
          rForeY = -0.22;
          headX = Math.sin(elapsed * 3.4 + p) * 0.06;
          headZ = Math.sin(elapsed * 1.7 + p) * 0.06;
          torsoZ = Math.sin(elapsed * 1.7 + p) * 0.035;
          break;
        }
        case 'camera': {
          // Jobayer: periodically lifts compact camera up toward eyes to frame Theaterplatz!
          const shotCycle = (elapsed * 0.42 + p) % 4.0;
          const lift = shotCycle < 1.3 ? Math.sin((shotCycle / 1.3) * Math.PI) : 0;
          rArmX = 0.26 + lift * 1.15;
          rArmZ = 0.12 - lift * 0.1;
          rForeX = 0.4 + lift * 0.92;
          lArmX = 0.15 + lift * 0.95;
          lArmZ = -0.14 + lift * 0.12;
          lForeX = 0.25 + lift * 0.9;
          headX = -0.02 + lift * 0.06;
          headY = Math.sin(elapsed * 0.6 + p) * (0.28 - lift * 0.22);
          break;
        }
        case 'coffee': {
          // Shakil / Jannatul: cozy sips of warm cha/coffee
          const sipCycle = (elapsed * 0.36 + p) % 4.2;
          const sip = sipCycle < 1.15 ? Math.sin((sipCycle / 1.15) * Math.PI) : 0;
          rArmX = 0.3 + sip * 0.72;
          rForeX = 0.48 + sip * 0.78;
          headX = sip * -0.08 + Math.sin(elapsed * 1.5 + p) * 0.03;
          if (friend.profile.style === 'jannatul') {
            lArmX = 0.45;
            lArmZ = -0.1;
            lForeX = 0.56;
          }
          break;
        }
        case 'chat':
        default: {
          // Aurpy / Mahi / Mizan: relaxed conversational nods & expressive gestures
          rArmX = 0.24 + Math.sin(elapsed * 2.5 + p) * 0.18;
          rArmZ = 0.16 + Math.cos(elapsed * 1.8 + p) * 0.08;
          rForeX = 0.44 + Math.sin(elapsed * 3.1 + p) * 0.18;
          lArmX = 0.14 + Math.cos(elapsed * 2.1 + p) * 0.1;
          lForeX = 0.34 + Math.cos(elapsed * 2.6 + p) * 0.12;
          headX = Math.sin(elapsed * 2.1 + p) * 0.05;
          headY = Math.sin(elapsed * 1.1 + p) * 0.14;
          break;
        }
      }
    }

    // Subtle speaking boost so you instantly spot who's telling the joke
    if (isTalking) {
      headX += Math.sin(elapsed * 11 + p) * 0.055;
      torsoX += 0.04;
      if (friend.profile.style !== 'rajeet' && friend.profile.style !== 'swapnil') {
        rArmX = Math.max(rArmX, 0.45 + Math.sin(elapsed * 6.5 + p) * 0.16);
        rForeX = Math.max(rForeX, 0.55 + Math.cos(elapsed * 7.2 + p) * 0.18);
      }
    }

    // Lively conversational arm gestures & turn-taking nods for 2, 3, or 4-person huddles
    if (
      formation === 'roam' &&
      !friend.moving &&
      (friend.roamState === 'chatting_friend' || friend.roamState === 'chatting_player')
    ) {
      let isSpeakerTurn = true;
      if (friend.roamState === 'chatting_friend' && friend.mingleGroupId >= 0) {
        const grp = mingleGroups.find((g) => g.id === friend.mingleGroupId);
        if (grp && grp.memberIndices.length > 0) {
          const activeIdx = Math.floor(elapsed * 0.45 + grp.id) % grp.memberIndices.length;
          isSpeakerTurn = grp.memberIndices[activeIdx] === friend.index;
        }
      }
      if (isSpeakerTurn) {
        headX += Math.sin(elapsed * 4.4 + p) * 0.08;
        torsoY += Math.sin(elapsed * 2.2 + p) * 0.09;
        if (friend.profile.style !== 'rajeet' && friend.profile.style !== 'swapnil') {
          rArmX = 0.42 + Math.sin(elapsed * 4.0 + p) * 0.24;
          rArmZ = 0.2 + Math.cos(elapsed * 2.6 + p) * 0.1;
          rForeX = 0.56 + Math.sin(elapsed * 4.8 + p) * 0.24;
          lArmX = 0.24 + Math.cos(elapsed * 3.0 + p) * 0.12;
          lForeX = 0.4 + Math.cos(elapsed * 3.5 + p) * 0.14;
        }
      } else {
        // Attentive listening nod
        headX += Math.sin(elapsed * 2.6 + p) * 0.06;
        torsoY += Math.sin(elapsed * 1.2 + p) * 0.03;
      }
      // When Siam has joined the circle, glance warmly toward Siam as part of the group!
      if (friend.roamState === 'chatting_friend' && friend.mingleGroupId >= 0) {
        const grp = mingleGroups.find((g) => g.id === friend.mingleGroupId);
        if (grp && grp.includingPlayer) {
          const pdx = playerPos.x - friend.pos.x;
          const pdz = playerPos.z - friend.pos.z;
          const glanceMix = isSpeakerTurn ? 0.72 : Math.max(0, Math.sin(elapsed * 0.65 + p)) * 0.65;
          if (pdx * pdx + pdz * pdz > 0.04 && glanceMix > 0.05) {
            const toSiam = Math.atan2(-pdx, -pdz);
            const relYaw = wrapAngle(toSiam - friend.yaw);
            headY = THREE.MathUtils.clamp(relYaw * glanceMix, -0.48, 0.48);
          }
        }
      }
    }

    // Look gently toward whoever spoke last, Anas/Sooha glancing at each other, or nearby Siam!
    if (
      !isPhoto &&
      !(formation === 'roam' && friend.roamState === 'chatting_friend') &&
      lastSpeakerIndex !== friend.index
    ) {
      let gazeTargetPos: THREE.Vector3 | null = null;
      let gazeMaxDistSq = isSeatedPose ? 64 : 36;
      if (isSeatedPose && lastSpeakerIndex >= 0 && lastSpeakerIndex < friends.length) {
        gazeTargetPos = friends[lastSpeakerIndex].pos;
        gazeMaxDistSq = 196;
      } else if (isSeatedPose && (friend.profile.style === 'anas' || friend.profile.style === 'sooha')) {
        const partner = friends[friend.profile.style === 'anas' ? 1 : 0];
        if (partner && Math.sin(elapsed * 0.45 + p) > 0.15) {
          gazeTargetPos = partner.pos;
          gazeMaxDistSq = 36;
        }
      }
      // Nearby player overrides gentle ambient gaze
      const pdx = playerPos.x - friend.pos.x;
      const pdz = playerPos.z - friend.pos.z;
      if (pdx * pdx + pdz * pdz < 36) {
        gazeTargetPos = playerPos;
        gazeMaxDistSq = 36;
      }
      if (gazeTargetPos && (isSeatedPose || friend.turnTimer <= 0)) {
        const dx = gazeTargetPos.x - friend.pos.x;
        const dz = gazeTargetPos.z - friend.pos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq > 0.04 && dSq < gazeMaxDistSq) {
          const toTarget = Math.atan2(-dx, -dz);
          const relYaw = wrapAngle(toTarget - friend.yaw);
          const maxAngle = isSeatedPose ? 1.35 : 1.1;
          if (Math.abs(relYaw) < maxAngle) {
            headY = THREE.MathUtils.clamp(relYaw * 0.52, -0.58, 0.58);
          }
        }
      }
    }

    // Simultaneous joyful group wave / personal greeting wave overrides right arm!
    if (isWaving) {
      const waveSwing = Math.sin(elapsed * 10.5 + p) * 0.28;
      rArmX = 0.28;
      rArmY = 0;
      rArmZ = 2.52 + waveSwing;
      rForeX = 0.16;
      rForeY = 0;
      if (
        !isSeatedPose &&
        groupWaveTimer > 0 &&
        friend.profile.style !== 'swapnil' &&
        friend.profile.style !== 'rajeet'
      ) {
        // Double-cheer celebratory jump-sway energy (only while standing!)
        friend.charGroup.position.y += Math.abs(Math.sin(elapsed * 7.2 + p)) * 0.085;
      } else if (isSeatedPose && groupWaveTimer > 0) {
        torsoX += -0.05;
        friend.charGroup.position.y += Math.abs(Math.sin(elapsed * 6.5 + p)) * 0.018;
      }
    }

    friend.torsoPivot.rotation.set(torsoX, torsoY, torsoZ);
    friend.headPivot.rotation.set(headX, headY, headZ);
    friend.leftArmPivot.rotation.set(lArmX, lArmY, lArmZ);
    friend.leftForearmPivot.rotation.set(lForeX, lForeY, 0);
    friend.rightArmPivot.rotation.set(rArmX, rArmY, rArmZ);
    friend.rightForearmPivot.rotation.set(rForeX, rForeY, 0);
  };

  const update = (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    inPlaza: boolean,
    onSpeak: (name: string, text: string) => void
  ): void => {
    const safeDt = Math.min(dt, 0.05);
    lastOnSpeak = onSpeak;
    lastPlayerPos.copy(playerPos);

    if (groupWaveTimer > 0) {
      groupWaveTimer = Math.max(0, groupWaveTimer - safeDt);
    }
    if (pairChatToastCooldown > 0) {
      pairChatToastCooldown = Math.max(0, pairChatToastCooldown - safeDt);
    }
    if (playerApproachToastCooldown > 0) {
      playerApproachToastCooldown = Math.max(0, playerApproachToastCooldown - safeDt);
    }

    // Process queued comedy skit lines (zero setTimeout leaks!)
    if (skitQueue.length > 0) {
      skitTimer -= safeDt;
      if (skitTimer <= 0) {
        const next = skitQueue.shift()!;
        const speaker = friends[next.friendIndex];
        speaker.talkTimer = 2.3;
        lastSpeakerIndex = speaker.index;
        if (next.sparkle) {
          emitSparkle(speaker, 0xfde68a, 10);
        }
        onSpeak(speaker.profile.name, next.text);
        if (skitQueue.length > 0) {
          skitTimer = skitQueue[0].delay;
        }
      }
    } else if (inPlaza && formation === 'cafe') {
      // Ambient table banter every 7.5–10s (skipped in Mingle so toasts are earshot-only!)
      ambientTimer -= safeDt;
      if (ambientTimer <= 0) {
        const present = friends.filter((fr) => !fr.onStreet);
        if (present.length > 0) {
          const speaker = present[ambientCursor % present.length];
          ambientCursor += 1;
          const line = speaker.profile.lines[speaker.lineCursor % speaker.profile.lines.length];
          speaker.lineCursor += 1;
          speaker.talkTimer = 2.4;
          lastSpeakerIndex = speaker.index;
          emitSparkle(speaker, 0xbae6fd, 6);
          onSpeak(speaker.profile.name, line);
        }
        ambientTimer = 7.5 + ((ambientCursor * 1.37) % 2.5);
      }
    }

    // Natural street-excursion rotation when Siam is outside Theaterplatz
    if (!inPlaza && formation !== 'photo' && getStreetNames().length === 0) {
      streetRotationTimer -= safeDt;
      if (streetRotationTimer <= 0) {
        const pickPool = friends.slice().sort(() => Math.random() - 0.5).slice(0, 2);
        pickPool.forEach((fr, idx) => sendFriendToStreet(fr, idx));
        if (formation === 'roam') {
          initRandomMingleGroups(false);
        }
        streetRotationTimer = 60 + Math.random() * 20;
      }
    }

    // Casual living mingling while seated at the long table (max 1–2 friends up at once!)
    if (formation === 'cafe' && inPlaza) {
      cafeMingleCooldown -= safeDt;
      if (cafeMingleCooldown <= 0) {
        const activeMinglers = friends.filter(
          (fr) => !fr.onStreet && fr.mingleState !== 'seated'
        ).length;
        if (activeMinglers < MAX_CAFE_MINGLERS) {
          const seatedPool = friends.filter(
            (fr) => !fr.onStreet && fr.anchorSeated && fr.mingleState === 'seated' && !fr.moving
          );
          if (seatedPool.length > 0) {
            const chosen = seatedPool[Math.floor(Math.random() * seatedPool.length)];
            const strollTarget = pickMingleTarget(chosen, playerPos);
            chosen.waypoints = buildWaypoints(
              chosen.pos.x,
              chosen.pos.z,
              true,
              strollTarget.x,
              strollTarget.z,
              false
            );
            chosen.targetPos.copy(strollTarget);
            chosen.targetYaw = Math.atan2(
              -(playerPos.x - strollTarget.x),
              -(playerPos.z - strollTarget.z)
            );
            chosen.mingleState = 'walking_out';
            chosen.moving = true;
            chosen.turnTimer = 0;
          }
        }
        cafeMingleCooldown = 10.0 + Math.random() * 4.0;
      }
    }

    // Cozy Mingle groups of 2, 3, or 4: open up to include Siam + earshot listening + occasional group-hopping
    if (formation === 'roam') {
      // Find the single closest group within 3.8m so only one circle opens for Siam at a time
      let activeJoinGroup: MingleGroup | null = null;
      let bestJoinDist = 3.8;
      if (inPlaza) {
        for (const grp of mingleGroups) {
          const d = Math.hypot(playerPos.x - grp.center.x, playerPos.z - grp.center.z);
          if (d <= bestJoinDist) {
            bestJoinDist = d;
            activeJoinGroup = grp;
          }
        }
      }

      for (const grp of mingleGroups) {
        if (grp.listenCooldown > 0) {
          grp.listenCooldown = Math.max(0, grp.listenCooldown - safeDt);
        }
        const distToPlayer = Math.hypot(
          playerPos.x - grp.center.x,
          playerPos.z - grp.center.z
        );

        // Open circle to make room for Siam when Siam walks up; close back up when Siam leaves
        if (activeJoinGroup && grp.id === activeJoinGroup.id) {
          const curAngle = Math.atan2(
            playerPos.z - grp.center.z,
            playerPos.x - grp.center.x
          );
          if (!grp.includingPlayer) {
            grp.includingPlayer = true;
            grp.playerAngle = curAngle;
            assignGroupSlots(grp, false);
            const greeter = grp.memberIndices
              .map((idx) => friends[idx])
              .sort(
                (a, b) =>
                  Math.hypot(a.pos.x - playerPos.x, a.pos.z - playerPos.z) -
                  Math.hypot(b.pos.x - playerPos.x, b.pos.z - playerPos.z)
              )[0];
            if (greeter) greeter.waveTimer = 1.5;
          } else if (Math.abs(wrapAngle(curAngle - grp.playerAngle)) > 0.85) {
            grp.playerAngle = curAngle;
            assignGroupSlots(grp, false);
          }
        } else if (grp.includingPlayer && (!inPlaza || distToPlayer > 4.9 || activeJoinGroup !== null)) {
          grp.includingPlayer = false;
          assignGroupSlots(grp, false);
        }

        const arrivedCount = grp.memberIndices.filter((idx) => {
          const fr = friends[idx];
          return fr && !fr.moving && fr.roamState === 'chatting_friend';
        }).length;
        if (inPlaza && (arrivedCount >= 2 || grp.includingPlayer)) {
          if (
            distToPlayer <= 4.8 &&
            skitQueue.length === 0 &&
            pairChatToastCooldown <= 0 &&
            grp.listenCooldown <= 0
          ) {
            sound.playLaughChime();
            triggerGroupDialogue(grp, onSpeak);
            grp.listenCooldown = 11.5;
          }
        }
      }

      // Casual group-hopping every 7.5–11.5s (keeps all groups strictly sized 2, 3, or 4!)
      groupHopTimer -= safeDt;
      if (groupHopTimer <= 0 && mingleGroups.length >= 2) {
        const donors = mingleGroups.filter((g) => {
          if (g.memberIndices.length < 3 || g.includingPlayer) return false;
          const playerListening =
            Math.hypot(playerPos.x - g.center.x, playerPos.z - g.center.z) <= 4.8;
          if (playerListening) return false;
          return g.memberIndices.some(
            (idx) => !friends[idx].moving && friends[idx].roamState === 'chatting_friend'
          );
        });
        if (donors.length > 0) {
          const donor = donors[Math.floor(Math.random() * donors.length)];
          const recipients = mingleGroups.filter(
            (g) => g.id !== donor.id && g.memberIndices.length <= 3
          );
          if (recipients.length > 0) {
            const recipient = recipients[Math.floor(Math.random() * recipients.length)];
            const candidates = donor.memberIndices.filter(
              (idx) => !friends[idx].moving && friends[idx].roamState === 'chatting_friend'
            );
            const hopperIdx = candidates[Math.floor(Math.random() * candidates.length)];
            donor.memberIndices = donor.memberIndices.filter((idx) => idx !== hopperIdx);
            recipient.memberIndices.push(hopperIdx);
            assignGroupSlots(donor, false);
            assignGroupSlots(recipient, false);
          }
        }
        groupHopTimer = 7.5 + Math.random() * 4.0;
      }
    }

    for (const friend of friends) {
      if (friend.waveTimer > 0) friend.waveTimer = Math.max(0, friend.waveTimer - safeDt);
      if (friend.talkTimer > 0) friend.talkTimer = Math.max(0, friend.talkTimer - safeDt);
      if (friend.turnTimer > 0) friend.turnTimer = Math.max(0, friend.turnTimer - safeDt);
      if (friend.playerGreetCooldown > 0) {
        friend.playerGreetCooldown = Math.max(0, friend.playerGreetCooldown - safeDt);
      }
      if (friend.pairListenCooldown > 0) {
        friend.pairListenCooldown = Math.max(0, friend.pairListenCooldown - safeDt);
      }
      if (friend.streetGreetCooldown > 0) {
        friend.streetGreetCooldown = Math.max(0, friend.streetGreetCooldown - safeDt);
      }

      if (friend.onStreet) {
        const route = STREET_ROUTES[friend.streetRouteIndex % STREET_ROUTES.length];
        const pdx = playerPos.x - friend.pos.x;
        const pdz = playerPos.z - friend.pos.z;
        const pDist = Math.hypot(pdx, pdz);

        if (pDist <= 5.2) {
          friend.moving = false;
          friend.targetYaw = Math.atan2(-pdx, -pdz);
          friend.yaw = lerpAngle(friend.yaw, friend.targetYaw, 1 - Math.exp(-7 * safeDt));
          friend.waveTimer = Math.max(friend.waveTimer, 1.2);
          if (friend.streetGreetCooldown <= 0 && playerApproachToastCooldown <= 0) {
            friend.streetGreetCooldown = 14.0;
            playerApproachToastCooldown = 3.2;
            const pool = STREET_LINES_BY_STYLE[friend.profile.style];
            const line = pool[friend.streetLineCursor % pool.length];
            friend.streetLineCursor += 1;
            sound.playLaughChime();
            emitSparkle(friend, 0xfde68a, 8);
            onSpeak(friend.profile.name, line);
          }
        } else if (friend.streetPauseTimer > 0) {
          friend.streetPauseTimer -= safeDt;
          friend.moving = false;
        } else {
          const speed = 1.85;
          friend.moving = true;
          friend.pos.x = THREE.MathUtils.lerp(friend.pos.x, route.x, 1 - Math.exp(-4 * safeDt));
          friend.pos.z += friend.streetDir * speed * safeDt;
          friend.pos.y = route.y;
          friend.walkCycle += safeDt * (speed * 2.15);

          if (friend.pos.z <= route.minZ) {
            friend.pos.z = route.minZ;
            friend.streetDir = 1;
            friend.streetPauseTimer = 2.5 + Math.random() * 2.0;
          } else if (friend.pos.z >= route.maxZ) {
            friend.pos.z = route.maxZ;
            friend.streetDir = -1;
            friend.streetPauseTimer = 2.5 + Math.random() * 2.0;
          }
          friend.targetYaw = friend.streetDir < 0 ? 0 : Math.PI;
          friend.yaw = lerpAngle(friend.yaw, friend.targetYaw, 1 - Math.exp(-7.5 * safeDt));
        }

        animateFriend(friend, elapsed, playerPos);
        continue;
      }

      if (formation === 'roam') {
        const pdx = playerPos.x - friend.pos.x;
        const pdz = playerPos.z - friend.pos.z;
        const pDist = Math.hypot(pdx, pdz);

        // Solo walker proximity greeting when walking between groups
        if (
          inPlaza &&
          friend.moving &&
          pDist <= 2.8 &&
          friend.roamState !== 'chatting_player' &&
          friend.playerGreetCooldown <= 0
        ) {
          friend.moving = false;
          friend.waypoints = [];
          friend.roamState = 'chatting_player';
          friend.roamTimer = 3.4;
          friend.playerGreetCooldown = 12.0;
          friend.waveTimer = 1.6;
          friend.talkTimer = 2.4;
          friend.turnTimer = 0;
          friend.targetYaw = Math.atan2(-pdx, -pdz);
          lastSpeakerIndex = friend.index;
          if (skitQueue.length === 0 && playerApproachToastCooldown <= 0) {
            const line =
              friend.profile.chatLines[friend.chatCursor % friend.profile.chatLines.length];
            friend.chatCursor += 1;
            sound.playLaughChime();
            emitSparkle(friend, 0xfde68a, 10);
            onSpeak(friend.profile.name, line);
            playerApproachToastCooldown = 3.2;
          }
        }

        if (friend.roamState === 'chatting_player' && !friend.moving) {
          friend.roamTimer -= safeDt;
          friend.targetYaw = Math.atan2(-pdx, -pdz);
          if (pDist > 4.2 || friend.roamTimer <= 0) {
            friend.waveTimer = 0.8;
            const grp = mingleGroups.find((g) => g.id === friend.mingleGroupId);
            if (grp) {
              assignGroupSlots(grp, false);
            }
          }
        } else if (friend.roamState === 'chatting_friend' && !friend.moving) {
          const grp = mingleGroups.find((g) => g.id === friend.mingleGroupId);
          if (grp) {
            friend.targetYaw = Math.atan2(
              -(grp.center.x - friend.pos.x),
              -(grp.center.z - friend.pos.z)
            );
          }
        }
      }

      // Handle lingering duration before walking smoothly back around the table to their seat
      if (formation === 'cafe' && friend.mingleState === 'mingling' && !friend.moving) {
        friend.mingleTimer -= safeDt;
        const dxP = playerPos.x - friend.pos.x;
        const dzP = playerPos.z - friend.pos.z;
        if (dxP * dxP + dzP * dzP < 10 * 10) {
          friend.targetYaw = Math.atan2(-dxP, -dzP);
        }
        if (friend.mingleTimer <= 0) {
          friend.waypoints = buildWaypoints(
            friend.pos.x,
            friend.pos.z,
            false,
            friend.seatPos.x,
            friend.seatPos.z,
            friend.anchorSeated
          );
          friend.targetPos.copy(friend.seatPos);
          friend.targetYaw = friend.seatYaw;
          friend.mingleState = 'walking_back';
          friend.moving = true;
          friend.turnTimer = 0;
        }
      }

      updateMovement(friend, safeDt, playerPos, onSpeak);
      animateFriend(friend, elapsed, playerPos);
    }

    // Hard personal-space separation solver in Mingle ('roam') so friends never clump/overlap
    if (formation === 'roam') {
      const clampOutOfObstacles = (fr: FriendEntity) => {
        const fx = fr.pos.x - FOUNTAIN_X;
        const fz = fr.pos.z - FOUNTAIN_Z;
        const fDist = Math.hypot(fx, fz);
        if (fDist < FOUNTAIN_SAFE_RADIUS && fDist > 1e-4) {
          fr.pos.x = FOUNTAIN_X + (fx / fDist) * FOUNTAIN_SAFE_RADIUS;
          fr.pos.z = FOUNTAIN_Z + (fz / fDist) * FOUNTAIN_SAFE_RADIUS;
        }
        if (isInsideTableBox(fr.pos.x, fr.pos.z, 0)) {
          const distN = Math.abs(fr.pos.z - TABLE_MIN_Z);
          const distS = Math.abs(TABLE_MAX_Z - fr.pos.z);
          const distW = Math.abs(fr.pos.x - TABLE_MIN_X);
          const distE = Math.abs(TABLE_MAX_X - fr.pos.x);
          const minD = Math.min(distN, distS, distW, distE);
          if (minD === distN) fr.pos.z = TABLE_MIN_Z - 0.15;
          else if (minD === distS) fr.pos.z = TABLE_MAX_Z + 0.15;
          else if (minD === distW) fr.pos.x = TABLE_MIN_X - 0.15;
          else fr.pos.x = TABLE_MAX_X + 0.15;
        }
      };

      for (let i = 0; i < friends.length; i++) {
        const a = friends[i];
        if (a.onStreet) continue;
        for (let j = i + 1; j < friends.length; j++) {
          const b = friends[j];
          if (b.onStreet) continue;
          let dx = b.pos.x - a.pos.x;
          let dz = b.pos.z - a.pos.z;
          let dist = Math.hypot(dx, dz);
          const minDist = 1.25;
          if (dist >= minDist) continue;
          if (dist < 1e-4) {
            const ang = (i + 1) * 1.1;
            dx = Math.cos(ang);
            dz = Math.sin(ang);
            dist = 1;
          }
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = minDist - dist;
          const pushAmt = overlap > 0.35 ? overlap : Math.min(overlap, 3.5 * safeDt);
          let wA = 0.5;
          let wB = 0.5;
          if (a.moving && !b.moving) {
            wA = 0.75;
            wB = 0.25;
          } else if (!a.moving && b.moving) {
            wA = 0.25;
            wB = 0.75;
          }
          a.pos.x -= nx * pushAmt * wA;
          a.pos.z -= nz * pushAmt * wA;
          b.pos.x += nx * pushAmt * wB;
          b.pos.z += nz * pushAmt * wB;
          clampOutOfObstacles(a);
          clampOutOfObstacles(b);
        }

        // Gentle buffer from Siam
        const pdx = a.pos.x - playerPos.x;
        const pdz = a.pos.z - playerPos.z;
        const pDist = Math.hypot(pdx, pdz);
        if (pDist > 1e-4 && pDist < 1.1) {
          const overlap = 1.1 - pDist;
          const pushAmt = overlap > 0.35 ? overlap : Math.min(overlap, 3.5 * safeDt);
          a.pos.x += (pdx / pDist) * pushAmt;
          a.pos.z += (pdz / pDist) * pushAmt;
          clampOutOfObstacles(a);
        }
        a.pos.y = getGroundY(a.pos.x, a.pos.z);
      }
    }

    for (const friend of friends) {
      friend.group.position.copy(friend.pos);
      friend.group.rotation.y = friend.yaw;
      const isSeatedPose =
        !friend.onStreet &&
        (friend.anchorSeated || formation === 'photo') &&
        !friend.moving;
      const targetBadgeY = isSeatedPose ? SEATED_BADGE_Y : BADGE_Y;
      friend.nameBadge.position.y += (targetBadgeY - friend.nameBadge.position.y) * Math.min(1, safeDt * 12);
    }
  };

  const reset = (): void => {
    skitQueue = [];
    skitTimer = 0;
    groupWaveTimer = 0;
    ambientTimer = 7.8;
    cafeMingleCooldown = 10.5 + Math.random() * 3.5;
    streetRotationTimer = 60 + Math.random() * 20;
    pairChatToastCooldown = 0;
    playerApproachToastCooldown = 0;
    lastSpeakerIndex = -1;
    for (const f of friends) {
      f.onStreet = false;
      f.streetPauseTimer = 0;
      f.streetGreetCooldown = 0;
    }
    // Start with Rajeet (Kiosk East) & Aurpy (Der Nischel West) strolling Chemnitz streets,
    // then form cozy Mingle groups for the remaining 8 friends at Theaterplatz!
    if (friends[4]) sendFriendToStreet(friends[4], 0);
    if (friends[3]) sendFriendToStreet(friends[3], 1);
    applyFormationTargets('roam', true);
  };

  // Spawn Theaterplatz crew mingling around the fountain, with Rajeet & Aurpy out on Chemnitz streets!
  if (friends[4]) sendFriendToStreet(friends[4], 0);
  if (friends[3]) sendFriendToStreet(friends[3], 1);
  applyFormationTargets('roam', true);

  return {
    group,
    getFormation: () => formation,
    cycleFormation,
    setFormation,
    triggerAction,
    recallAll,
    getStreetNames,
    getInteractable,
    update,
    reset,
  };
}
