import type { CharacterConfig, CharacterId, MonsterConfig } from '../types.ts';

/**
 * Character Registry — drives ninja sprites, Dragon Head power-up tint,
 * Dragon Form wings/aura, and Spinjitzu tornado palette dynamically.
 */
export const CHARACTERS: Record<CharacterId, CharacterConfig> = {
  golden_lloyd: {
    id: 'golden_lloyd',
    name: 'GOLDEN LLOYD',
    subtitle: 'Ultimate Spinjitzu Master',
    dragonPowerName: 'Golden Dragon Form',
    unlocked: true,
    theme: {
      primary: '#f2be22',
      highlight: '#fff3a1',
      shadow: '#946205',
      accent: '#18b863',
      accentDark: '#0b6636',
      legsColor: '#f2be22',
      eye: '#59ff9e',
      vortexOuter: '#ffd43b',
      vortexCore: '#ffffff',
      skin: '#ffd43b',
      hasHoodHorns: false,
    },
  },
  aaron: {
    id: 'aaron',
    name: 'AARON',
    subtitle: 'Object Spinjitzu Ninja',
    dragonPowerName: 'Blaze Orange Dragon Form',
    unlocked: true,
    theme: {
      primary: '#ff821c',
      highlight: '#ffd17a',
      shadow: '#9e3c00',
      accent: '#2563eb',
      accentDark: '#172e66',
      legsColor: '#1e3a6e',
      eye: '#ffe85c',
      vortexOuter: '#ff8a1f',
      vortexCore: '#fff6c2',
      skin: '#ffd43b',
      hasHoodHorns: true,
    },
  },
};

export const CHARACTER_LIST: CharacterConfig[] = [
  CHARACTERS.golden_lloyd,
  CHARACTERS.aaron,
];

/**
 * The 4 Elemental Monsters — inspired by LEGO Ninjago: Dragons Rising,
 * including Pyro (Fire), the Mutation Monster (Mutation), Frost (Ice), and Quake (Earth).
 */
export const ELEMENTAL_MONSTERS: MonsterConfig[] = [
  {
    id: 'pyro',
    name: 'PYRO',
    element: 'FIRE',
    scatterTarget: { col: 17, row: 1 },
    lairSpawn: { col: 9, row: 7 },
    startsOutside: true,
    releaseDelay: 0,
    releaseStudThreshold: 0,
    palette: {
      body: '#d6281c',
      highlight: '#ff9233',
      shadow: '#6e0e0e',
      crest: '#ffe047',
      eye: '#fff7ad',
      core: '#ff5d2e',
    },
  },
  {
    id: 'mutant',
    name: 'MUTATION',
    element: 'MUTATION',
    scatterTarget: { col: 1, row: 1 },
    lairSpawn: { col: 8, row: 9 },
    startsOutside: false,
    releaseDelay: 1.8,
    releaseStudThreshold: 6,
    palette: {
      body: '#369938',
      highlight: '#84e349',
      shadow: '#1a4f1f',
      crest: '#7c4d2b', // iconic brown sandogasa hat
      eye: '#ffe838',
      core: '#9ef01a',
    },
  },
  {
    id: 'frost',
    name: 'FROST',
    element: 'ICE',
    scatterTarget: { col: 17, row: 19 },
    lairSpawn: { col: 9, row: 9 },
    startsOutside: false,
    releaseDelay: 4.8,
    releaseStudThreshold: 18,
    palette: {
      body: '#38b6d9',
      highlight: '#e6fcff',
      shadow: '#185473',
      crest: '#aef0ff',
      eye: '#b8f7ff',
      core: '#72e3fa',
    },
  },
  {
    id: 'quake',
    name: 'QUAKE',
    element: 'EARTH',
    scatterTarget: { col: 1, row: 19 },
    lairSpawn: { col: 10, row: 9 },
    startsOutside: false,
    releaseDelay: 8.5,
    releaseStudThreshold: 36,
    palette: {
      body: '#736257',
      highlight: '#b5a293',
      shadow: '#382d26',
      crest: '#f77f00',
      eye: '#ff8811',
      core: '#f77f00',
    },
  },
];
