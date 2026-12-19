'use strict';
// The six squid deities. Every stat that shapes a level lives here:
//   diff        how tough that level's demons are (HP scale), from the power ranking
//   iq          0..1, how clever that level's demons are (reaction, aim, hazards, teamwork)
//   brute       raw hit strength of that level's demons in normal form
//   transformed hit strength once Green demons change form (Mutated)
//
// Power ranking:          Yellow > Red > Blue > Green = Purple > Orange
// Brute strength (normal): Yellow > Red > Blue > Orange > Green = Purple
// Transformed Green hits harder than Orange.

const POWER_ORDER = ['yellow', 'red', 'blue', 'orange', 'green', 'purple']; // hotkeys 1-6
const ALL_EYES = [...POWER_ORDER, 'pink', 'rainbow']; // plus Daisynth's Pink Eye (7) and Irene's Rainbow Eye (8)
const EXTRA_EYES = ['pink', 'rainbow']; // secret Eyes: only shown once you have them
const SUGGESTED_ORDER = ['orange', 'green', 'purple', 'blue', 'red', 'yellow']; // easiest to hardest

const DEITIES = {
  yellow: {
    id: 'yellow', colorName: 'Yellow', name: 'Auryx', epithet: 'the All-Seeing', color: '#ffd83a',
    domains: 'Knowledge · Sky · Ranged weapons',
    stars: 6, diff: 2.0, iq: 1.0, mind: 'Extreme intelligence',
    brute: 1.75, transformed: null,
    level: 'Sky Ruins', champion: 'Storm Scribe',
    theme: { sky: ['#4f8fe8', '#fff0c8'], tile: '#c9b585', top: '#f6e8b8', dark: '#9c8760', hazard: 'none', far: 'clouds', near: 'ruins' },
    segs: { gap: 3, float: 3, hill: 2, pillar: 1, stairs: 1 },
    groups: [['archer', 'archer'], ['flyer', 'archer'], ['sage', 'archer'], ['flyer', 'flyer', 'sage'], ['archer', 'sage', 'archer']],
    powerName: 'Sky Barrage', powerDesc: 'homing, piercing sky bolts and lightning from above',
    lines: [
      'I saw you coming eleven thousand years before you were born. You were early by four seconds.',
      'The Storm Scribe copied my thoughts into his arrows. He understood none of them.',
      'Take my Eye. It sees where things will be, so your bolts will find their mark.',
      'When the Demon King shows his third and truest shape, strike it from the sky.',
    ],
    kingLine: 'As foreseen. I would say I am surprised, but I never am.',
  },
  red: {
    id: 'red', colorName: 'Red', name: 'Kragmor', epithet: 'the Unbroken', color: '#ff3b30',
    domains: 'War · Melee weapons · Strength',
    stars: 5, diff: 1.7, iq: 0.3, mind: 'Reckless',
    brute: 1.6, transformed: null,
    level: 'War Fortress', champion: 'Warbringer',
    theme: { sky: ['#1c0606', '#6a1d12'], tile: '#4a3a37', top: '#8a3326', dark: '#33282a', hazard: 'spikes', far: 'towers', near: 'banners' },
    segs: { pillar: 3, hazard: 2, hill: 2, gap: 2, stairs: 1 },
    groups: [['warbrute'], ['berserker', 'warbrute'], ['warlord', 'warbrute'], ['berserker', 'berserker'], ['warlord', 'berserker', 'warbrute']],
    powerName: 'Titan Cleave', powerDesc: 'a huge melee cleave that sends demons flying. Just owning this Eye doubles all your damage',
    lines: [
      'HA! You charged straight through the gate. No plan, no hesitation. I like you already.',
      'The Warbringer tried to outthink me. Thinking is what you do when you are not hitting hard enough.',
      'Take my Eye. With it, every blow you strike lands twice as hard. Why aim, when you can overpower?',
      'The Demon King? Stop planning and go. Hit him first, hit him hardest, and keep hitting until he stops.',
    ],
    kingLine: 'Ha! Straight through the front door, just like I said. Now, who is next? I am not done yet!',
  },
  blue: {
    id: 'blue', colorName: 'Blue', name: 'Hesha', epithet: 'the Warden', color: '#4fc3ff',
    domains: 'Defense · Medicine · Cold and ice',
    stars: 4, diff: 1.45, iq: 0.5, mind: 'Average',
    brute: 1.3, transformed: null,
    level: 'Frozen Halls', champion: 'Glacier Warden',
    theme: { sky: ['#081a33', '#5a98cf'], tile: '#7fb8d8', top: '#eaf8ff', dark: '#5f97b8', hazard: 'icicles', far: 'mountains', near: 'crystals' },
    segs: { hazard: 2, hill: 2, gap: 2, bridge: 2, pillar: 1 },
    groups: [['shielddemon', 'frostdemon'], ['shielddemon', 'healer', 'frostdemon'], ['frostdemon', 'frostdemon'], ['shielddemon', 'healer'], ['shielddemon', 'shielddemon', 'healer']],
    powerName: 'Frost Ward', powerDesc: 'an ice shield that blocks every hit, freezes attackers and heals you',
    lines: [
      'Steady now. Let me take a look at those wounds.',
      'The Glacier Warden turned my wards into weapons. That is not what they are for.',
      'Take my Eye. Its frost shield will guard you and close your wounds.',
      'The Demon King wears armor of living fire. Cold breaks it. Raise the shield close to him.',
    ],
    kingLine: 'Everyone hold still. I will see to the injured first.',
  },
  orange: {
    id: 'orange', colorName: 'Orange', name: 'Pyrok', epithet: 'the Molten', color: '#ff8a1f',
    domains: 'Rock · Fire · Lava',
    stars: 2, diff: 1.0, iq: 0.05, mind: 'Dumb',
    brute: 1.25, transformed: null,
    level: 'Magma Depths', champion: 'Molten Colossus',
    theme: { sky: ['#140500', '#521a04'], tile: '#3b2a23', top: '#c2541a', dark: '#2a1d18', hazard: 'lava', far: 'volcano', near: 'stalag' },
    segs: { hazard: 3, gap: 3, hill: 2, pillar: 2 },
    groups: [['rockbrute'], ['firespitter', 'rockbrute'], ['magmaslime', 'magmaslime'], ['rockbrute', 'magmaslime'], ['firespitter', 'firespitter']],
    powerName: 'Lava Eruption', powerDesc: 'a short-range burst of lava that hits hard but recharges slowly',
    lines: [
      'FIRE! ROCK! YOU WIN!',
      'Big lava guy was loud. Me louder.',
      'Take Eye. It go BOOM. Then you wait. Then BOOM again.',
      'Me not smart. But me hit hard. You too, now.',
    ],
    kingLine: 'BOOM! Demon King go BOOM! Me happy!',
  },
  green: {
    id: 'green', colorName: 'Green', name: 'Vyrion', epithet: 'the Ever-Changing', color: '#5dff5a',
    domains: 'Cells · Mutation',
    stars: 3, diff: 1.25, iq: 0.8, mind: 'Smart',
    brute: 0.8, transformed: 2.3, formName: 'Mutated form',
    level: 'Cell Hive', champion: 'Abomination',
    theme: { sky: ['#041009', '#184a1f'], tile: '#2b4f27', top: '#6ee05a', dark: '#1d3a1b', hazard: 'acid', far: 'cells', near: 'veins' },
    segs: { hill: 3, hazard: 2, gap: 2, bridge: 2, stairs: 1 },
    groups: [['splitter', 'splitter'], ['mutator', 'splitter'], ['acidspitter', 'splitter'], ['mutator', 'acidspitter', 'splitter'], ['splitter', 'splitter', 'splitter']],
    powerName: 'Mutation', powerDesc: 'tap E for weak splitting shots. Hold E to become the Mutated form: huge hits and regeneration',
    lines: [
      'Fascinating. Your cells held together under a great deal of stress.',
      'The Abomination was a crude copy of my work. Sloppy splicing.',
      'Take my Eye. Hold its power, and it will rewrite your body for a little while.',
      'Mutation is not weakness. It is adaptation. Remember that when the King changes shape.',
    ],
    kingLine: 'Remarkable. A specimen that defeated the King. I would very much like a sample.',
  },
  purple: {
    id: 'purple', colorName: 'Purple', name: 'Nyxshade', epithet: 'the Veiled', color: '#a46bff',
    domains: 'Shadows · Ghosts · Manipulation',
    stars: 3, diff: 1.25, iq: 0.8, mind: 'Smart',
    brute: 0.8, transformed: null,
    level: 'Shadow Crypt', champion: 'Phantom Puppeteer', dark: true,
    theme: { sky: ['#05030b', '#1f1036'], tile: '#2a2240', top: '#8c62ff', dark: '#1c162e', hazard: 'spikes', far: 'graves', near: 'arches' },
    segs: { gap: 2, hazard: 2, hill: 2, bridge: 2, pillar: 1 },
    groups: [['ghost', 'ghost'], ['illusionist', 'ghost'], ['manipulator', 'ghost'], ['illusionist', 'manipulator'], ['ghost', 'ghost', 'illusionist']],
    powerName: 'Shadow Step', powerDesc: 'tap E to shadow-dash through demons and confuse them. Hold E to summon two shadow clones of yourself that fight for you',
    lines: [
      'Did you find me, or did I let you find me?',
      'The Puppeteer pulled strings he never understood. I wove those strings.',
      'Take my Eye. Hold it close, and your own shadows will rise to fight beside you.',
      'The King will hide in the dark, of all places. Bring my shadow and drag him out.',
    ],
    kingLine: 'You played your part perfectly. Of course, I planned it that way.',
  },
};

// Hidden deity, reachable only with the code FLEV (see daisynth.js). Not part of the six, so she is
// never in the Sanctum and her Eye doesn't count toward the Demon King's gate.
DEITIES.pink = {
  id: 'pink', colorName: 'Pink', epithet: 'the Songkeeper', color: '#ff9ccf', body: '#f2afcb', limb: '#e59bba', eye: '#ff2bd6', outline: '#ff4fa3', // light pink where the others are black
  get name() { return typeof G !== 'undefined' && G.save && G.save.eyes.pink ? 'Daisynth' : '???'; },
  domains: 'Seasons · Music',
  stars: 4, diff: 1.5, iq: 0.6, mind: 'Gentle',
  brute: 1.3, transformed: null,
  level: 'Garden of Seasons', champion: 'Cacophon, the Song Thief',
  theme: { sky: ['#2a1030', '#d9789f'], tile: '#5e4152', top: '#ffd1e6', dark: '#45303d', hazard: 'icicles', far: 'blossoms', near: 'notes' },
  segs: { hill: 2, gap: 2, float: 2, bridge: 2, stairs: 1 },
  // her level's own demons, one per season, each with a seasonal power (see daisynth.js)
  demonSeasons: { bloomsprite: 'spring', sunsinger: 'summer', leafdrummer: 'autumn', frostchimer: 'winter' },
  groups: [['bloomsprite', 'frostchimer'], ['sunsinger', 'leafdrummer'], ['frostchimer', 'bloomsprite', 'sunsinger'], ['leafdrummer', 'leafdrummer'],
    ['bloomsprite', 'sunsinger', 'frostchimer'], ['leafdrummer', 'frostchimer', 'bloomsprite']],
  powerName: 'Song of Seasons', powerDesc: 'music notes fly out in sets of three, 10 damage each, and every set plays the next notes of her tune',
  lines: [], kingLine: '',
};

// Irene's Rainbow Eye, earned by beating her in The Hue Chromacles (see irene.js). Only its power is used.
DEITIES.rainbow = {
  id: 'rainbow', colorName: 'Rainbow', name: 'Irene', epithet: 'Mother of Colors', color: '#ffffff',
  powerName: 'Prism Ray', powerDesc: 'three bolts at once: blue freezes, red hits hard and knocks back, and yellow homes in and pierces',
};

// Season colours for Daisynth's Garden of Seasons
const SEASONS = {
  spring: { color: '#8ee07a', accent: '#ffb3d9' },
  summer: { color: '#ffc23a', accent: '#fff2a8' },
  autumn: { color: '#ff8a3a', accent: '#c8442a' },
  winter: { color: '#9fe3ff', accent: '#ffffff' },
};

const KING_THEME = { sky: ['#0a0000', '#3a0a16'], tile: '#2a1418', top: '#ff3355', dark: '#1a0b0e', hazard: 'lava', far: 'spires', near: 'eyes' };
