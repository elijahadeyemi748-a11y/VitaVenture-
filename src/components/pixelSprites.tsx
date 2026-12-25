import React from 'react';
import { CharacterDef } from '../types/app';

// Crisp square pixel block helper matching the classic RPG sprite look
export function px(
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  opacity = 1
) {
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      fill={fill}
      fillOpacity={opacity < 1 ? opacity : undefined}
    />
  );
}

// 3x3 pixel plus-sparkle matching the VitaVenture brand motif
export function sparkle(cx: number, cy: number, color: string) {
  return (
    <g>
      {px(cx, cy - 1, 1, 3, color)}
      {px(cx - 1, cy, 3, 1, color)}
    </g>
  );
}

type Archetype =
  | 'cactus'
  | 'elf'
  | 'bear_onesie'
  | 'archer'
  | 'dino_onesie'
  | 'horn_armor'
  | 'wizard'
  | 'cap_worker'
  | 'boxer'
  | 'noble'
  | 'hero'
  | 'viking'
  | 'mermaid'
  | 'puppy_onesie'
  | 'princess'
  | 'polar_bear'
  | 'pirate'
  | 'dwarf'
  | 'blacksmith'
  | 'sun_god'
  | 'sun_moon'
  | 'star_paladin'
  | 'dark_knight'
  | 'ninja'
  | 'bunny_onesie'
  | 'shark_hoodie';

interface SpritePalette {
  archetype: Archetype;
  skin: string;
  skinShade: string;
  hair: string;
  hairShade: string;
  main: string;
  mainShade: string;
  accent: string;
  accentShade: string;
  boot: string;
  eye?: string;
  blush?: string;
  prop?: string;
  hasCrown?: boolean;
  hideEyes?: boolean;
  visorSlit?: string;
  flowerColor?: string;
  hideSideStaff?: boolean;
  hidePirateOutfit?: boolean;
  sharkReelActive?: boolean;
}

// Carefully color-matched shaded palettes inspired directly by the chibi pixel RPG sheet
const CHARACTER_SPRITES: Record<string, SpritePalette> = {
  // ---- EMERALD GUARDIANS ----
  sproutling: {
    archetype: 'cactus',
    skin: '#36C956',
    skinShade: '#1B8A35',
    hair: '#36C956',
    hairShade: '#1B8A35',
    main: '#B4823D',
    mainShade: '#7A5220',
    accent: '#2EE58B',
    accentShade: '#15804D',
    boot: '#167B2F',
    eye: '#102414',
    flowerColor: '#F472B6',
  },
  sage: {
    archetype: 'elf',
    skin: '#F4C992',
    skinShade: '#D69D5E',
    hair: '#E2E8F0',
    hairShade: '#94A3B8',
    main: '#8A8B36',
    mainShade: '#5C5B20',
    accent: '#2EE58B',
    accentShade: '#15804D',
    boot: '#4B3A26',
    prop: '#B5893D',
  },
  mossback: {
    archetype: 'bear_onesie',
    skin: '#F4C992',
    skinShade: '#D69D5E',
    hair: '#10B981',
    hairShade: '#065F46',
    main: '#2E9E6E',
    mainShade: '#135E40',
    accent: '#D9E5C9',
    accentShade: '#A7F3D0',
    boot: '#0B462E',
  },
  fern: {
    archetype: 'archer',
    skin: '#F4C992',
    skinShade: '#D69D5E',
    hair: '#B4532A',
    hairShade: '#7A3216',
    main: '#3D8C54',
    mainShade: '#1E5A31',
    accent: '#A16207',
    accentShade: '#713F12',
    boot: '#453222',
    prop: '#B57B3C',
  },
  clover: {
    archetype: 'dino_onesie',
    skin: '#F4C992',
    skinShade: '#D69D5E',
    hair: '#22C55E',
    hairShade: '#15803D',
    main: '#22C55E',
    mainShade: '#15803D',
    accent: '#FDE68A',
    accentShade: '#D9B95B',
    boot: '#14532D',
  },
  canopy: {
    archetype: 'horn_armor',
    skin: '#F4C992',
    skinShade: '#D69D5E',
    hair: '#065F46',
    hairShade: '#022C22',
    main: '#059669',
    mainShade: '#064E3B',
    accent: '#F5B921',
    accentShade: '#B87A0B',
    boot: '#EAB308',
    hideEyes: true,
    visorSlit: '#6EE7B7',
  },
  elderwood: {
    archetype: 'wizard',
    skin: '#F2C69B',
    skinShade: '#CE9B6B',
    hair: '#E2E8F0',
    hairShade: '#94A3B8',
    main: '#047857',
    mainShade: '#064E3B',
    accent: '#F5A623',
    accentShade: '#B45309',
    boot: '#3B2818',
    prop: '#9A6B3A',
  },

  // ---- SOLAR STRIKERS ----
  ember: {
    archetype: 'cap_worker',
    skin: '#F6C68C',
    skinShade: '#D69A56',
    hair: '#F5B921',
    hairShade: '#B87D0E',
    main: '#F97316',
    mainShade: '#C2410C',
    accent: '#2563EB',
    accentShade: '#1E3A8A',
    boot: '#5C3A21',
  },
  flare: {
    archetype: 'boxer',
    skin: '#E6B27A',
    skinShade: '#C28A52',
    hair: '#854D27',
    hairShade: '#5C3116',
    main: '#DC2626',
    mainShade: '#991B1B',
    accent: '#F5F5F4',
    accentShade: '#334155',
    boot: '#1F2937',
  },
  solstice: {
    archetype: 'sun_moon',
    skin: '#F6CE9A',
    skinShade: '#D6A366',
    hair: '#FACC15',
    hairShade: '#312E81',
    main: '#F97316',
    mainShade: '#312E81',
    accent: '#38BDF8',
    accentShade: '#D97706',
    boot: '#1E1B4B',
  },
  blaze: {
    archetype: 'hero',
    skin: '#F4C992',
    skinShade: '#D49E60',
    hair: '#6B4226',
    hairShade: '#422512',
    main: '#B91C1C',
    mainShade: '#7F1D1D',
    accent: '#FACC15',
    accentShade: '#1E3A8A',
    boot: '#5C4028',
  },
  helios: {
    archetype: 'sun_god',
    skin: '#F6CA8E',
    skinShade: '#D49A56',
    hair: '#FACC15',
    hairShade: '#D97706',
    main: '#FFFBEB',
    mainShade: '#FDE68A',
    accent: '#F97316',
    accentShade: '#C2410C',
    boot: '#D97706',
    prop: '#FACC15',
  },
  pyre: {
    archetype: 'wizard',
    skin: '#F0C59D',
    skinShade: '#C99466',
    hair: '#CBD5E1',
    hairShade: '#94A3B8',
    main: '#C22A1B',
    mainShade: '#881910',
    accent: '#F59E0B',
    accentShade: '#B45309',
    boot: '#5B2118',
    prop: '#8F6235',
  },
  dawnblade: {
    archetype: 'horn_armor',
    skin: '#F4C992',
    skinShade: '#D49E60',
    hair: '#92400E',
    hairShade: '#451A03',
    main: '#1D4ED8',
    mainShade: '#1E3A8A',
    accent: '#FACC15',
    accentShade: '#B45309',
    boot: '#EAB308',
    hideEyes: true,
    visorSlit: '#FDE047',
  },

  // ---- TIDE VOYAGERS ----
  ripple: {
    archetype: 'mermaid',
    skin: '#F6C995',
    skinShade: '#D49D60',
    hair: '#F5B921',
    hairShade: '#C98A0C',
    main: '#2589F5',
    mainShade: '#165BB5',
    accent: '#7DD3FC',
    accentShade: '#0369A1',
    boot: '#165BB5',
    flowerColor: '#F472B6',
  },
  mist: {
    archetype: 'puppy_onesie',
    skin: '#F7D2A3',
    skinShade: '#D8A66E',
    hair: '#58B6F7',
    hairShade: '#2889D4',
    main: '#58B6F7',
    mainShade: '#2889D4',
    accent: '#F8FAFC',
    accentShade: '#CBD5E1',
    boot: '#F8FAFC',
  },
  current: {
    archetype: 'shark_hoodie',
    skin: '#F4C992',
    skinShade: '#D49E60',
    hair: '#0284C7',
    hairShade: '#0C4A6E',
    main: '#0284C7',
    mainShade: '#0C4A6E',
    accent: '#E0F2FE',
    accentShade: '#38BDF8',
    boot: '#0F172A',
    prop: '#38BDF8',
  },
  coral: {
    archetype: 'princess',
    skin: '#F7D2A3',
    skinShade: '#D8A66E',
    hair: '#F43F94',
    hairShade: '#BE185D',
    main: '#EC4899',
    mainShade: '#BE185D',
    accent: '#2DD4BF',
    accentShade: '#0D9488',
    boot: '#E2E8F0',
    hasCrown: true,
  },
  lagoon: {
    archetype: 'polar_bear',
    skin: '#F1F5F9',
    skinShade: '#CBD5E1',
    hair: '#F8FAFC',
    hairShade: '#CBD5E1',
    main: '#F1F5F9',
    mainShade: '#CBD5E1',
    accent: '#94A3B8',
    accentShade: '#64748B',
    boot: '#CBD5E1',
  },
  drift: {
    archetype: 'pirate',
    skin: '#F0C086',
    skinShade: '#C89252',
    hair: '#7C4326',
    hairShade: '#4A2512',
    main: '#0369A1',
    mainShade: '#0C4A6E',
    accent: '#D97706',
    accentShade: '#6B4226',
    boot: '#452815',
  },
  leviathan: {
    archetype: 'horn_armor',
    skin: '#E0F2FE',
    skinShade: '#7DD3FC',
    hair: '#0369A1',
    hairShade: '#082F49',
    main: '#0C4A8A',
    mainShade: '#082F5E',
    accent: '#EAB308',
    accentShade: '#A16207',
    boot: '#EAB308',
    hideEyes: true,
    visorSlit: '#38BDF8',
  },

  // ---- IRON TITANS ----
  flint: {
    archetype: 'viking',
    skin: '#F0C086',
    skinShade: '#C89252',
    hair: '#7C5320',
    hairShade: '#4F3412',
    main: '#6D5E3A',
    mainShade: '#473D25',
    accent: '#94A3B8',
    accentShade: '#475569',
    boot: '#452C1B',
  },
  quarry: {
    archetype: 'blacksmith',
    skin: '#F2C18C',
    skinShade: '#CA935A',
    hair: '#B45309',
    hairShade: '#78350F',
    main: '#1E293B',
    mainShade: '#0F172A',
    accent: '#F97316',
    accentShade: '#9A3412',
    boot: '#292524',
    prop: '#F59E0B',
  },
  colossus: {
    archetype: 'star_paladin',
    skin: '#E0F2FE',
    skinShade: '#7DD3FC',
    hair: '#38BDF8',
    hairShade: '#1E1B4B',
    main: '#1E293B',
    mainShade: '#0F172A',
    accent: '#38BDF8',
    accentShade: '#A855F7',
    boot: '#0F172A',
    hideEyes: true,
    visorSlit: '#38BDF8',
  },
  basalt: {
    archetype: 'dark_knight',
    skin: '#3F3F46',
    skinShade: '#18181B',
    hair: '#27272A',
    hairShade: '#09090B',
    main: '#3B3B45',
    mainShade: '#1F1F28',
    accent: '#A855F7',
    accentShade: '#6B21A8',
    boot: '#27272A',
    hideEyes: true,
    visorSlit: '#C084FC',
  },
  forge: {
    archetype: 'cap_worker',
    skin: '#F2C18C',
    skinShade: '#CA935A',
    hair: '#6366F1',
    hairShade: '#312E81',
    main: '#4F46E5',
    mainShade: '#312E81',
    accent: '#F59E0B',
    accentShade: '#92400E',
    boot: '#334155',
  },
  bastion: {
    archetype: 'horn_armor',
    skin: '#E2E8F0',
    skinShade: '#94A3B8',
    hair: '#4C1D95',
    hairShade: '#2E1065',
    main: '#1D4ED8',
    mainShade: '#1E3A8A',
    accent: '#FACC15',
    accentShade: '#A16207',
    boot: '#EAB308',
    hideEyes: true,
    visorSlit: '#2EE58B',
  },
  granite: {
    archetype: 'dark_knight',
    skin: '#334155',
    skinShade: '#0F172A',
    hair: '#312E81',
    hairShade: '#1E1B4B',
    main: '#3730A3',
    mainShade: '#1E1B4B',
    accent: '#2EE58B',
    accentShade: '#059669',
    boot: '#1E1B4B',
    hideEyes: true,
    visorSlit: '#F5A623',
  },

  // ---- ASTRAL NOMADS ----
  dusk: {
    archetype: 'ninja',
    skin: '#F2C18C',
    skinShade: '#C89252',
    hair: '#3B2896',
    hairShade: '#20145C',
    main: '#3B2896',
    mainShade: '#20145C',
    accent: '#FACC15',
    accentShade: '#D97706',
    boot: '#E2E8F0',
  },
  luna: {
    archetype: 'princess',
    skin: '#F7D2A3',
    skinShade: '#D8A66E',
    hair: '#F43F94',
    hairShade: '#BE185D',
    main: '#EC4899',
    mainShade: '#BE185D',
    accent: '#FACC15',
    accentShade: '#EAB308',
    boot: '#E2E8F0',
    hasCrown: true,
  },
  comet: {
    archetype: 'bunny_onesie',
    skin: '#F7D2A3',
    skinShade: '#D8A66E',
    hair: '#EC4899',
    hairShade: '#BE185D',
    main: '#EC4899',
    mainShade: '#BE185D',
    accent: '#FCE7F3',
    accentShade: '#F472B6',
    boot: '#F8FAFC',
  },
  nebula: {
    archetype: 'wizard',
    skin: '#F4C992',
    skinShade: '#D49E60',
    hair: '#E2E8F0',
    hairShade: '#94A3B8',
    main: '#BE185D',
    mainShade: '#831843',
    accent: '#38BDF8',
    accentShade: '#0284C7',
    boot: '#4C0519',
    prop: '#D97706',
  },
  zenith: {
    archetype: 'archer',
    skin: '#F4C992',
    skinShade: '#D49E60',
    hair: '#E11D48',
    hairShade: '#9F1239',
    main: '#9D174D',
    mainShade: '#500724',
    accent: '#2EE58B',
    accentShade: '#065F46',
    boot: '#452C1B',
    prop: '#F59E0B',
  },
  eclipse: {
    archetype: 'dark_knight',
    skin: '#27272A',
    skinShade: '#09090B',
    hair: '#4A044E',
    hairShade: '#2E1065',
    main: '#2E233C',
    mainShade: '#181022',
    accent: '#EC4899',
    accentShade: '#9D174D',
    boot: '#181022',
    hideEyes: true,
    visorSlit: '#FDE047',
  },
  orion: {
    archetype: 'elf',
    skin: '#F4C992',
    skinShade: '#D49E60',
    hair: '#F1F5F9',
    hairShade: '#94A3B8',
    main: '#86198F',
    mainShade: '#4A044E',
    accent: '#FACC15',
    accentShade: '#A16207',
    boot: '#3B0764',
    prop: '#F5A623',
  },
};

function drawStandardFace(p: SpritePalette, blushColor = '#F472B6') {
  const eye = p.eye || '#261812';
  return (
    <g>
      {/* Crisp dark rectangular eyes on the balanced chibi face */}
      {px(9, 10, 1, 2, eye)}
      {px(14, 10, 1, 2, eye)}
      {/* Bright rosy-pink square blush cheeks */}
      {px(8, 12, 1, 1, blushColor)}
      {px(15, 12, 1, 1, blushColor)}
      {/* Flat warm terracotta button nose/mouth */}
      {px(11, 12, 2, 1, '#C96B56')}
    </g>
  );
}

function drawLegs(p: SpritePalette) {
  return (
    <g>
      {/* Leaner, slightly taller RPG legs (3px tall) */}
      {px(8, 19, 3, 2, p.main)}
      {px(13, 19, 3, 2, p.main)}
      {px(8, 21, 3, 1, p.mainShade)}
      {px(13, 21, 3, 1, p.mainShade)}
      {/* Trim square boots (4px wide) with gold outer-corner studs */}
      {px(7, 22, 4, 2, p.boot)}
      {px(13, 22, 4, 2, p.boot)}
      {px(7, 22, 1, 1, '#FACC15')}
      {px(16, 22, 1, 1, '#FACC15')}
    </g>
  );
}

function drawArms(skin: string, sleeve: string, shade: string, sleeveShade?: string) {
  const cuff = sleeveShade || shade;
  return (
    <g>
      {/* Sleek left sleeve & hand tucked neatly against the torso */}
      {px(6, 15, 2, 1, cuff)}
      {px(6, 16, 2, 1, sleeve)}
      {px(6, 17, 2, 1, skin)}
      {px(6, 18, 2, 1, shade)}
      {/* Sleek right sleeve & hand tucked neatly against the torso */}
      {px(16, 15, 2, 1, cuff)}
      {px(16, 16, 2, 1, sleeve)}
      {px(16, 17, 2, 1, skin)}
      {px(16, 18, 2, 1, shade)}
    </g>
  );
}

// Lean, athletic heroic tunic (8px wide torso, trim waist, crisp gold epaulettes)
function drawHeroicTunic(p: SpritePalette, crestColor = '#FDE047', crestShade = '#F59E0B') {
  return (
    <g>
      {/* Sleek torso */}
      {px(8, 14, 8, 4, p.main)}
      {/* Dark shadow hem along bottom of tunic */}
      {px(8, 18, 8, 1, p.mainShade)}
      {/* Trim gold shoulder epaulettes */}
      {px(6, 14, 3, 1, '#FACC15')}
      {px(15, 14, 3, 1, '#FACC15')}
      {/* Bold golden hourglass / I-beam chest emblem */}
      {px(10, 15, 4, 1, crestColor)}
      {px(11, 16, 2, 1, crestColor)}
      {px(10, 17, 4, 1, crestColor)}
      {px(10, 17, 1, 1, crestShade)}
      {px(13, 17, 1, 1, crestShade)}
    </g>
  );
}

// Balanced cute chibi head (wider than the slim shoulders, never puffy)
function drawChibiHeadBase(p: SpritePalette) {
  return (
    <g>
      {/* Trim 1px ears */}
      {px(5, 9, 1, 3, p.skinShade)}
      {px(18, 9, 1, 3, p.skinShade)}
      {/* Sleek outer hair frame */}
      {px(6, 7, 1, 6, p.hair)}
      {px(17, 7, 1, 6, p.hair)}
      {/* Warm face block (10px wide) */}
      {px(7, 8, 10, 5, p.skin)}
      {/* Subtle temple shadows */}
      {px(7, 8, 1, 1, p.skinShade)}
      {px(16, 8, 1, 1, p.skinShade)}
      {/* Warm chin-shadow band */}
      {px(8, 13, 8, 1, p.skinShade)}
    </g>
  );
}

// Minimalist floating 3-prong golden pixel crown matching reference
function drawFloatingCrown() {
  return (
    <g>
      {px(8, 2, 8, 1, '#FDE047')}
      {px(8, 1, 2, 1, '#FDE047')}
      {px(11, 0, 2, 2, '#FDE047')}
      {px(14, 1, 2, 1, '#FDE047')}
      {px(8, 3, 8, 1, '#EAB308', 0.45)}
    </g>
  );
}

function drawArchetype(p: SpritePalette) {
  switch (p.archetype) {
    case 'cactus':
      return (
        <g>
          {/* Slim plant-hero head with sprout flower */}
          {px(7, 7, 10, 7, p.skin)}
          {px(8, 13, 8, 1, p.skinShade)}
          {px(6, 9, 1, 3, p.skinShade)}
          {px(17, 9, 1, 3, p.skinShade)}
          {px(8, 6, 8, 1, p.skin)}
          {px(10, 4, 3, 2, p.flowerColor || '#F472B6')}
          {px(11, 5, 1, 1, '#FDE047')}
          {px(13, 5, 1, 1, '#15803D')}
          {px(8, 8, 1, 1, p.skinShade)}
          {px(15, 8, 1, 1, p.skinShade)}
          {drawStandardFace({ ...p, eye: '#0B2311' })}
          {drawHeroicTunic(p)}
          {drawArms(p.skin, p.mainShade, p.skinShade, p.mainShade)}
          {px(8, 19, 3, 3, p.skin)}
          {px(13, 19, 3, 3, p.skin)}
          {px(7, 22, 4, 2, p.boot)}
          {px(13, 22, 4, 2, p.boot)}
        </g>
      );

    case 'elf':
      return (
        <g>
          {px(8, 5, 8, 2, p.hair)}
          {px(7, 6, 10, 2, p.hair)}
          {px(5, 10, 1, 3, p.hairShade)}
          {px(18, 10, 1, 3, p.hairShade)}
          {drawChibiHeadBase(p)}
          {px(8, 6, 8, 1, p.accent)}
          {px(9, 5, 2, 1, p.accentShade)}
          {px(13, 5, 2, 1, p.accentShade)}
          {drawStandardFace(p)}
          {drawHeroicTunic(p)}
          {!p.hideSideStaff && (
            <g>
              {px(4, 11, 1, 13, p.prop || '#B5893D')}
              {px(3, 10, 3, 2, p.accent)}
            </g>
          )}
          {drawArms(p.skin, p.main, p.skinShade, p.mainShade)}
          {drawLegs(p)}
        </g>
      );

    case 'bear_onesie':
      return (
        <g>
          {px(6, 5, 2, 3, p.main)}
          {px(7, 6, 1, 1, p.accent)}
          {px(16, 5, 2, 3, p.main)}
          {px(16, 6, 1, 1, p.accent)}
          {px(7, 6, 10, 8, p.main)}
          {px(7, 6, 10, 1, p.mainShade)}
          {px(10, 7, 4, 2, p.accent)}
          {px(11, 7, 2, 1, '#261812')}
          {px(8, 9, 8, 4, p.skin)}
          {px(8, 13, 8, 1, p.skinShade)}
          {px(9, 10, 1, 2, '#261812')}
          {px(14, 10, 1, 2, '#261812')}
          {px(8, 12, 1, 1, '#F472B6')}
          {px(15, 12, 1, 1, '#F472B6')}
          {px(11, 12, 2, 1, '#C96B56')}
          {px(8, 14, 8, 4, p.main)}
          {px(8, 18, 8, 1, p.mainShade)}
          {px(9, 15, 6, 3, p.accent)}
          {px(6, 15, 2, 3, p.main)}
          {px(6, 18, 2, 1, p.mainShade)}
          {px(16, 15, 2, 3, p.main)}
          {px(16, 18, 2, 1, p.mainShade)}
          {px(8, 19, 3, 3, p.main)}
          {px(13, 19, 3, 3, p.main)}
          {px(7, 22, 4, 2, p.boot)}
          {px(13, 22, 4, 2, p.boot)}
        </g>
      );

    case 'bunny_onesie':
      return (
        <g>
          {px(8, 1, 2, 6, p.main)}
          {px(8, 2, 1, 4, p.accent)}
          {px(14, 1, 2, 6, p.main)}
          {px(15, 2, 1, 4, p.accent)}
          {px(7, 6, 10, 8, p.main)}
          {px(10, 7, 4, 2, p.accent)}
          {px(11, 7, 2, 1, '#261812')}
          {px(8, 9, 8, 4, p.skin)}
          {px(8, 13, 8, 1, p.skinShade)}
          {px(9, 10, 1, 2, '#261812')}
          {px(14, 10, 1, 2, '#261812')}
          {px(8, 12, 1, 1, '#F472B6')}
          {px(15, 12, 1, 1, '#F472B6')}
          {px(11, 12, 2, 1, '#C96B56')}
          {px(8, 14, 8, 4, p.main)}
          {px(8, 18, 8, 1, p.mainShade)}
          {px(9, 15, 6, 3, p.accent)}
          {px(6, 15, 2, 3, p.main)}
          {px(6, 18, 2, 1, p.mainShade)}
          {px(16, 15, 2, 3, p.main)}
          {px(16, 18, 2, 1, p.mainShade)}
          {px(8, 19, 3, 3, p.main)}
          {px(13, 19, 3, 3, p.main)}
          {px(7, 22, 4, 2, p.boot)}
          {px(13, 22, 4, 2, p.boot)}
        </g>
      );

    case 'puppy_onesie':
      return (
        <g>
          {px(5, 6, 2, 3, p.mainShade)}
          {px(17, 6, 2, 3, p.mainShade)}
          {px(7, 6, 10, 8, p.main)}
          {px(9, 6, 6, 3, p.accent)}
          {px(11, 7, 2, 1, '#261812')}
          {px(8, 9, 8, 4, p.skin)}
          {px(8, 13, 8, 1, p.skinShade)}
          {px(9, 10, 1, 2, '#261812')}
          {px(14, 10, 1, 2, '#261812')}
          {px(8, 12, 1, 1, '#F472B6')}
          {px(15, 12, 1, 1, '#F472B6')}
          {px(11, 12, 2, 1, '#C96B56')}
          {px(8, 14, 8, 4, p.main)}
          {px(8, 18, 8, 1, p.mainShade)}
          {px(9, 15, 6, 3, p.accent)}
          {px(6, 15, 2, 3, p.main)}
          {px(6, 18, 2, 1, p.mainShade)}
          {px(16, 15, 2, 3, p.main)}
          {px(16, 18, 2, 1, p.mainShade)}
          {px(8, 19, 3, 3, p.main)}
          {px(13, 19, 3, 3, p.main)}
          {px(7, 22, 4, 2, p.boot)}
          {px(13, 22, 4, 2, p.boot)}
        </g>
      );

    case 'dino_onesie':
      return (
        <g>
          {px(11, 4, 2, 2, p.mainShade)}
          {px(4, 14, 2, 2, p.mainShade)}
          {px(3, 16, 2, 2, p.main)}
          {px(7, 6, 10, 8, p.main)}
          {px(8, 6, 1, 2, '#F8FAFC')}
          {px(15, 6, 1, 2, '#F8FAFC')}
          {px(9, 6, 1, 1, '#EA580C')}
          {px(14, 6, 1, 1, '#EA580C')}
          {px(8, 9, 8, 4, p.skin)}
          {px(8, 13, 8, 1, p.skinShade)}
          {px(9, 10, 1, 2, '#261812')}
          {px(14, 10, 1, 2, '#261812')}
          {px(8, 12, 1, 1, '#F472B6')}
          {px(15, 12, 1, 1, '#F472B6')}
          {px(11, 12, 2, 1, '#C96B56')}
          {px(8, 14, 8, 4, p.main)}
          {px(8, 18, 8, 1, p.mainShade)}
          {px(9, 15, 6, 3, p.accent)}
          {px(9, 16, 6, 1, p.accentShade)}
          {px(6, 15, 2, 3, p.main)}
          {px(6, 18, 2, 1, p.mainShade)}
          {px(16, 15, 2, 3, p.main)}
          {px(16, 18, 2, 1, p.mainShade)}
          {px(8, 19, 3, 3, p.main)}
          {px(13, 19, 3, 3, p.main)}
          {px(7, 22, 4, 2, p.boot)}
          {px(13, 22, 4, 2, p.boot)}
        </g>
      );

    case 'shark_hoodie': {
      const apex = Boolean(p.sharkReelActive);
      return (
        <g>
          {px(3, 18, 3, 2, apex ? '#0284C7' : p.mainShade)}
          {px(2, 17, 2, 1, apex ? '#38BDF8' : p.main)}
          {px(2, 20, 2, 1, apex ? '#38BDF8' : p.main)}
          {px(10, 3, 4, 2, apex ? '#0369A1' : p.mainShade)}
          {px(11, 1, 3, 2, apex ? '#0284C7' : p.main)}
          {px(12, 0, 2, 1, apex ? '#38BDF8' : p.main)}
          {apex && px(11, 1, 1, 3, '#FEF08A')}
          {apex && px(12, 0, 1, 1, '#FFFFFF')}
          {px(6, 5, 12, 9, apex ? '#0C4A6E' : p.main)}
          {px(7, 5, 10, 1, apex ? '#38BDF8' : p.mainShade)}
          {px(5, 8, 1, 4, p.mainShade)}
          {px(18, 8, 1, 4, p.mainShade)}
          {px(7, 6, 2, 2, apex ? '#0F172A' : '#082F49')}
          {px(7, 6, 1, 1, apex ? '#38BDF8' : '#FFFFFF')}
          {px(15, 6, 2, 2, apex ? '#0F172A' : '#082F49')}
          {px(15, 6, 1, 1, apex ? '#38BDF8' : '#FFFFFF')}
          {apex && (
            <g>
              {px(6, 10, 1, 1, '#38BDF8')}
              {px(6, 12, 1, 1, '#7DD3FC')}
              {px(17, 10, 1, 1, '#38BDF8')}
              {px(17, 12, 1, 1, '#7DD3FC')}
            </g>
          )}
          {px(7, 9, 10, 4, p.skin)}
          {px(8, 13, 8, 1, p.skinShade)}
          {px(7, 8, 1, 1, '#FFFFFF')}
          {px(9, 8, 1, 1, '#FFFFFF')}
          {px(11, 8, 1, 1, '#FFFFFF')}
          {px(13, 8, 1, 1, '#FFFFFF')}
          {px(15, 8, 1, 1, '#FFFFFF')}
          {apex && (
            <g>
              {px(8, 8, 1, 1, '#7DD3FC')}
              {px(10, 8, 1, 1, '#7DD3FC')}
              {px(12, 8, 1, 1, '#7DD3FC')}
              {px(14, 8, 1, 1, '#7DD3FC')}
              {px(7, 9, 1, 1, '#FFFFFF')}
              {px(16, 9, 1, 1, '#FFFFFF')}
            </g>
          )}
          {px(9, 10, 1, 2, apex ? '#0EA5E9' : '#261812')}
          {px(14, 10, 1, 2, apex ? '#0EA5E9' : '#261812')}
          {px(8, 12, 1, 1, '#F472B6')}
          {px(15, 12, 1, 1, '#F472B6')}
          {px(11, 12, 2, 1, '#C96B56')}
          {px(8, 14, 8, 4, apex ? '#0C4A6E' : p.main)}
          {px(9, 15, 6, 3, apex ? '#E0F2FE' : p.accent)}
          {px(10, 14, 1, 2, apex ? '#38BDF8' : '#FFFFFF')}
          {px(13, 14, 1, 2, apex ? '#38BDF8' : '#FFFFFF')}
          {px(8, 18, 8, 1, p.mainShade)}
          {px(6, 15, 2, 3, apex ? '#0369A1' : p.main)}
          {px(6, 18, 2, 1, p.skin)}
          {px(16, 15, 2, 3, apex ? '#0369A1' : p.main)}
          {px(16, 18, 2, 1, p.skin)}
          {px(8, 19, 3, 3, '#1E293B')}
          {px(13, 19, 3, 3, '#1E293B')}
          {px(7, 22, 4, 2, apex ? '#0369A1' : p.boot)}
          {px(13, 22, 4, 2, apex ? '#0369A1' : p.boot)}
          {px(7, 23, 4, 1, apex ? '#38BDF8' : '#FFFFFF')}
          {px(13, 23, 4, 1, apex ? '#38BDF8' : '#FFFFFF')}
        </g>
      );
    }

    case 'polar_bear':
      return (
        <g>
          {px(6, 5, 2, 3, p.main)}
          {px(7, 6, 1, 1, p.mainShade)}
          {px(16, 5, 2, 3, p.main)}
          {px(16, 6, 1, 1, p.mainShade)}
          {px(7, 6, 10, 8, p.main)}
          {px(8, 5, 8, 1, p.main)}
          {px(7, 6, 10, 1, p.mainShade)}
          {px(9, 10, 1, 2, '#261812')}
          {px(14, 10, 1, 2, '#261812')}
          {px(8, 12, 1, 1, '#F472B6')}
          {px(15, 12, 1, 1, '#F472B6')}
          {px(10, 11, 4, 2, '#FFFFFF')}
          {px(11, 11, 2, 1, '#261812')}
          {px(8, 14, 8, 4, p.main)}
          {px(8, 18, 8, 1, p.mainShade)}
          {px(9, 15, 6, 3, '#FFFFFF')}
          {px(6, 15, 2, 3, p.mainShade)}
          {px(6, 18, 2, 1, p.main)}
          {px(16, 15, 2, 3, p.mainShade)}
          {px(16, 18, 2, 1, p.main)}
          {px(8, 19, 3, 3, p.main)}
          {px(13, 19, 3, 3, p.main)}
          {px(7, 22, 4, 2, p.boot)}
          {px(13, 22, 4, 2, p.boot)}
        </g>
      );

    case 'archer':
      return (
        <g>
          {px(8, 5, 8, 2, p.hair)}
          {px(7, 6, 10, 2, p.hair)}
          {px(15, 4, 2, 1, p.hair)}
          {px(5, 10, 1, 3, p.hairShade)}
          {px(18, 10, 1, 3, p.hairShade)}
          {drawChibiHeadBase(p)}
          {drawStandardFace(p)}
          {drawHeroicTunic(p)}
          {px(6, 10, 2, 4, p.accent)}
          {px(6, 9, 1, 1, '#F8FAFC')}
          {px(7, 9, 1, 1, '#F8FAFC')}
          {px(3, 14, 1, 6, p.prop || '#B57B3C')}
          {px(4, 13, 1, 1, p.prop || '#B57B3C')}
          {px(4, 20, 1, 1, p.prop || '#B57B3C')}
          {px(4, 14, 1, 6, '#E2E8F0', 0.85)}
          {drawArms(p.skin, p.main, p.skinShade, p.mainShade)}
          {drawLegs(p)}
        </g>
      );

    case 'wizard':
      return (
        <g>
          {px(5, 7, 14, 1, p.mainShade)}
          {px(7, 5, 10, 2, p.main)}
          {px(9, 3, 6, 2, p.main)}
          {px(11, 2, 2, 1, p.mainShade)}
          {px(7, 6, 10, 1, p.accent)}
          {px(7, 8, 10, 5, p.skin)}
          {px(6, 8, 1, 4, p.hair)}
          {px(17, 8, 1, 4, p.hair)}
          {px(8, 12, 8, 2, p.hair)}
          {px(9, 10, 1, 2, '#261812')}
          {px(14, 10, 1, 2, '#261812')}
          {px(8, 14, 8, 7, p.main)}
          {px(7, 21, 10, 3, p.mainShade)}
          {px(11, 14, 2, 9, p.accent)}
          {px(8, 18, 8, 1, p.accentShade)}
          {px(6, 15, 2, 3, p.main)}
          {px(6, 18, 2, 1, p.skin)}
          {px(16, 15, 2, 3, p.main)}
          {px(16, 18, 2, 1, p.skin)}
          {px(4, 11, 1, 13, p.prop || '#8F6235')}
          {px(3, 10, 3, 2, p.accent)}
        </g>
      );

    case 'mermaid':
      return (
        <g>
          {px(7, 5, 10, 3, p.hair)}
          {px(6, 7, 12, 6, p.hair)}
          {px(5, 10, 1, 5, p.hairShade)}
          {px(18, 10, 1, 5, p.hairShade)}
          {px(14, 5, 3, 2, p.flowerColor || '#F472B6')}
          {px(7, 8, 10, 5, p.skin)}
          {px(8, 13, 8, 1, p.skinShade)}
          {drawStandardFace(p)}
          {px(8, 14, 8, 3, p.skin)}
          {px(8, 15, 3, 2, p.main)}
          {px(13, 15, 3, 2, p.main)}
          {px(11, 15, 2, 1, p.accent)}
          {px(6, 14, 2, 4, p.skin)}
          {px(16, 14, 2, 4, p.skin)}
          {px(8, 17, 8, 3, p.main)}
          {px(9, 18, 2, 1, p.accent)}
          {px(13, 18, 2, 1, p.accent)}
          {px(7, 20, 8, 2, p.mainShade)}
          {px(5, 21, 8, 2, p.main)}
          {px(3, 20, 3, 3, p.accent)}
          {px(4, 22, 6, 2, p.mainShade)}
        </g>
      );

    case 'princess':
      return (
        <g>
          {p.hasCrown && drawFloatingCrown()}
          {px(8, 5, 8, 2, '#FDE047', 0.35)}
          {px(8, 5, 8, 2, p.hair)}
          {px(7, 6, 10, 2, p.hair)}
          {px(5, 10, 1, 3, p.hairShade)}
          {px(18, 10, 1, 3, p.hairShade)}
          {drawChibiHeadBase(p)}
          {drawStandardFace(p)}
          {drawHeroicTunic(p)}
          {px(7, 18, 10, 2, p.main)}
          {px(7, 20, 10, 1, p.mainShade)}
          {px(8, 19, 2, 1, p.accent)}
          {px(14, 19, 2, 1, p.accent)}
          {drawArms(p.skin, p.main, p.skinShade, p.mainShade)}
          {drawLegs(p)}
        </g>
      );

    case 'noble':
      return (
        <g>
          {drawFloatingCrown()}
          {px(8, 5, 8, 2, p.hair)}
          {px(7, 6, 10, 2, p.hair)}
          {px(5, 10, 1, 4, p.hairShade)}
          {px(18, 10, 1, 4, p.hairShade)}
          {px(5, 10, 1, 3, '#FDE047', 0.6)}
          {px(18, 10, 1, 3, '#FDE047', 0.6)}
          {drawChibiHeadBase(p)}
          {drawStandardFace(p)}
          {drawHeroicTunic(p)}
          {drawArms(p.skin, p.main, p.skinShade, p.mainShade)}
          {drawLegs(p)}
        </g>
      );

    case 'hero':
      return (
        <g>
          {px(8, 5, 8, 2, p.hair)}
          {px(7, 6, 10, 2, p.hair)}
          {drawChibiHeadBase(p)}
          {px(8, 9, 8, 2, '#1E293B')}
          {px(9, 10, 2, 1, '#38BDF8')}
          {px(13, 10, 2, 1, '#EF4444')}
          {px(8, 12, 1, 1, '#F472B6')}
          {px(15, 12, 1, 1, '#F472B6')}
          {px(11, 12, 2, 1, '#C96B56')}
          {drawHeroicTunic(p)}
          {drawArms(p.skin, p.main, p.skinShade, p.mainShade)}
          {drawLegs(p)}
        </g>
      );

    case 'cap_worker':
      return (
        <g>
          {px(8, 5, 8, 3, p.main)}
          {px(6, 7, 12, 1, p.mainShade)}
          {px(9, 6, 6, 1, '#FFFFFF', 0.45)}
          {drawChibiHeadBase(p)}
          {px(9, 10, 1, 2, '#261812')}
          {px(14, 10, 1, 2, '#261812')}
          {px(8, 12, 1, 1, '#F472B6')}
          {px(15, 12, 1, 1, '#F472B6')}
          {px(8, 12, 8, 2, p.hair)}
          {px(11, 12, 2, 1, '#C96B56')}
          {drawHeroicTunic(p)}
          {drawArms(p.skin, p.main, p.skinShade, p.mainShade)}
          {drawLegs(p)}
        </g>
      );

    case 'ninja':
      return (
        <g>
          {px(7, 6, 10, 8, p.main)}
          {px(7, 6, 10, 1, p.mainShade)}
          {px(4, 10, 3, 2, p.accent)}
          {px(3, 12, 2, 3, p.accentShade)}
          {px(4, 15, 2, 2, p.accent)}
          {px(8, 9, 8, 3, p.skin)}
          {px(9, 10, 1, 1, '#2EE58B')}
          {px(14, 10, 1, 1, '#2EE58B')}
          {px(8, 14, 8, 4, p.main)}
          {px(8, 18, 8, 1, p.mainShade)}
          {px(8, 16, 8, 1, p.accent)}
          {px(11, 16, 2, 2, p.accentShade)}
          {drawArms(p.skin, p.mainShade, p.skinShade, p.mainShade)}
          {drawLegs(p)}
        </g>
      );

    case 'dark_knight':
      return (
        <g>
          {px(5, 4, 2, 4, p.main)}
          {px(17, 4, 2, 4, p.main)}
          {px(7, 5, 10, 9, p.main)}
          {px(7, 5, 10, 1, p.mainShade)}
          {px(9, 8, 1, 3, p.visorSlit || '#C084FC')}
          {px(11, 8, 2, 3, p.visorSlit || '#C084FC')}
          {px(14, 8, 1, 3, p.visorSlit || '#C084FC')}
          {px(6, 14, 12, 2, p.mainShade)}
          {px(6, 14, 3, 2, p.accent)}
          {px(15, 14, 3, 2, p.accent)}
          {px(8, 14, 8, 5, p.main)}
          {px(11, 15, 2, 3, p.accent)}
          {px(9, 15, 6, 1, p.accentShade)}
          {px(6, 16, 2, 3, p.main)}
          {px(16, 16, 2, 3, p.main)}
          {drawLegs(p)}
        </g>
      );

    case 'horn_armor':
      return (
        <g>
          {px(5, 5, 2, 2, p.accent)}
          {px(17, 5, 2, 2, p.accent)}
          {px(7, 5, 10, 9, p.main)}
          {px(7, 5, 10, 1, p.mainShade)}
          {px(8, 9, 8, 2, p.mainShade)}
          {px(9, 9, 6, 1, p.visorSlit || '#FDE047')}
          {px(6, 14, 12, 2, p.accent)}
          {px(8, 14, 8, 4, p.main)}
          {px(8, 18, 8, 1, p.mainShade)}
          {px(9, 15, 6, 2, p.accent)}
          {px(10, 16, 4, 1, p.mainShade)}
          {px(6, 16, 2, 2, p.main)}
          {px(6, 18, 2, 1, p.accent)}
          {px(16, 16, 2, 2, p.main)}
          {px(16, 18, 2, 1, p.accent)}
          {drawLegs(p)}
        </g>
      );

    case 'dwarf':
      return (
        <g>
          {px(8, 5, 8, 2, p.hair)}
          {px(7, 6, 10, 2, p.hair)}
          {drawChibiHeadBase(p)}
          {px(9, 10, 1, 2, '#261812')}
          {px(14, 10, 1, 2, '#261812')}
          {px(8, 12, 1, 1, '#F472B6')}
          {px(15, 12, 1, 1, '#F472B6')}
          {px(8, 12, 8, 4, p.hair)}
          {px(8, 15, 8, 1, p.hairShade)}
          {px(11, 12, 2, 1, '#C96B56')}
          {drawHeroicTunic(p)}
          {drawArms(p.skin, p.main, p.skinShade, p.mainShade)}
          {px(4, 14, 1, 7, p.prop || '#9A4620')}
          {px(3, 12, 3, 3, '#94A3B8')}
          {px(3, 13, 3, 1, '#475569')}
          {drawLegs(p)}
        </g>
      );

    case 'blacksmith':
      return (
        <g>
          {/* Wild forged-ember hair & heavy iron headband */}
          {px(7, 4, 10, 2, p.hair)}
          {px(6, 5, 12, 2, p.hairShade)}
          {/* Forged smith goggles with glowing molten-amber lenses resting on brow */}
          {px(6, 6, 12, 2, '#334155')}
          {px(7, 6, 3, 2, '#1E293B')}
          {px(8, 6, 2, 1, '#F59E0B')}
          {px(8, 7, 1, 1, '#FEF08A')}
          {px(14, 6, 3, 2, '#1E293B')}
          {px(14, 6, 2, 1, '#F59E0B')}
          {px(14, 7, 1, 1, '#FEF08A')}
          {px(11, 6, 2, 1, '#FACC15')}

          {drawChibiHeadBase(p)}
          {/* Crisp forge-lit eyes & cheeks */}
          {px(9, 10, 1, 2, '#261812')}
          {px(14, 10, 1, 2, '#261812')}
          {px(9, 10, 1, 1, '#F59E0B', 0.45)}
          {px(14, 10, 1, 1, '#F59E0B', 0.45)}
          {px(8, 12, 1, 1, '#FB923C', 0.7)}
          {px(15, 12, 1, 1, '#FB923C', 0.7)}

          {/* Braided ember-copper smith beard with golden clasp ring */}
          {px(8, 12, 8, 3, p.hair)}
          {px(9, 15, 6, 1, p.hairShade)}
          {px(10, 12, 4, 1, p.hairShade)}
          {px(11, 14, 2, 1, '#FACC15')}

          {/* Charcoal tunic + heavy scorched-leather blacksmith apron with glowing hearth rune */}
          {px(8, 14, 8, 6, p.main)}
          {px(9, 14, 6, 6, '#5C2D12')}
          {px(10, 14, 4, 5, '#78350F')}
          {/* Leather apron cross-straps */}
          {px(9, 14, 1, 2, '#451A03')}
          {px(14, 14, 1, 2, '#451A03')}
          {px(9, 14, 1, 1, '#FACC15')}
          {px(14, 14, 1, 1, '#FACC15')}
          {/* Glowing forge ember crest in apron center */}
          {px(11, 16, 2, 2, '#F97316')}
          {px(11, 16, 1, 1, '#FEF08A')}
          {/* Heavy studded smith belt */}
          {px(8, 18, 8, 1, '#1C1917')}
          {px(11, 18, 2, 1, '#FACC15')}

          {/* Muscular arms + forged dark-iron gauntlets & molten shoulder pauldron */}
          {drawArms(p.skin, '#334155', p.skinShade, '#1E293B')}
          {px(6, 14, 2, 2, '#475569')}
          {px(6, 15, 2, 1, '#F97316')}
          {px(16, 14, 2, 2, '#475569')}
          {px(16, 15, 2, 1, '#F97316')}

          {/* Signature Mythical Forge Hammer (left hand) */}
          {px(4, 13, 1, 9, '#78350F')}
          {px(4, 14, 1, 1, '#FACC15')}
          {px(4, 20, 1, 2, '#451A03')}
          {/* Massive double-faced forged anvil hammerhead with glowing magma core */}
          {px(1, 10, 7, 4, '#334155')}
          {px(2, 10, 5, 1, '#94A3B8')}
          {px(1, 13, 7, 1, '#0F172A')}
          {/* Molten rune vein across the hammer face */}
          {px(2, 11, 5, 1, '#F97316')}
          {px(3, 11, 3, 1, '#FEF08A')}
          {px(1, 11, 1, 2, '#38BDF8', 0.85)}
          {px(7, 11, 1, 2, '#38BDF8', 0.85)}

          {drawLegs(p)}
        </g>
      );

    case 'sun_god':
      return (
        <g>
          {/* Radiant Golden Sun Crown / 7-Ray Aureole */}
          {px(11, 0, 2, 4, '#FEF08A')}
          {px(11, 0, 2, 1, '#FFFFFF')}
          {px(6, 2, 2, 2, '#FACC15')}
          {px(5, 1, 1, 1, '#FEF08A')}
          {px(16, 2, 2, 2, '#FACC15')}
          {px(18, 1, 1, 1, '#FEF08A')}
          {px(3, 5, 2, 2, '#F97316')}
          {px(19, 5, 2, 2, '#F97316')}
          {/* Golden laurel/diadem base band */}
          {px(6, 5, 12, 2, '#FACC15')}
          {px(7, 5, 10, 1, '#FEF08A')}
          {px(11, 5, 2, 2, '#F97316')}
          {px(11, 5, 1, 1, '#FFFFFF')}
          {/* Swept golden solar hair */}
          {px(6, 6, 12, 2, p.hair)}
          {px(6, 7, 2, 4, p.hairShade)}
          {px(16, 7, 2, 4, p.hairShade)}

          {drawChibiHeadBase(p)}
          {/* Crisp warm heroic eyes with sun-gold gleam */}
          {px(9, 10, 1, 2, '#2E1A04')}
          {px(14, 10, 1, 2, '#2E1A04')}
          {px(9, 10, 1, 1, '#FEF08A')}
          {px(14, 10, 1, 1, '#FEF08A')}
          {px(8, 12, 1, 1, '#FB923C', 0.6)}
          {px(15, 12, 1, 1, '#FB923C', 0.6)}

          {/* Crimson-orange solar cape flowing behind shoulders */}
          {px(5, 14, 2, 7, '#EA580C')}
          {px(17, 14, 2, 7, '#EA580C')}
          {px(5, 20, 2, 1, '#FACC15')}
          {px(17, 20, 2, 1, '#FACC15')}

          {/* Crisp white & gold Greek solar chiton/tunic with diagonal sun sash */}
          {px(8, 14, 8, 6, p.main)}
          {px(8, 18, 8, 2, p.mainShade)}
          {/* Diagonal crimson-orange solar sash */}
          {px(8, 14, 2, 1, '#F97316')}
          {px(9, 15, 2, 1, '#F97316')}
          {px(10, 16, 2, 1, '#EA580C')}
          {px(12, 17, 2, 1, '#EA580C')}
          {px(13, 18, 2, 1, '#C2410C')}
          {/* Gleaming solar disc emblem on chest */}
          {px(11, 15, 2, 2, '#FACC15')}
          {px(11, 15, 1, 1, '#FFFFFF')}
          {/* Golden Olympic waist belt */}
          {px(8, 18, 8, 1, '#D97706')}
          {px(10, 18, 4, 1, '#FACC15')}

          {/* Arms + gold sun-crest shoulder pauldrons & wrist bracers */}
          {drawArms(p.skin, '#FEF3C7', p.skinShade, '#FACC15')}
          {px(6, 14, 2, 2, '#FACC15')}
          {px(6, 14, 1, 1, '#FFFFFF')}
          {px(16, 14, 2, 2, '#FACC15')}
          {px(17, 14, 1, 1, '#FFFFFF')}

          {/* Sun-Disc Scepter / Solar Spear in left hand */}
          {px(4, 10, 1, 13, '#B45309')}
          {px(4, 11, 1, 10, '#FACC15')}
          {px(3, 8, 3, 3, '#F97316')}
          {px(4, 7, 1, 5, '#FEF08A')}
          {px(2, 9, 5, 1, '#FEF08A')}
          {px(4, 9, 1, 1, '#FFFFFF')}

          {/* Winged golden sandals / solar greaves */}
          {drawLegs(p)}
          {px(6, 22, 1, 1, '#FEF08A')}
          {px(17, 22, 1, 1, '#FEF08A')}
        </g>
      );

    case 'sun_moon':
      return (
        <g>
          {/* Split Day & Night Hair: golden sun on left, twilight indigo-silver on right */}
          {px(7, 5, 5, 3, '#FACC15')}
          {px(6, 6, 6, 2, '#F59E0B')}
          {px(6, 8, 1, 5, '#D97706')}
          {px(12, 5, 5, 3, '#4338CA')}
          {px(12, 6, 6, 2, '#6366F1')}
          {px(17, 8, 1, 5, '#312E81')}
          {/* Eclipse Diadem: half sun, half crescent moon crown */}
          {px(8, 4, 8, 1, '#FACC15')}
          {px(12, 4, 4, 1, '#BAE6FD')}
          {px(11, 3, 1, 2, '#FEF08A')}
          {px(12, 3, 1, 2, '#38BDF8')}

          {drawChibiHeadBase(p)}
          {/* Heterochromatic eyes: sunlit amber left eye, moonlit cyan right eye */}
          {px(9, 10, 1, 2, '#78350F')}
          {px(9, 10, 1, 1, '#FEF08A')}
          {px(14, 10, 1, 2, '#0C4A6E')}
          {px(14, 10, 1, 1, '#7DD3FC')}
          {px(8, 12, 1, 1, '#FB923C', 0.6)}
          {px(15, 12, 1, 1, '#38BDF8', 0.6)}

          {/* Split Dawn & Dusk Royal Robe */}
          {px(8, 14, 4, 6, '#EA580C')}
          {px(8, 14, 4, 2, '#F59E0B')}
          {px(12, 14, 4, 6, '#1E1B4B')}
          {px(12, 14, 4, 2, '#3730A3')}
          {/* Golden/silver center eclipse seam */}
          {px(11, 14, 1, 6, '#FACC15')}
          {px(12, 14, 1, 6, '#7DD3FC')}
          {/* Eclipse core chest crest */}
          {px(10, 15, 4, 2, '#0F172A')}
          {px(10, 15, 2, 2, '#FACC15')}
          {px(12, 15, 2, 2, '#E0F2FE')}
          {/* Belt */}
          {px(8, 18, 4, 1, '#D97706')}
          {px(12, 18, 4, 1, '#38BDF8')}

          {/* Arms raised slightly channeling Sun (left) & Moon (right) */}
          {drawArms(p.skin, '#F59E0B', p.skinShade, '#3730A3')}
          {/* Left Sun energy stream into palm */}
          {px(4, 12, 1, 3, '#FEF08A', 0.8)}
          {px(5, 14, 1, 2, '#FACC15', 0.9)}
          {/* Right Moon energy stream into palm */}
          {px(19, 12, 1, 3, '#7DD3FC', 0.8)}
          {px(18, 14, 1, 2, '#E0F2FE', 0.9)}

          {/* Sun & Moon mismatched celestial boots */}
          {px(8, 20, 3, 2, '#D97706')}
          {px(13, 20, 3, 2, '#312E81')}
          {px(7, 22, 4, 2, '#92400E')}
          {px(13, 22, 4, 2, '#1E1B4B')}
          {px(7, 22, 4, 1, '#FACC15')}
          {px(13, 22, 4, 1, '#38BDF8')}
        </g>
      );

    case 'star_paladin':
      return (
        <g>
          {/* Twin winged obsidian-gold paladin helm horns */}
          {px(4, 3, 2, 4, '#38BDF8')}
          {px(5, 2, 1, 2, '#E0F2FE')}
          {px(18, 3, 2, 4, '#A855F7')}
          {px(18, 2, 1, 2, '#F3E8FF')}
          {/* Sleek Star-Iron Greathelm */}
          {px(7, 4, 10, 8, '#1E293B')}
          {px(7, 4, 10, 2, '#334155')}
          {px(11, 2, 2, 3, '#FACC15')}
          {px(11, 2, 1, 1, '#FFFFFF')}
          {/* Faceplate & glowing cyan plasma visor slit */}
          {px(6, 7, 12, 5, '#0F172A')}
          {px(8, 9, 8, 2, '#0284C7')}
          {px(9, 9, 6, 1, '#38BDF8')}
          {px(10, 9, 4, 1, '#E0F2FE')}
          {/* Gold cheek trims */}
          {px(7, 11, 2, 1, '#FACC15')}
          {px(15, 11, 2, 1, '#FACC15')}

          {/* Heavy Star-Iron Chestplate with glowing Astral Core */}
          {px(7, 13, 10, 6, '#1E293B')}
          {px(8, 13, 8, 5, '#334155')}
          {px(8, 13, 8, 1, '#FACC15')}
          {px(10, 15, 4, 2, '#0284C7')}
          {px(11, 15, 2, 2, '#38BDF8')}
          {px(11, 15, 1, 1, '#FFFFFF')}
          {/* Royal violet-cyan waist tabard */}
          {px(8, 18, 8, 2, '#0F172A')}
          {px(10, 18, 4, 3, '#7E22CE')}
          {px(11, 18, 2, 3, '#FACC15')}

          {/* Oversized glowing energy shoulder pauldrons */}
          {px(4, 12, 3, 4, '#334155')}
          {px(4, 12, 3, 1, '#38BDF8')}
          {px(5, 15, 2, 1, '#FACC15')}
          {px(17, 12, 3, 4, '#334155')}
          {px(17, 12, 3, 1, '#A855F7')}
          {px(17, 15, 2, 1, '#FACC15')}
          {drawArms('#334155', '#1E293B', '#0F172A', '#38BDF8')}

          {/* Massive Plasma Star-Greatsword (left side) */}
          {px(2, 6, 2, 11, '#38BDF8')}
          {px(2, 6, 1, 10, '#E0F2FE')}
          {px(3, 5, 1, 1, '#FFFFFF')}
          {px(1, 16, 4, 1, '#FACC15')}
          {px(2, 17, 2, 4, '#475569')}

          {/* Astral Aegis Kite Shield (right side) */}
          {px(19, 13, 4, 6, '#1E1B4B')}
          {px(19, 13, 4, 1, '#FACC15')}
          {px(20, 14, 2, 4, '#A855F7')}
          {px(20, 15, 2, 1, '#38BDF8')}
          {px(20, 19, 2, 1, '#FACC15')}

          {/* Armored titan greaves */}
          {px(8, 20, 3, 2, '#1E293B')}
          {px(13, 20, 3, 2, '#1E293B')}
          {px(7, 22, 4, 2, '#0F172A')}
          {px(13, 22, 4, 2, '#0F172A')}
          {px(7, 22, 4, 1, '#38BDF8')}
          {px(13, 22, 4, 1, '#A855F7')}
        </g>
      );

    case 'viking':
      return (
        <g>
          {px(5, 4, 2, 3, '#E2E8F0')}
          {px(17, 4, 2, 3, '#E2E8F0')}
          {px(7, 5, 10, 3, p.accent)}
          {px(7, 7, 10, 1, p.accentShade)}
          {drawChibiHeadBase(p)}
          {px(9, 10, 1, 2, '#261812')}
          {px(14, 10, 1, 2, '#261812')}
          {px(8, 12, 1, 1, '#F472B6')}
          {px(15, 12, 1, 1, '#F472B6')}
          {px(8, 12, 8, 3, p.hair)}
          {px(8, 14, 8, 1, p.hairShade)}
          {px(11, 12, 2, 1, '#C96B56')}
          {drawHeroicTunic(p)}
          {drawArms(p.skin, p.main, p.skinShade, p.mainShade)}
          {drawLegs(p)}
        </g>
      );

    case 'boxer':
      return (
        <g>
          {px(7, 5, 10, 8, p.main)}
          {px(7, 5, 10, 1, p.mainShade)}
          {px(7, 8, 10, 5, p.skin)}
          {px(8, 13, 8, 1, p.skinShade)}
          {px(9, 10, 1, 2, '#261812')}
          {px(14, 10, 1, 2, '#261812')}
          {px(8, 12, 1, 1, '#F472B6')}
          {px(15, 12, 1, 1, '#F472B6')}
          {px(11, 12, 2, 1, '#FFFFFF')}
          {px(8, 14, 8, 4, p.skin)}
          {px(9, 16, 6, 1, p.skinShade)}
          {px(11, 15, 2, 3, p.skinShade)}
          {px(8, 18, 8, 2, p.accentShade)}
          {px(8, 18, 8, 1, p.accent)}
          {px(6, 15, 2, 2, p.skin)}
          {px(5, 16, 3, 3, p.main)}
          {px(16, 15, 2, 2, p.skin)}
          {px(16, 16, 3, 3, p.main)}
          {px(8, 20, 3, 2, p.skin)}
          {px(13, 20, 3, 2, p.skin)}
          {px(7, 22, 4, 2, p.boot)}
          {px(13, 22, 4, 2, p.boot)}
        </g>
      );

    case 'pirate':
    default:
      if (p.hidePirateOutfit) {
        return (
          <g>
            {px(4, 6, 16, 2, '#5C3317')}
            {px(5, 6, 14, 1, '#92400E')}
            {px(7, 3, 10, 3, '#78350F')}
            {px(8, 3, 8, 1, '#B45309')}
            {px(7, 5, 10, 1, '#1C1917')}
            {px(11, 4, 2, 2, '#FACC15')}
            {px(11, 4, 1, 1, '#FEF08A')}
            {px(7, 8, 10, 5, p.skin)}
            {px(8, 13, 8, 1, p.skinShade)}
            {px(9, 10, 1, 2, '#261812')}
            {px(14, 10, 1, 2, '#261812')}
            {px(9, 12, 6, 1, '#4A2512')}
            {px(10, 13, 4, 1, '#4A2512')}
            {px(7, 13, 10, 2, '#DC2626')}
            {px(10, 15, 4, 1, '#DC2626')}
            {px(11, 16, 2, 1, '#991B1B')}
            {px(8, 14, 8, 4, '#5C3317')}
            {px(10, 14, 4, 4, '#FEF3C7')}
            {px(8, 14, 2, 4, '#451A03')}
            {px(14, 14, 2, 4, '#451A03')}
            {px(14, 15, 1, 1, '#FACC15')}
            {px(13, 16, 3, 1, '#FEF08A')}
            {px(14, 17, 1, 1, '#FACC15')}
            {px(8, 18, 8, 1, '#1C1917')}
            {px(11, 18, 2, 1, '#FACC15')}
            {drawArms(p.skin, '#5C3317', p.skinShade)}
            {px(8, 19, 3, 3, '#1E3A8A')}
            {px(13, 19, 3, 3, '#1E3A8A')}
            {px(7, 22, 4, 2, '#451A03')}
            {px(13, 22, 4, 2, '#451A03')}
            {px(6, 23, 1, 1, '#FACC15')}
            {px(17, 23, 1, 1, '#FACC15')}
          </g>
        );
      }
      return (
        <g>
          {px(5, 6, 14, 2, p.hairShade)}
          {px(7, 4, 10, 2, p.hair)}
          {px(11, 4, 2, 2, '#FACC15')}
          {drawChibiHeadBase(p)}
          {/* Clean aligned eyepatch strap & patch covering left eye socket (y=10..12) */}
          {px(7, 9, 10, 1, '#0F172A')}
          {px(8, 10, 2, 2, '#0F172A')}
          {px(9, 10, 1, 1, '#334155')}
          {/* Right eye aligned cleanly at y=10..12 */}
          {px(14, 10, 1, 2, '#261812')}
          {px(15, 12, 1, 1, '#F472B6')}
          {px(8, 12, 8, 2, p.accent)}
          {drawHeroicTunic(p)}
          {drawArms(p.skin, p.main, p.skinShade, p.mainShade)}
          {drawLegs(p)}
        </g>
      );
  }
}

// ---- Palette Evolution Helpers (makes the ACTUAL character sprite transform every 5 levels) ----
function tierFromLevel(level: number): number {
  const lvl = Math.max(1, Math.min(50, Math.floor(level)));
  return lvl >= 50 ? 10 : Math.floor(lvl / 5);
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const clean = (h: string) => {
    const s = h.replace('#', '');
    if (s.length === 3) {
      return [
        parseInt(s[0] + s[0], 16),
        parseInt(s[1] + s[1], 16),
        parseInt(s[2] + s[2], 16),
      ];
    }
    return [
      parseInt(s.slice(0, 2), 16) || 0,
      parseInt(s.slice(2, 4), 16) || 0,
      parseInt(s.slice(4, 6), 16) || 0,
    ];
  };
  const a = clean(hexA);
  const b = clean(hexB);
  const c = (i: number) =>
    Math.max(0, Math.min(255, Math.round(a[i] + (b[i] - a[i]) * t)))
      .toString(16)
      .padStart(2, '0');
  return `#${c(0)}${c(1)}${c(2)}`;
}

function evolvePalette(base: SpritePalette, char: CharacterDef, tier: number): SpritePalette {
  if (tier <= 0) return base;

  const gold = '#FACC15';
  const goldLight = '#FEF08A';
  const silver = '#CBD5E1';
  const deepRoyal = mixHex(char.secondaryColor, '#0F172A', 0.35);

  const evolved: SpritePalette = { ...base };

  // Outfit main color progresses from starter tunic -> vibrant heroic -> master royal -> sovereign gold-infused
  if (tier === 1) {
    evolved.main = mixHex(base.main, char.primaryColor, 0.25);
    evolved.accent = mixHex(base.accent, silver, 0.25);
  } else if (tier === 2) {
    evolved.main = mixHex(base.main, char.primaryColor, 0.38);
    evolved.accent = mixHex(base.accent, silver, 0.5);
    evolved.boot = mixHex(base.boot, '#475569', 0.4);
  } else if (tier === 3) {
    evolved.main = mixHex(base.main, deepRoyal, 0.28);
    evolved.mainShade = mixHex(base.mainShade, '#09090B', 0.35);
    evolved.accent = mixHex(base.accent, '#F59E0B', 0.45);
    evolved.boot = mixHex(base.boot, '#92400E', 0.45);
  } else if (tier === 4) {
    evolved.main = mixHex(base.main, char.primaryColor, 0.5);
    evolved.accent = mixHex(base.accent, gold, 0.65);
    evolved.accentShade = mixHex(base.accentShade, '#B45309', 0.45);
    evolved.boot = mixHex(base.boot, '#D97706', 0.55);
  } else if (tier === 5) {
    evolved.main = mixHex(base.main, deepRoyal, 0.38);
    evolved.accent = gold;
    evolved.boot = mixHex(gold, '#78350F', 0.35);
    evolved.eye = char.primaryColor;
    if (evolved.visorSlit) evolved.visorSlit = goldLight;
  } else if (tier === 6) {
    evolved.main = mixHex(char.primaryColor, '#0F172A', 0.22);
    evolved.mainShade = mixHex(char.secondaryColor, '#020617', 0.45);
    evolved.accent = gold;
    evolved.accentShade = mixHex(char.accentColor, '#B45309', 0.5);
    evolved.boot = '#D97706';
    evolved.eye = char.accentColor;
    if (evolved.visorSlit) evolved.visorSlit = '#FFFFFF';
  } else if (tier === 7) {
    evolved.main = mixHex(char.primaryColor, char.secondaryColor, 0.25);
    evolved.mainShade = mixHex(char.secondaryColor, '#020617', 0.55);
    evolved.accent = mixHex(gold, '#FFFFFF', 0.18);
    evolved.boot = gold;
    evolved.eye = goldLight;
    if (evolved.visorSlit) evolved.visorSlit = goldLight;
    if (evolved.prop) evolved.prop = gold;
  } else if (tier === 8) {
    evolved.main = mixHex('#1E293B', char.primaryColor, 0.45);
    evolved.mainShade = '#09090B';
    evolved.accent = goldLight;
    evolved.accentShade = '#F59E0B';
    evolved.boot = mixHex(gold, goldLight, 0.35);
    evolved.eye = '#FFFFFF';
    if (evolved.visorSlit) evolved.visorSlit = '#FFFFFF';
    if (evolved.prop) evolved.prop = goldLight;
  } else if (tier === 9) {
    evolved.main = mixHex(char.primaryColor, '#FFFFFF', 0.18);
    evolved.mainShade = mixHex(char.secondaryColor, '#09090B', 0.45);
    evolved.accent = goldLight;
    evolved.accentShade = gold;
    evolved.boot = goldLight;
    evolved.eye = goldLight;
    if (evolved.visorSlit) evolved.visorSlit = '#2EE58B';
    if (evolved.prop) evolved.prop = '#FFFFFF';
  } else {
    // Tier 10 (Level 50 Legend): Grand Sovereign ivory-gold & vibrant class regalia
    evolved.main = mixHex(char.primaryColor, '#FEF9C3', 0.24);
    evolved.mainShade = mixHex(char.secondaryColor, '#09090B', 0.4);
    evolved.accent = '#FEF08A';
    evolved.accentShade = '#D97706';
    evolved.boot = '#FACC15';
    evolved.eye = '#2EE58B';
    if (evolved.visorSlit) evolved.visorSlit = '#2EE58B';
    if (evolved.prop) evolved.prop = '#FEF08A';
  }

  return evolved;
}

// Draws actual armor, outfit, weapon, boot, and facial design changes directly onto the hero sprite
function renderCharacterDesignEvolution(p: SpritePalette, char: CharacterDef, tier: number) {
  if (tier <= 0) return null;

  const isMermaid = p.archetype === 'mermaid';
  const isRobe = p.archetype === 'wizard';
  const isGown = p.archetype === 'princess' || p.archetype === 'noble';
  const isSageMysticalBow = char.id === 'sage' && tier >= 8;
  const isCurrentSharkReel = char.id === 'current' && tier >= 8;
  const isDriftRevolver = char.id === 'drift' && tier >= 6;
  const isDriftSheriff = char.id === 'drift' && tier >= 8;
  const isQuarryMythicForge = char.id === 'quarry' && tier >= 6;
  const isHeliosSunGod = char.id === 'helios' && tier >= 6;
  const isSolsticeSunMoon = char.id === 'solstice' && tier >= 6;
  const isColossusPaladin = char.id === 'colossus' && tier >= 6;
  const isDuskShuriken = char.id === 'dusk' && tier >= 7;
  const hasCustomWeapon =
    isSageMysticalBow ||
    isCurrentSharkReel ||
    isDriftRevolver ||
    isDriftSheriff ||
    isQuarryMythicForge ||
    isHeliosSunGod ||
    isSolsticeSunMoon ||
    isColossusPaladin ||
    isDuskShuriken;

  const silver = '#E2E8F0';
  const silverShade = '#64748B';
  const bronze = '#F59E0B';
  const gold = '#FACC15';
  const goldDeep = '#B45309';
  const goldLight = '#FEF08A';
  const white = '#FFFFFF';
  const glow = char.primaryColor;
  const accentGlow = char.accentColor;

  const trim = tier >= 4 ? gold : tier >= 3 ? bronze : silver;
  const trimShade = tier >= 4 ? goldDeep : tier >= 3 ? '#78350F' : silverShade;

  return (
    <g className="pointer-events-none">
      {/* Tier 1+ (Lvl 5): Upgraded belt & buckle, reinforced boot cuffs, shoulder trim, forehead pin */}
      {tier >= 1 && !isMermaid && !isDriftSheriff && (
        <g>
          {!isCurrentSharkReel && (
            <g>
              {px(8, 18, 8, 1, trimShade)}
              {px(11, 18, 2, 1, trim)}
            </g>
          )}
          {px(6, 16, 2, 1, trim)}
          {px(16, 16, 2, 1, trim)}
          {!isRobe && !isGown && (
            <g>
              {px(7, 22, 4, 1, trim)}
              {px(13, 22, 4, 1, trim)}
            </g>
          )}
          {!isCurrentSharkReel && px(11, 15, 2, 1, tier >= 3 ? gold : accentGlow)}
        </g>
      )}
      {tier >= 1 && isMermaid && (
        <g>
          {px(8, 17, 8, 1, trim)}
          {px(11, 17, 2, 1, goldLight)}
          {px(3, 20, 2, 1, tier >= 4 ? gold : accentGlow)}
        </g>
      )}

      {/* Tier 2+ (Lvl 10): Silver/gold forearm gauntlets, plated shoulder guards, knee armor */}
      {tier >= 2 && (
        <g>
          {!isDriftSheriff && !isCurrentSharkReel && (
            <g>
              {px(6, 14, 3, 2, trim)}
              {px(6, 15, 3, 1, trimShade)}
              {px(15, 14, 3, 2, trim)}
              {px(15, 15, 3, 1, trimShade)}
            </g>
          )}
          {!isDriftSheriff && (
            <g>
              {px(6, 17, 2, 1, trim)}
              {px(16, 17, 2, 1, trim)}
            </g>
          )}
          {!isMermaid && !isRobe && !isGown && !isDriftSheriff && (
            <g>
              {px(9, 20, 1, 1, trim)}
              {px(14, 20, 1, 1, trim)}
            </g>
          )}
          {(isRobe || isGown) && (
            <g>
              {px(7, 21, 10, 1, trim)}
              {px(9, 19, 6, 1, trimShade)}
            </g>
          )}
          {isMermaid && (
            <g>
              {px(6, 21, 2, 1, trim)}
              {px(10, 20, 2, 1, trim)}
            </g>
          )}
        </g>
      )}

      {/* Tier 3+ (Lvl 15): Full hero chestplate tabard, high collar crest, armored shin greaves */}
      {tier >= 3 && !isDriftSheriff && !isCurrentSharkReel && (
        <g>
          {px(8, 13, 8, 1, trimShade)}
          {px(10, 13, 4, 1, trim)}
          {px(9, 14, 6, 4, tier >= 6 ? '#1E293B' : trimShade, 0.85)}
          {px(10, 14, 4, 3, tier >= 7 ? gold : glow, 0.9)}
          {px(11, 15, 2, 2, tier >= 5 ? goldLight : white, 0.9)}
          {!isMermaid && !isRobe && !isGown && (
            <g>
              {px(7, 23, 4, 1, trim)}
              {px(13, 23, 4, 1, trim)}
            </g>
          )}
          {isRobe && px(7, 23, 10, 1, trim)}
          {isGown && px(7, 22, 10, 1, trim)}
        </g>
      )}

      {/* Tier 4+ (Lvl 20): Champion diagonal sash, shoulder ridges, glowing belt core */}
      {tier >= 4 && !isDriftSheriff && !isCurrentSharkReel && (
        <g>
          {px(8, 14, 1, 1, gold)}
          {px(9, 15, 1, 1, gold)}
          {px(10, 16, 1, 1, goldLight)}
          {px(13, 17, 1, 1, gold)}
          {px(14, 18, 1, 1, gold)}
          {px(11, 18, 2, 1, tier >= 6 ? white : accentGlow)}
          {px(6, 14, 1, 2, gold)}
          {px(17, 14, 1, 2, gold)}
        </g>
      )}

      {/* Tier 5+ (Lvl 25): Integrated brow circlet/diadem & luminous eyes/visor flare */}
      {tier >= 5 && (
        <g>
          {!p.hideEyes && !isDriftSheriff && !isCurrentSharkReel && (
            <g>
              {px(7, 8, 10, 1, gold)}
              {px(11, 7, 2, 2, tier >= 8 ? white : glow)}
            </g>
          )}
          {!p.hideEyes && !isDriftSheriff && (
            <g>
              {char.id !== 'drift' && px(9, 10, 1, 1, tier >= 8 ? white : goldLight)}
              {px(14, 10, 1, 1, tier >= 8 ? white : goldLight)}
            </g>
          )}
          {p.hideEyes && (
            <g>
              {px(10, 9, 4, 1, tier >= 8 ? white : goldLight)}
              {px(11, 9, 2, 1, glow)}
            </g>
          )}
        </g>
      )}

      {/* Tier 6+ (Lvl 30): Masterwork flared armor coat/tassets & awakened glowing left-hand weapon */}
      {tier >= 6 && (
        <g>
          {!isMermaid && !isGown && (
            <g>
              {px(7, 18, 2, 2, trimShade)}
              {px(7, 19, 2, 1, gold)}
              {px(15, 18, 2, 2, trimShade)}
              {px(15, 19, 2, 1, gold)}
            </g>
          )}
          {!hasCustomWeapon && (
            <g>
              {px(4, 12, 1, 10, tier >= 8 ? goldLight : gold)}
              {px(3, 10, 3, 2, glow)}
              {px(4, 10, 1, 1, white)}
              {px(3, 19, 3, 1, goldDeep)}
            </g>
          )}

          {/* Drift's Level 30+ Old-Time Sheriff Revolver (six-shooter) */}
          {isDriftRevolver && (
            <g>
              {/* Subtle brass-smoke aura when upgraded to Sheriff tier (Lvl 40+) */}
              {tier >= 8 && px(-1, 11, 8, 7, '#FACC15', 0.14)}
              {/* Curved walnut grip (upgrades to ivory/pearl with gold butt cap at Lvl 40+) */}
              {px(5, 15, 2, 3, tier >= 8 ? '#FEF3C7' : '#78350F')}
              {px(4, 17, 2, 2, tier >= 8 ? '#E7E5E4' : '#451A03')}
              {px(4, 19, 2, 1, tier >= 8 ? gold : '#B45309')}
              {/* Brass trigger guard */}
              {px(3, 16, 2, 1, tier >= 8 ? gold : '#B45309')}
              {/* Revolver frame & rotating cylinder */}
              {px(2, 13, 4, 3, tier >= 8 ? '#D97706' : '#475569')}
              {px(3, 13, 2, 2, tier >= 8 ? goldLight : '#CBD5E1')}
              {px(3, 14, 2, 1, '#1E293B')}
              {/* Cocked hammer spur */}
              {px(5, 12, 1, 1, tier >= 8 ? goldLight : '#94A3B8')}
              {px(6, 12, 1, 1, tier >= 8 ? gold : '#64748B')}
              {/* Long vintage octagonal barrel pointing left */}
              {px(-1, 13, 3, 2, tier >= 8 ? gold : '#334155')}
              {px(-1, 13, 3, 1, tier >= 8 ? goldLight : '#94A3B8')}
              {/* Front sight blade & muzzle tip */}
              {px(-1, 12, 1, 1, tier >= 8 ? white : '#CBD5E1')}
              {px(-1, 14, 1, 1, '#0F172A')}
              {/* Gleaming glint for high-level sheriff */}
              {tier >= 9 && sparkle(-1, 12, goldLight)}
            </g>
          )}

          {/* Quarry's Level 30+ Awakened Molten Mythic Rune-Hammer glow & sparks */}
          {isQuarryMythicForge && (
            <g>
              {px(0, 9, 9, 6, '#F97316', tier >= 8 ? 0.24 : 0.16)}
              {px(1, 10, 7, 1, tier >= 8 ? goldLight : '#FDBA74')}
              {px(2, 11, 5, 1, '#FEF08A')}
              {px(3, 11, 3, 1, white)}
              {px(0, 11, 1, 2, '#38BDF8')}
              {px(8, 11, 1, 2, '#38BDF8')}
              {/* Rising forge embers */}
              {sparkle(2, 7, '#F97316')}
              {sparkle(6, 8, '#FEF08A')}
            </g>
          )}
        </g>
      )}

      {/* Tier 7+ (Lvl 35): Rune-etched glowing energy seams along torso, gauntlets & boots */}
      {tier >= 7 && (
        <g>
          {px(9, 16, 1, 2, glow)}
          {px(14, 16, 1, 2, glow)}
          {px(6, 16, 1, 1, goldLight)}
          {px(17, 16, 1, 1, goldLight)}
          {!isMermaid && !isRobe && !isGown && (
            <g>
              {px(9, 21, 1, 2, accentGlow)}
              {px(14, 21, 1, 2, accentGlow)}
            </g>
          )}
          {/* Glowing diamond core in chest (kept clear of Drift's sheriff star) */}
          {!isDriftSheriff && (
            <g>
              {px(11, 15, 2, 2, white)}
              {px(11, 16, 2, 1, glow)}
            </g>
          )}

          {/* Dusk's signature spinning Shadow Shuriken (Lvl 35+) */}
          {isDuskShuriken && (
            <g>
              {/* Soft twilight aura behind spinning shuriken */}
              {px(-1, 11, 6, 6, tier >= 9 ? '#2EE58B' : '#A855F7', 0.2)}
              <g className="animate-shuriken-spin">
                {/* 4-point razor-sharp ninja star centered at (2, 14) */}
                {px(1.5, 10.5, 1, 7, tier >= 10 ? goldLight : '#E2E8F0')}
                {px(-1.5, 13.5, 7, 1, tier >= 10 ? goldLight : '#E2E8F0')}
                {px(0.5, 12.5, 3, 3, '#1E1B4B')}
                {px(1, 13, 2, 2, tier >= 8 ? gold : '#A855F7')}
                {px(1.5, 13.5, 1, 1, white)}
                {/* Glowing blade tip glints */}
                {px(1.5, 10.5, 1, 1, tier >= 9 ? '#2EE58B' : goldLight)}
                {px(1.5, 16.5, 1, 1, tier >= 9 ? '#2EE58B' : goldLight)}
                {px(-1.5, 13.5, 1, 1, tier >= 9 ? '#2EE58B' : goldLight)}
                {px(4.5, 13.5, 1, 1, tier >= 9 ? '#2EE58B' : goldLight)}
              </g>
              {/* Lvl 40+: Second orbiting twin shuriken on right side */}
              {tier >= 8 && (
                <g className="animate-shuriken-spin">
                  {px(20.5, 10, 1, 5, tier >= 10 ? goldLight : '#CBD5E1')}
                  {px(18.5, 12, 5, 1, tier >= 10 ? goldLight : '#CBD5E1')}
                  {px(20.5, 12, 1, 1, '#FACC15')}
                </g>
              )}
              {tier >= 9 && (
                <g>
                  {sparkle(0, 9, white)}
                  {sparkle(4, 18, '#2EE58B')}
                </g>
              )}
            </g>
          )}
        </g>
      )}

      {/* Tier 8+ (Lvl 40): Celestial ivory-gold breastplate & blazing cheek/helm markings */}
      {tier >= 8 && (
        <g>
          {/* Celestial breastplate trim (kept clear on Drift's Cowboy Sheriff vest) */}
          {!isDriftSheriff && (
            <g>
              {px(7, 14, 10, 1, goldLight)}
              {px(9, 14, 6, 1, white)}
              {px(4, 13, 2, 1, goldLight)}
              {px(18, 13, 2, 1, goldLight)}
            </g>
          )}
          {/* Illuminated battle-rune blade aura (or character signature weapon) */}
          {!hasCustomWeapon && (
            <g>
              {px(2, 7, 3, 3, accentGlow, 0.85)}
              {px(3, 6, 1, 5, white)}
            </g>
          )}

          {/* Current's Level 40+ Super Cool Deep-Sea Shark Reel */}
          {isCurrentSharkReel && (
            <g>
              {/* Electric ocean aura behind the shark reel */}
              {px(-1, 11, 6, 10, '#0EA5E9', tier >= 10 ? 0.28 : 0.18)}
              {/* Sleek deep-sea shark-fin fishing rod shaft */}
              {px(3, 7, 1, 15, '#0F172A')}
              {px(3, 8, 1, 12, '#38BDF8')}
              {px(2, 6, 2, 1, white)}
              {/* Glowing line trailing off the rod tip */}
              {px(1, 7, 1, 4, '#A5F3FC', 0.85)}
              {px(0, 11, 1, 1, goldLight)}
              {/* Oversized Spinning Shark Reel Drum */}
              {px(0, 14, 4, 5, '#0C4A6E')}
              {px(1, 13, 2, 7, gold)}
              {px(0, 15, 4, 3, '#0284C7')}
              {/* Coiled electric-cyan fishing line core */}
              {px(1, 15, 2, 3, '#38BDF8')}
              {px(1, 16, 2, 1, '#E0F2FE')}
              {/* Shark-tooth drag guard on reel top */}
              {px(0, 14, 1, 1, white)}
              {px(2, 14, 1, 1, white)}
              {/* Golden spinning crank handle sticking out left */}
              {px(-1, 16, 1, 1, goldLight)}
              {px(-2, 15, 1, 2, gold)}
              {tier >= 9 && (
                <g>
                  {sparkle(1, 6, '#7DD3FC')}
                  {sparkle(0, 20, white)}
                </g>
              )}
              {tier >= 10 && (
                <g>
                  {sparkle(2, 12, goldLight)}
                  {px(1, 15, 1, 1, white)}
                </g>
              )}
            </g>
          )}

          {/* Drift's Level 40+ Cowboy Sheriff coiled golden lasso (right hip, clear of left-hand revolver) & marshal star */}
          {isDriftSheriff && (
            <g>
              {/* Coiled golden lasso rope on sheriff's right hip */}
              {px(18, 15, 4, 1, '#FACC15')}
              {px(18, 16, 1, 4, '#D97706')}
              {px(21, 16, 1, 4, '#FACC15')}
              {px(18, 20, 4, 1, '#D97706')}
              {px(19, 17, 2, 2, '#FEF08A', 0.35)}
              {/* Diagonal lasso loop extending upward */}
              {px(20, 12, 1, 3, '#FACC15')}
              {px(18, 11, 2, 1, '#FEF08A')}
              {/* Gleaming golden star aura floating over hat/badge */}
              {sparkle(21, 9, goldLight)}
              {px(14, 16, 1, 1, white)}
              {tier >= 10 && (
                <g>
                  {px(7, 3, 10, 1, '#FEF08A')}
                  {sparkle(20, 6, goldLight)}
                </g>
              )}
            </g>
          )}

          {/* Quarry's Level 40+ Mythical God-Smith floating star-anvil & forge flame shoulder plumes */}
          {isQuarryMythicForge && (
            <g>
              {/* Twin rising dragonfire shoulder plumes */}
              {px(5, 11, 2, 3, '#F97316', 0.85)}
              {px(5, 10, 1, 2, '#FEF08A')}
              {px(17, 11, 2, 3, '#F97316', 0.85)}
              {px(18, 10, 1, 2, '#FEF08A')}
              {/* Floating mini glowing star-anvil on right side */}
              {px(18, 14, 5, 1, '#38BDF8', 0.35)}
              {px(18, 15, 5, 1, '#94A3B8')}
              {px(19, 15, 3, 1, '#E2E8F0')}
              {px(19, 16, 2, 2, '#475569')}
              {px(18, 18, 4, 1, '#334155')}
              {px(20, 16, 1, 1, '#F97316')}
              {sparkle(20, 12, '#38BDF8')}
              {tier >= 10 && (
                <g>
                  {sparkle(1, 6, white)}
                  {sparkle(22, 11, goldLight)}
                </g>
              )}
            </g>
          )}
          {isSageMysticalBow && (
            <g>
              {/* Soft mystical aura glow behind the recurve bow */}
              {px(0, 8, 5, 14, '#2EE58B', tier >= 10 ? 0.24 : 0.16)}
              {px(1, 7, 4, 16, '#6EE7B7', 0.12)}

              {/* Upper recurve bow limb (gold outer frame + glowing emerald rune inlay) */}
              {px(4, 6, 1, 1, tier >= 10 ? white : '#6EE7B7')}
              {px(3, 7, 2, 1, goldLight)}
              {px(2, 8, 2, 1, tier >= 10 ? goldLight : gold)}
              {px(3, 8, 1, 1, '#2EE58B')}
              {px(1, 9, 2, 2, tier >= 10 ? goldLight : gold)}
              {px(2, 9, 1, 2, '#34D399')}
              {px(1, 11, 1, 3, tier >= 10 ? goldLight : gold)}
              {px(2, 11, 1, 3, '#2EE58B')}

              {/* Center crystal-bound riser grip */}
              {px(0, 14, 1, 3, goldDeep)}
              {px(1, 14, 1, 3, goldLight)}
              {px(2, 14, 1, 3, '#065F46')}
              {px(1, 15, 1, 1, white)}

              {/* Lower recurve bow limb */}
              {px(1, 17, 1, 3, tier >= 10 ? goldLight : gold)}
              {px(2, 17, 1, 3, '#2EE58B')}
              {px(1, 20, 2, 2, tier >= 10 ? goldLight : gold)}
              {px(2, 20, 1, 2, '#34D399')}
              {px(2, 22, 2, 1, tier >= 10 ? goldLight : gold)}
              {px(3, 22, 1, 1, '#2EE58B')}
              {px(3, 23, 2, 1, goldLight)}
              {px(4, 24, 1, 1, tier >= 10 ? white : '#6EE7B7')}

              {/* Luminous starlight bowstring */}
              {px(4, 8, 1, 15, tier >= 10 ? '#FEF08A' : '#A7F3D0', 0.9)}
              {px(4, 14, 1, 3, white, 0.95)}

              {/* Nocked mystical energy arrow */}
              {px(0, 15, 4, 1, tier >= 10 ? '#FEF08A' : '#6EE7B7')}
              {px(-1, 14, 1, 3, '#2EE58B')}
              {px(-2, 15, 2, 1, white)}
              {px(4, 14, 1, 1, gold)}
              {px(4, 16, 1, 1, gold)}

              {/* Leaf-spirit wing wisps & sparkles at Mythic (45+) / Legend (50) */}
              {tier >= 9 && (
                <g>
                  {px(0, 7, 1, 2, '#A7F3D0')}
                  {px(0, 22, 1, 2, '#A7F3D0')}
                  {sparkle(0, 11, white)}
                </g>
              )}
              {tier >= 10 && (
                <g>
                  {px(-3, 15, 1, 1, goldLight)}
                  {sparkle(2, 6, goldLight)}
                  {sparkle(2, 24, goldLight)}
                </g>
              )}
            </g>
          )}
        </g>
      )}

      {/* Tier 9+ (Lvl 45): Mythic glowing energy ribs & illuminated face markings */}
      {tier >= 9 && !isDriftSheriff && !isCurrentSharkReel && (
        <g>
          {px(8, 15, 2, 1, goldLight)}
          {px(14, 15, 2, 1, goldLight)}
          {px(8, 17, 2, 1, goldLight)}
          {px(14, 17, 2, 1, goldLight)}
          {/* Luminous mythic cheek/eye markings */}
          {!p.hideEyes && (
            <g>
              {px(8, 11, 1, 1, glow)}
              {px(15, 11, 1, 1, glow)}
            </g>
          )}
          {/* Upgraded blazing shoulder spikes */}
          {px(4, 12, 1, 2, white)}
          {px(19, 12, 1, 2, white)}
        </g>
      )}

      {/* Tier 10 (Lvl 50 Legend): Grand Sovereign ivory-gold regalia & blazing star scepter */}
      {tier >= 10 && (
        <g>
          {/* Full sovereign emerald-core chest crest (kept clear on Drift Cowboy Sheriff & Shark Hoodie) */}
          {!isDriftSheriff && !isCurrentSharkReel && (
            <g>
              {px(10, 14, 4, 4, goldLight)}
              {px(11, 15, 2, 2, '#2EE58B')}
              {px(11, 15, 1, 1, white)}
              {px(4, 14, 3, 1, white)}
              {px(17, 14, 3, 1, white)}
            </g>
          )}
          {/* Legend blazing star-tipped scepter (suppressed for heroes with custom signature weapons) */}
          {!hasCustomWeapon && (
            <g>
              {px(1, 5, 5, 1, goldLight)}
              {px(3, 3, 1, 5, white)}
              {px(2, 5, 3, 1, '#2EE58B')}
            </g>
          )}
        </g>
      )}
    </g>
  );
}

// ---- 10-Stage Visual Evolution System (upgrades every 5 levels, Lvl 1 -> 50) ----
// Backdrop renders BEHIND the hero (capes, shoulder blades, halos, wings, ground sigils)
export function renderEvolutionBackdrop(char: CharacterDef, level: number) {
  const lvl = Math.max(1, Math.min(50, Math.floor(level)));
  const isElderwood = char.id === 'elderwood';
  const isHelios = char.id === 'helios';
  const isSolstice = char.id === 'solstice';
  const isCoralReef = char.id === 'coral' && lvl >= 40;

  if (lvl < 10 && !isElderwood && !isHelios && !isSolstice) return null;

  const main = char.primaryColor;
  const accent = char.accentColor;
  const gold = '#FACC15';
  const goldDeep = '#D97706';
  const goldLight = '#FEF08A';
  const white = '#FFFFFF';

  return (
    <g className="pointer-events-none">
      {/* Solstice: Commands BOTH a blazing golden Sun (left) and a silver-cyan Crescent Moon (right) */}
      {isSolstice && (
        <g>
          {/* Split day/night celestial atmospheric glow */}
          {px(-2, 1, 14, 22, '#F59E0B', 0.08)}
          {px(12, 1, 14, 22, '#38BDF8', 0.09)}

          {/* Orbiting Blazing Sun on LEFT */}
          <g className="animate-aura-pulse" style={{ transformOrigin: '2px 7px' }}>
            {px(-2, 3, 8, 8, '#F97316', 0.16)}
            {px(0, 5, 4, 4, '#FACC15')}
            {px(1, 6, 2, 2, '#FEF08A')}
            {px(1, 6, 1, 1, '#FFFFFF')}
            {/* Crisp solar rays */}
            {px(1, 3, 2, 1, '#FEF08A')}
            {px(1, 10, 2, 1, '#F97316')}
            {px(-2, 6, 1, 2, '#FACC15')}
            {px(5, 6, 1, 2, '#FACC15')}
          </g>

          {/* Orbiting Luminous Crescent Moon on RIGHT */}
          <g className="animate-aura-pulse" style={{ transformOrigin: '22px 7px' }}>
            {px(18, 3, 8, 8, '#38BDF8', 0.18)}
            {/* Silver-cyan crescent pixel shape */}
            {px(21, 4, 3, 1, '#BAE6FD')}
            {px(20, 5, 2, 1, '#E0F2FE')}
            {px(20, 6, 2, 3, '#7DD3FC')}
            {px(20, 9, 2, 1, '#E0F2FE')}
            {px(21, 10, 3, 1, '#BAE6FD')}
            {px(22, 5, 2, 1, '#38BDF8')}
            {px(22, 9, 2, 1, '#38BDF8')}
            {/* Crisp moon-side twinkling stars */}
            {sparkle(24, 3, '#E0F2FE')}
            {px(19, 11, 1, 1, '#FFFFFF')}
            {px(24, 11, 1, 1, '#BAE6FD')}
          </g>

          {/* Subtle golden/silver balance arc linking Sun & Moon behind shoulders */}
          {px(5, 2, 5, 1, '#FACC15', 0.35)}
          {px(14, 2, 5, 1, '#7DD3FC', 0.35)}
          {sparkle(-1, 11, '#FACC15')}
        </g>
      )}
      {/* Elderwood: Always surrounded by ancient mystical glowing forest trees */}
      {isElderwood && (
        <g>
          {/* Soft mossy emerald forest mist base */}
          {px(-1, 21, 26, 4, '#064E3B', 0.35)}
          {px(1, 23, 22, 2, '#10B981', 0.25)}

          {/* Left Ancient Mystical Tree */}
          {px(1, 14, 2, 10, '#3B2818')}
          {px(2, 15, 1, 9, '#5C3A21')}
          {px(0, 23, 4, 1, '#3B2818')}
          {px(0, 22, 2, 1, '#10B981')}
          {/* Left lush glowing canopy */}
          {px(-2, 8, 7, 5, '#064E3B')}
          {px(-1, 6, 6, 6, '#047857')}
          {px(0, 5, 4, 3, '#10B981')}
          {px(1, 6, 2, 2, '#6EE7B7')}
          {px(-1, 11, 5, 2, '#059669')}
          {/* Hanging luminescent vine & wisp */}
          {px(3, 12, 1, 3, '#34D399', 0.8)}
          {px(3, 15, 1, 1, '#FEF08A')}
          {sparkle(0, 4, '#6EE7B7')}

          {/* Right Ancient Mystical Tree */}
          {px(21, 14, 2, 10, '#3B2818')}
          {px(21, 15, 1, 9, '#5C3A21')}
          {px(20, 23, 4, 1, '#3B2818')}
          {px(22, 22, 2, 1, '#10B981')}
          {/* Right lush glowing canopy */}
          {px(19, 8, 7, 5, '#064E3B')}
          {px(19, 6, 6, 6, '#047857')}
          {px(20, 5, 4, 3, '#10B981')}
          {px(21, 6, 2, 2, '#6EE7B7')}
          {px(20, 11, 5, 2, '#059669')}
          {/* Hanging luminescent vine & wisp */}
          {px(20, 12, 1, 3, '#34D399', 0.8)}
          {px(20, 15, 1, 1, '#FEF08A')}
          {sparkle(23, 4, '#F5A623')}
          {lvl >= 25 && (
            <g>
              {px(-1, 9, 1, 1, '#FEF08A')}
              {px(24, 9, 1, 1, '#6EE7B7')}
            </g>
          )}
        </g>
      )}

      {/* Helios: Blazing Greek Sun-God sunburst rays behind head & shoulders */}
      {isHelios && (
        <g className="animate-aura-pulse" style={{ transformOrigin: '12px 9px' }}>
          {px(3, 2, 18, 16, '#F97316', 0.08)}
          {px(6, 4, 12, 12, '#FACC15', 0.14)}
          {/* Crisp radial sun rays */}
          {px(11, -1, 2, 3, '#FEF08A', 0.8)}
          {px(3, 0, 2, 2, '#FACC15', 0.65)}
          {px(19, 0, 2, 2, '#FACC15', 0.65)}
          {px(-1, 7, 3, 2, '#F97316', 0.7)}
          {px(22, 7, 3, 2, '#F97316', 0.7)}
          {px(1, 13, 2, 2, '#FACC15', 0.55)}
          {px(21, 13, 2, 2, '#FACC15', 0.55)}
        </g>
      )}

      {/* Coral (Level 40+): Vibrant underwater coral reef framing Coral */}
      {isCoralReef && (
        <g>
          {/* Shallow teal reef glow & sandy seafloor */}
          {px(-2, 15, 28, 10, '#0D9488', 0.18)}
          {px(-1, 23, 26, 2, '#FDE68A', 0.45)}
          {px(1, 24, 22, 1, '#D97706', 0.35)}

          {/* Left kelp frond */}
          {px(0, 12, 1, 11, '#0D9488')}
          {px(-1, 14, 1, 2, '#2DD4BF')}
          {px(1, 17, 1, 2, '#2DD4BF')}
          {px(-1, 19, 1, 2, '#14B8A6')}

          {/* Left branching pink staghorn coral */}
          {px(1, 18, 2, 5, '#E11D48')}
          {px(0, 17, 1, 3, '#FB7185')}
          {px(3, 19, 1, 3, '#FB7185')}
          {px(0, 16, 1, 1, '#FDA4AF')}
          {px(2, 17, 1, 1, '#FDA4AF')}
          {px(3, 18, 1, 1, '#FDA4AF')}
          {/* Small violet tube coral */}
          {px(4, 21, 1, 2, '#A855F7')}
          {px(5, 20, 1, 3, '#C084FC')}

          {/* Right kelp frond */}
          {px(23, 11, 1, 12, '#0D9488')}
          {px(24, 13, 1, 2, '#2DD4BF')}
          {px(22, 16, 1, 2, '#2DD4BF')}
          {px(24, 18, 1, 2, '#14B8A6')}

          {/* Right orange/gold fan coral & sea anemone */}
          {px(20, 18, 2, 5, '#EA580C')}
          {px(19, 17, 1, 3, '#FB923C')}
          {px(22, 19, 1, 3, '#FB923C')}
          {px(19, 16, 1, 1, '#FACC15')}
          {px(21, 17, 1, 1, '#FACC15')}
          {px(22, 18, 1, 1, '#FDE047')}
          {/* Glowing pink sea anemone */}
          {px(18, 21, 2, 2, '#EC4899')}
          {px(18, 20, 1, 1, '#F9A8D4')}
          {px(19, 20, 1, 1, '#2DD4BF')}

          {/* Floating underwater aqua bubbles & shimmer */}
          {px(-1, 8, 1, 1, '#E0F2FE', 0.85)}
          {px(2, 6, 2, 2, '#99F6E4', 0.45)}
          {px(2, 6, 1, 1, '#FFFFFF', 0.9)}
          {px(22, 7, 2, 2, '#99F6E4', 0.45)}
          {px(22, 7, 1, 1, '#FFFFFF', 0.9)}
          {px(24, 10, 1, 1, '#E0F2FE', 0.85)}
        </g>
      )}

      {/* Lvl 10+: subtle class aura wash behind torso */}
      {lvl >= 10 && lvl < 25 && (
        <g opacity={lvl >= 20 ? 0.24 : 0.14}>
          {px(4, 12, 16, 11, main)}
          {px(6, 10, 12, 13, accent)}
        </g>
      )}

      {/* Lvl 35+: radiant ground energy ring / pedestal sigil */}
      {lvl >= 35 && (
        <g>
          {px(3, 24, 18, 1, lvl >= 50 ? gold : accent, lvl >= 50 ? 0.5 : 0.3)}
          {px(5, 23, 14, 1, lvl >= 50 ? goldLight : main, 0.28)}
          {px(6, 25, 12, 1, lvl >= 50 ? goldDeep : main, 0.38)}
          {lvl >= 50 && (
            <g>
              {px(1, 24, 2, 1, goldLight, 0.78)}
              {px(21, 24, 2, 1, goldLight, 0.78)}
              {px(9, 25, 6, 1, white, 0.5)}
            </g>
          )}
        </g>
      )}

      {/* Lvl 25+: radiant pixel back-halo ring behind head */}
      {lvl >= 25 && (
        <g
          className={lvl >= 40 ? 'animate-aura-pulse' : undefined}
          style={{ transformOrigin: '12px 9px' }}
        >
          {/* Outer halo ring */}
          {px(7, 1, 10, 1, lvl >= 45 ? goldLight : gold, 0.85)}
          {px(5, 2, 2, 1, gold, 0.75)}
          {px(17, 2, 2, 1, gold, 0.75)}
          {px(4, 3, 1, 3, goldDeep, 0.7)}
          {px(19, 3, 1, 3, goldDeep, 0.7)}
          {px(3, 6, 1, 5, lvl >= 40 ? gold : accent, 0.6)}
          {px(20, 6, 1, 5, lvl >= 40 ? gold : accent, 0.6)}
          {px(4, 11, 1, 2, goldDeep, 0.55)}
          {px(19, 11, 1, 2, goldDeep, 0.55)}

          {/* Lvl 45+: inner double halo */}
          {lvl >= 45 && (
            <g opacity="0.82">
              {px(8, 3, 8, 1, white, 0.65)}
              {px(6, 4, 2, 1, goldLight, 0.65)}
              {px(16, 4, 2, 1, goldLight, 0.65)}
              {px(5, 5, 1, 5, accent, 0.65)}
              {px(18, 5, 1, 5, accent, 0.65)}
            </g>
          )}

          {/* Lvl 50: solar sunburst rays */}
          {lvl >= 50 && (
            <g opacity="0.92">
              {px(11, -1, 2, 2, goldLight)}
              {px(2, 1, 2, 1, gold)}
              {px(20, 1, 2, 1, gold)}
              {px(0, 7, 2, 1, goldLight)}
              {px(22, 7, 2, 1, goldLight)}
              {px(2, 13, 1, 1, white)}
              {px(21, 13, 1, 1, white)}
            </g>
          )}
        </g>
      )}

      {/* Lvl 15+: flowing hero cape peeking behind shoulders & torso */}
      {lvl >= 15 && (
        <g>
          {px(4, 14, 3, 7, lvl >= 40 ? goldDeep : main)}
          {px(3, 16, 2, 6, lvl >= 40 ? main : char.secondaryColor)}
          {px(17, 14, 3, 7, lvl >= 40 ? goldDeep : main)}
          {px(19, 16, 2, 6, lvl >= 40 ? main : char.secondaryColor)}
          {lvl >= 20 && (
            <g>
              {px(3, 21, 3, 1, gold)}
              {px(18, 21, 3, 1, gold)}
              {px(4, 14, 1, 1, goldLight)}
              {px(19, 14, 1, 1, goldLight)}
            </g>
          )}
          {lvl >= 40 && (
            <g>
              {px(2, 18, 2, 4, main)}
              {px(20, 18, 2, 4, main)}
              {px(2, 22, 4, 1, goldLight)}
              {px(18, 22, 4, 1, goldLight)}
            </g>
          )}
        </g>
      )}

      {/* Lvl 20–29: upturned twin shoulder energy tufts / mini blades */}
      {lvl >= 20 && lvl < 30 && (
        <g>
          {px(3, 11, 2, 3, accent)}
          {px(2, 9, 2, 2, main)}
          {px(19, 11, 2, 3, accent)}
          {px(20, 9, 2, 2, main)}
          {lvl >= 25 && (
            <g>
              {px(1, 8, 1, 2, goldLight)}
              {px(22, 8, 1, 2, goldLight)}
            </g>
          )}
        </g>
      )}

      {/* Lvl 30+: soaring pixel energy wings */}
      {lvl >= 30 && (
        <g
          className="animate-aura-pulse"
          style={{ transformOrigin: '12px 14px' }}
        >
          {/* Left wing */}
          {px(3, 10, 3, 5, main)}
          {px(1, 9, 3, 4, accent)}
          {px(0, 8, 2, 3, lvl >= 35 ? gold : accent)}
          {px(1, 13, 3, 2, char.secondaryColor)}
          {/* Right wing */}
          {px(18, 10, 3, 5, main)}
          {px(20, 9, 3, 4, accent)}
          {px(22, 8, 2, 3, lvl >= 35 ? gold : accent)}
          {px(20, 13, 3, 2, char.secondaryColor)}

          {/* Lvl 35+: expanded golden-trimmed upper wing feathers */}
          {lvl >= 35 && (
            <g>
              {px(-1, 6, 3, 3, accent)}
              {px(-2, 5, 2, 2, gold)}
              {px(0, 11, 2, 3, main)}
              {px(22, 6, 3, 3, accent)}
              {px(24, 5, 2, 2, gold)}
              {px(22, 11, 2, 3, main)}
            </g>
          )}

          {/* Lvl 45+: dual-tone ascended tall pinions */}
          {lvl >= 45 && (
            <g>
              {px(-2, 3, 3, 3, goldLight)}
              {px(-1, 4, 2, 3, white, 0.78)}
              {px(-1, 12, 2, 4, main)}
              {px(0, 15, 3, 2, goldDeep)}

              {px(23, 3, 3, 3, goldLight)}
              {px(23, 4, 2, 3, white, 0.78)}
              {px(23, 12, 2, 4, main)}
              {px(21, 15, 3, 2, goldDeep)}
            </g>
          )}

          {/* Lvl 50: grand sovereign sweeping prismatic wings */}
          {lvl >= 50 && (
            <g>
              {px(-3, 1, 2, 3, gold)}
              {px(-3, 4, 1, 6, goldLight)}
              {px(-2, 10, 2, 5, gold)}
              {px(-1, 16, 3, 2, goldLight)}
              {px(1, 7, 2, 2, white, 0.88)}

              {px(25, 1, 2, 3, gold)}
              {px(26, 4, 1, 6, goldLight)}
              {px(24, 10, 2, 5, gold)}
              {px(22, 16, 3, 2, goldLight)}
              {px(21, 7, 2, 2, white, 0.88)}
            </g>
          )}
        </g>
      )}
    </g>
  );
}

// Foreground renders floating highlights ABOVE the hero (floating crowns, rune crystals, sparkles)
export function renderEvolutionForeground(char: CharacterDef, level: number) {
  const lvl = Math.max(1, Math.min(50, Math.floor(level)));
  if (lvl < 5) return null;

  const accent = char.accentColor;
  const gold = '#FACC15';
  const goldDeep = '#D97706';
  const goldLight = '#FEF08A';
  const white = '#FFFFFF';

  return (
    <g className="pointer-events-none">
      {/* Lvl 5–9: Apprentice spark mote */}
      {lvl >= 5 && lvl < 10 && sparkle(21, 5, accent)}

      {/* Lvl 10+: twin crest sparkles */}
      {lvl >= 10 && (
        <g>
          {sparkle(2, 6, lvl >= 20 ? gold : accent)}
          {sparkle(21, 6, lvl >= 20 ? gold : accent)}
        </g>
      )}

      {/* Lvl 35+: floating orbiting rune crystals */}
      {lvl >= 35 && (
        <g>
          {px(0, 4, 2, 2, accent)}
          {px(0, 3, 1, 1, white, 0.9)}
          {px(22, 11, 2, 2, accent)}
          {px(23, 10, 1, 1, white, 0.9)}
          {lvl >= 45 && (
            <g>
              {!(['sage', 'current', 'drift', 'dusk', 'quarry', 'helios', 'solstice', 'colossus'].includes(char.id)) && px(1, 18, 1, 2, goldLight)}
              {px(22, 4, 1, 2, goldLight)}
            </g>
          )}
        </g>
      )}

      {/* Lvl 40–49: floating star-crown halo above head */}
      {lvl >= 40 && lvl < 50 && (
        <g>
          {px(8, 0, 8, 1, gold)}
          {px(10, -1, 4, 1, goldLight)}
          {px(11, -1, 2, 1, white, 0.9)}
        </g>
      )}

      {/* Lvl 50: Legend floating golden sovereign crown & rising starlight */}
      {lvl >= 50 && (
        <g>
          {px(7, -1, 10, 1, goldDeep)}
          {px(7, -2, 10, 1, gold)}
          {px(7, -4, 2, 2, gold)}
          {px(11, -5, 2, 3, goldLight)}
          {px(15, -4, 2, 2, gold)}
          {px(11, -3, 2, 2, '#2EE58B')}
          {px(8, -3, 1, 1, white)}
          {px(15, -3, 1, 1, white)}
          {sparkle(-1, 2, goldLight)}
          {sparkle(24, 2, goldLight)}
          {sparkle(2, 20, white)}
          {sparkle(21, 20, white)}
        </g>
      )}
    </g>
  );
}

export function renderChibiSprite(char: CharacterDef, level = 1) {
  const basePalette = CHARACTER_SPRITES[char.id] || {
    archetype: 'hero' as Archetype,
    skin: '#F4C992',
    skinShade: '#D49E60',
    hair: char.secondaryColor,
    hairShade: '#1E293B',
    main: char.primaryColor,
    mainShade: char.secondaryColor,
    accent: char.accentColor,
    accentShade: char.secondaryColor,
    boot: '#334155',
  };

  const tier = tierFromLevel(level);
  const evolvedPalette = evolvePalette(basePalette, char, tier);
  if (char.id === 'sage' && tier >= 8) {
    evolvedPalette.hideSideStaff = true;
  }
  if (char.id === 'drift' && tier >= 8) {
    evolvedPalette.hidePirateOutfit = true;
  }
  if (char.id === 'current' && tier >= 8) {
    evolvedPalette.sharkReelActive = true;
  }

  return (
    <g>
      {/* Slim gold pedestal bar directly under the trim boots */}
      {px(6, 24, 12, 1, '#A18A2E')}
      {px(7, 24, 10, 0.35, '#FDE047', 0.5)}

      {/* Full-body stocky chibi pixel RPG hero with evolved palette */}
      {drawArchetype(evolvedPalette)}

      {/* Actual armor, outfit, weapon, boot, and eye evolution overlays integrated onto the hero */}
      {renderCharacterDesignEvolution(evolvedPalette, char, tier)}
    </g>
  );
}


