// Game data: heroes, weapons, rarities, bot personalities, zone phases. All balance numbers live here.
const HEROES = {
  ruko: {
    name: 'Ruko', species: 'Red Panda', title: 'The Ember Scout', role: 'All-rounder', accent: '#ff6b35',
    hp: 3800, speed: 6.5, power: 1.03, cd: 9, gait: 'scamper', diff: 1,
    ability: 'Ember Dash', abilityDesc: 'Dashes through danger and enemies, leaving a trail of fire that burns anyone who follows. Instantly reloads your weapon.',
    passive: 'Quick Paws', passiveDesc: 'Reloads 18% faster.',
    bio: 'Fell asleep in a campfire once and woke up annoyed, not injured. Has treated fire as a personal friend ever since.',
    skins: [{ id: 'base', name: 'Emberfur', cost: 0 }, { id: 'ash', name: 'Ashfall', cost: 350 }, { id: 'mint', name: 'Mintleaf', gems: 20 }],
  },
  magnus: {
    name: 'Magnus', species: 'Polar Bear', title: 'The Avalanche', role: 'Tank', accent: '#5fd0ff',
    hp: 5250, speed: 5.6, power: 0.99, cd: 14, gait: 'lumber', diff: 1,
    ability: 'Whiteout Slam', abilityDesc: 'Hammers the ground. Everyone nearby is hurt, thrown back and chilled to a crawl. Magnus gains a shield of ice.',
    passive: 'Thick Hide', passiveDesc: 'Takes 15% less damage while below half health.',
    bio: 'Knits his own scarves. Has never lost a staring contest, mostly because nobody stays that long.',
    skins: [{ id: 'base', name: 'Snowdrift', cost: 0 }, { id: 'grizzly', name: 'Grizzly', cost: 350 }, { id: 'midnight', name: 'Midnight', gems: 20 }],
  },
  torva: {
    name: 'Torva', species: 'Rhinoceros', title: 'The Stampede', role: 'Bruiser', accent: '#c59bff',
    hp: 5300, speed: 6.0, power: 1.08, cd: 11.5, gait: 'stomp', diff: 2,
    ability: 'Stampede', abilityDesc: 'Charges in a straight line, smashing crates and launching anyone in the way. Steer gently with your aim.',
    passive: 'Immovable', passiveDesc: 'Ignores knockback and slowing effects.',
    bio: 'Politely says "excuse me" before every charge. It is not her fault that nobody hears it in time.',
    skins: [{ id: 'base', name: 'Slatehide', cost: 0 }, { id: 'copper', name: 'Copperplate', cost: 350 }, { id: 'jade', name: 'Jadeite', gems: 20 }],
  },
  glib: {
    name: 'Glib', species: 'Tree Frog', title: 'The Bogleaper', role: 'Assassin', accent: '#4ee08a',
    hp: 3150, speed: 6.6, power: 1.0, cd: 10, gait: 'hop', diff: 2,
    ability: 'Bog Leap', abilityDesc: 'Leaps to your aim point, over walls and rivers alike, and lands in a splash of toxic slime that lingers.',
    passive: 'Amphibious', passiveDesc: 'Swims through deep water that stops everyone else.',
    bio: 'Talks constantly. Lands on people to make a point. Insists the lotus on his head is "tactical".',
    skins: [{ id: 'base', name: 'Lilypad', cost: 0 }, { id: 'dart', name: 'Blue Dart', cost: 350 }, { id: 'ember', name: 'Fire Belly', gems: 20 }],
  },
  isolde: {
    name: 'Isolde', species: 'Barn Owl', title: 'The Moonwatcher', role: 'Marksman', accent: '#ffd36b',
    hp: 3450, speed: 6.4, power: 1.14, cd: 14, gait: 'waddle', diff: 3,
    ability: 'Moonflight', abilityDesc: 'Takes wing: faster, free to cross any obstacle and untouchable by ground fire. Her next shot after landing hits 40% harder.',
    passive: 'Night Eyes', passiveDesc: 'Spots enemies hiding in tall grass from much farther away.',
    bio: 'Has read every book in the ranger station twice. Disagrees with most of them.',
    skins: [{ id: 'base', name: 'Barnlight', cost: 0 }, { id: 'snowy', name: 'Snowveil', cost: 350 }, { id: 'raven', name: 'Inkfeather', gems: 20 }],
  },
  thistle: {
    name: 'Thistle', species: 'Hedgehog', title: 'The Needlestorm', role: 'Skirmisher', accent: '#ff7fae',
    hp: 3950, speed: 6.3, power: 1.0, cd: 11, gait: 'scamper', diff: 1,
    ability: 'Needlestorm', abilityDesc: 'Fires a full ring of quills, then bristles for three seconds, throwing a share of all damage back at attackers.',
    passive: 'Prickly', passiveDesc: 'Melee attackers take damage every time they hit her.',
    bio: 'Lovely in every way until startled. She is very easily startled.',
    skins: [{ id: 'base', name: 'Hedgerow', cost: 0 }, { id: 'frost', name: 'Frostneedle', cost: 350 }, { id: 'rose', name: 'Briar Rose', gems: 20 }],
  },
  moxie: {
    name: 'Moxie', species: 'Raccoon', title: 'The Trickster', role: 'Ambusher', accent: '#b57bff',
    hp: 3300, speed: 6.8, power: 1.04, cd: 14, gait: 'sneak', diff: 3, cost: 900,
    ability: 'Smoke and Mirrors', abilityDesc: 'Vanishes in a puff of smoke while a decoy runs on. The decoy bursts when it is destroyed or runs out.',
    passive: 'Sticky Fingers', passiveDesc: 'Finds an extra item in every crate and chest.',
    bio: 'Everything she owns used to belong to somebody else, including the name.',
    skins: [{ id: 'base', name: 'Backalley', cost: 0 }, { id: 'cocoa', name: 'Cocoa', cost: 350 }, { id: 'neon', name: 'Nightshift', gems: 20 }],
  },
  snagg: {
    name: 'Snagg', species: 'Crocodile', title: 'The River King', role: 'Duelist', accent: '#9bd34a',
    hp: 4500, speed: 6.1, power: 1.05, cd: 12, gait: 'swagger', diff: 2, cost: 1200,
    ability: 'Death Roll', abilityDesc: 'Lunges and clamps onto the first enemy hit, spinning them for heavy damage and healing for part of it.',
    passive: 'River Born', passiveDesc: 'Swims in deep water and recovers health while wading.',
    bio: 'Self-appointed king of a river that never voted. Found the crown in a picnic basket.',
    skins: [{ id: 'base', name: 'Mudbank', cost: 0 }, { id: 'albino', name: 'Ghostscale', cost: 350 }, { id: 'royal', name: 'Royal Teal', gems: 20 }],
  },
};
const HERO_IDS = Object.keys(HEROES);

const RARITY = [
  { name: 'Common', color: '#cfd8d3', mul: 1.0 },
  { name: 'Rare', color: '#46b4ff', mul: 1.1 },
  { name: 'Epic', color: '#c06bff', mul: 1.21 },
  { name: 'Legendary', color: '#ffb627', mul: 1.33 },
];

// range/speed in metres, times in seconds, spread in radians.
const WEAPONS = {
  claws: { name: 'Claws', kind: 'melee', dmg: 400, range: 2.3, arc: 2.0, cd: 0.42, kb: 3, swing: 0.2, lunge: 7, shake: 0.12, desc: 'Never leave home without them.' },
  hammer: { name: 'Bonecrusher', kind: 'melee', dmg: 1120, range: 3.1, arc: 2.6, cd: 0.86, kb: 11, lunge: 11, swing: 0.32, windup: 0.16, shake: 0.4, slow: 0.95, loot: 1, desc: 'Wide, heavy swings that send animals flying.' },
  scatter: { name: 'Scattermaw', kind: 'gun', dmg: 142, pellets: 8, range: 9.5, speed: 34, spread: 0.24, cd: 0.86, kb: 2.2, mag: 4, reload: 1.9, falloff: 0.55, recoil: 0.5, shake: 0.42, loot: 1.1, desc: 'Eight pellets. Devastating up close, polite at range.' },
  rattle: { name: 'Rattletail', kind: 'gun', dmg: 122, pellets: 1, range: 17, speed: 40, spread: 0.05, bloom: 0.1, cd: 0.118, kb: 0.5, mag: 28, reload: 1.75, falloff: 0.8, recoil: 0.14, shake: 0.09, auto: true, loot: 1.2, desc: 'Fast, steady automatic fire for medium range.' },
  longfang: { name: 'Longfang', kind: 'gun', dmg: 1260, pellets: 1, range: 32, speed: 88, spread: 0.004, cd: 1.35, kb: 7, mag: 4, reload: 2.3, recoil: 0.7, shake: 0.5, pierce: 1, laser: true, slow: 0.9, loot: 0.8, desc: 'One long, precise shot that passes through its first target.' },
  gourd: { name: 'Boomgourd', kind: 'lob', dmg: 1120, range: 15, splash: 3.5, flight: 0.72, spread: 0.02, cd: 1.05, kb: 12, mag: 3, reload: 2.4, recoil: 0.55, shake: 0.3, loot: 0.75, desc: 'Lobs volatile gourds over cover. Mind the splash.' },
  hive: { name: 'Hivecaster', kind: 'homing', dmg: 188, pellets: 3, range: 15, speed: 13, spread: 0.55, turn: 4.2, cd: 0.8, kb: 1.5, mag: 5, reload: 2.1, recoil: 0.25, shake: 0.12, loot: 0.75, desc: 'Releases angry hornets that chase whoever you point at.' },
};
const GUN_IDS = Object.keys(WEAPONS).filter(id => WEAPONS[id].loot);

const PERSONALITIES = {
  brawler: { name: 'Brawler', aggro: 0.8, range: 0.65, flee: 0.3, greed: 0.65, bush: 0.15, acc: 0.95, dodge: 0.55, likes: ['hammer', 'scatter'] },
  hunter: { name: 'Hunter', aggro: 0.7, range: 0.9, flee: 0.3, greed: 0.65, bush: 0.25, acc: 1.05, dodge: 0.7, likes: ['rattle', 'hive'] },
  marksman: { name: 'Marksman', aggro: 0.55, range: 1.25, flee: 0.42, greed: 0.5, bush: 0.45, acc: 1.25, dodge: 0.5, likes: ['longfang', 'gourd'] },
  scavenger: { name: 'Scavenger', aggro: 0.35, range: 1.0, flee: 0.5, greed: 1.0, bush: 0.35, acc: 0.85, dodge: 0.75, likes: ['rattle', 'scatter'] },
  lurker: { name: 'Lurker', aggro: 0.5, range: 0.75, flee: 0.4, greed: 0.5, bush: 1.0, acc: 0.95, dodge: 0.5, likes: ['scatter', 'hammer'] },
  daredevil: { name: 'Daredevil', aggro: 0.9, range: 0.8, flee: 0.22, greed: 0.55, bush: 0.0, acc: 0.95, dodge: 0.95, likes: ['gourd', 'hammer'] },
};
const PERSONALITY_IDS = Object.keys(PERSONALITIES);

const DIFFICULTY = {
  easy: { name: 'Cub', react: 0.75, err: 0.19, dmg: 0.62, think: 0.3, dodge: 0.3 },
  normal: { name: 'Hunter', react: 0.45, err: 0.105, dmg: 0.82, think: 0.2, dodge: 0.7 },
  hard: { name: 'Apex', react: 0.26, err: 0.055, dmg: 1.0, think: 0.13, dodge: 1.0 },
};

// wait, shrink time, radius after shrinking, storm damage per second (fraction of max health), lightning strikes per second
const ZONE_PHASES = [
  { wait: 32, shrink: 24, r: 58, dps: 0.02, bolts: 0 },
  { wait: 22, shrink: 20, r: 37, dps: 0.035, bolts: 0 },
  { wait: 18, shrink: 16, r: 22, dps: 0.055, bolts: 0.25 },
  { wait: 14, shrink: 14, r: 12, dps: 0.08, bolts: 0.5 },
  { wait: 11, shrink: 12, r: 5, dps: 0.12, bolts: 0.8 },
  { wait: 8, shrink: 12, r: 0.01, dps: 0.18, bolts: 1.1 },
];
const MATCH_SIZE = 20;
const MAX_ARMOR = 1600;

const BOT_NAMES = ['Biscuit', 'Tango', 'Clover', 'Mudpie', 'Sprocket', 'Juniper', 'Bandit', 'Waffles', 'Pepperjack', 'Bramble', 'Dusty', 'Marmalade', 'Socks', 'Gizmo', 'Truffle', 'Pickles', 'Nettle', 'Rascal', 'Comet', 'Hazel', 'Turnip', 'Zigzag', 'Mango', 'Cricket', 'Fern', 'Boomer', 'Widget', 'Sable', 'Pogo', 'Acorn', 'Rhubarb', 'Tumble', 'Domino', 'Kipper', 'Bracken', 'Noodle', 'Jasper', 'Tofu', 'Wren', 'Cactus'];

const DAILY = [
  { coins: 100 }, { coins: 150 }, { gems: 5 }, { coins: 250 }, { coins: 300 }, { gems: 10 }, { coins: 800, gems: 15 },
];
