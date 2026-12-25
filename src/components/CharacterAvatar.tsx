import React from 'react';
import { getCharacterById } from '../data/characters';
import { EquippedAccessories } from '../types/app';
import {
  px,
  renderChibiSprite,
  renderEvolutionBackdrop,
  renderEvolutionForeground,
  sparkle,
} from './pixelSprites';

interface CharacterAvatarProps {
  characterId: string;
  level?: number;
  equipped?: Partial<EquippedAccessories>;
  size?: number;
  showBackdrop?: boolean;
  className?: string;
}

function renderPixelAura(auraId: string | undefined) {
  if (!auraId) return null;
  switch (auraId) {
    case 'leaf_aura':
      return (
        <g className="animate-aura-pulse" style={{ transformOrigin: '12px 14px' }}>
          {px(3, 5, 18, 17, '#2EE58B', 0.09)}
          {px(5, 3, 14, 21, '#2EE58B', 0.07)}
          {sparkle(2, 6, '#F5A623')}
          {sparkle(21, 8, '#F5A623')}
          {sparkle(3, 19, '#F5A623')}
          {px(19, 15, 2, 1, '#2EE58B')}
          {px(20, 16, 2, 1, '#15804D')}
          {px(21, 14, 1, 1, '#86EFAC')}
          {px(2, 12, 2, 1, '#2EE58B')}
          {px(1, 13, 2, 1, '#15804D')}
        </g>
      );
    case 'xmas_snow_aura':
      return (
        <g>
          {px(3, 4, 18, 19, '#38BDF8', 0.09)}
          <g className="animate-fall-particle">
            {px(2, 4, 1, 1, '#F8FAFC')}
            {px(4, 11, 1, 1, '#BAE6FD')}
            {px(20, 6, 1, 1, '#F8FAFC')}
            {px(21, 16, 1, 1, '#E0F2FE')}
            {px(3, 19, 1, 1, '#F8FAFC')}
            {px(19, 21, 1, 1, '#BAE6FD')}
          </g>
          {sparkle(2, 6, '#E0F2FE')}
          {sparkle(21, 10, '#BAE6FD')}
        </g>
      );
    case 'hal_mist_aura':
      return (
        <g className="animate-aura-pulse" style={{ transformOrigin: '12px 16px' }}>
          {px(2, 19, 20, 5, '#7E22CE', 0.35)}
          {px(4, 17, 16, 3, '#A855F7', 0.24)}
          {px(3, 5, 18, 14, '#6B21A8', 0.12)}
          {px(2, 8, 1, 1, '#F97316')}
          {px(21, 6, 1, 1, '#F97316')}
          {px(21, 16, 1, 1, '#C084FC')}
          {px(1, 13, 1, 1, '#C084FC')}
          {px(1, 4, 1, 1, '#0F0720')}
          {px(3, 4, 1, 1, '#0F0720')}
          {px(2, 5, 1, 1, '#0F0720')}
        </g>
      );
    case 'ny_fireworks_aura':
      return (
        <g className="animate-aura-pulse" style={{ transformOrigin: '12px 13px' }}>
          {px(3, 4, 18, 19, '#FACC15', 0.08)}
          {sparkle(2, 6, '#FACC15')}
          {sparkle(21, 5, '#2EE58B')}
          {sparkle(21, 17, '#FACC15')}
          {sparkle(2, 18, '#2EE58B')}
          {px(12, 1, 1, 1, '#FEF08A')}
          {px(5, 2, 1, 1, '#F5A623')}
          {px(18, 2, 1, 1, '#2EE58B')}
        </g>
      );
    case 'tg_leaves_aura':
      return (
        <g>
          {px(3, 5, 18, 18, '#D97706', 0.09)}
          <g className="animate-fall-particle">
            {px(2, 5, 2, 1, '#EA580C')}
            {px(3, 6, 1, 1, '#F59E0B')}
            {px(20, 7, 2, 1, '#F59E0B')}
            {px(21, 8, 1, 1, '#DC2626')}
            {px(2, 16, 2, 1, '#DC2626')}
            {px(19, 17, 2, 1, '#D97706')}
          </g>
        </g>
      );
    case 'sp_rainbow_aura':
      return (
        <g opacity="0.88">
          {px(2, 7, 1, 15, '#EF4444', 0.55)}
          {px(3, 5, 1, 2, '#EF4444', 0.55)}
          {px(4, 4, 16, 1, '#EF4444', 0.55)}
          {px(20, 5, 1, 2, '#EF4444', 0.55)}
          {px(21, 7, 1, 15, '#EF4444', 0.55)}

          {px(3, 7, 1, 15, '#F59E0B', 0.55)}
          {px(4, 5, 16, 1, '#F59E0B', 0.55)}
          {px(20, 7, 1, 15, '#F59E0B', 0.55)}

          {px(4, 6, 16, 1, '#FACC15', 0.6)}
          {px(4, 7, 1, 15, '#FACC15', 0.5)}
          {px(19, 7, 1, 15, '#FACC15', 0.5)}

          {px(5, 7, 14, 1, '#22C55E', 0.55)}
          {sparkle(2, 12, '#22C55E')}
          {sparkle(21, 11, '#FACC15')}
        </g>
      );
    case 'ea_meadow_aura':
      return (
        <g>
          {px(3, 5, 18, 18, '#F9A8D4', 0.09)}
          <g className="animate-fall-particle">
            {px(2, 6, 1, 1, '#F9A8D4')}
            {px(3, 7, 1, 1, '#FDE047')}
            {px(20, 5, 1, 1, '#C084FC')}
            {px(21, 6, 1, 1, '#A7F3D0')}
            {px(2, 17, 1, 1, '#A7F3D0')}
            {px(20, 16, 1, 1, '#F9A8D4')}
          </g>
          {sparkle(2, 11, '#F9A8D4')}
          {sparkle(21, 12, '#FDE047')}
        </g>
      );
    case 'han_lights_aura':
      return (
        <g className="animate-aura-pulse" style={{ transformOrigin: '12px 13px' }}>
          {px(3, 4, 18, 19, '#38BDF8', 0.1)}
          {sparkle(2, 6, '#38BDF8')}
          {sparkle(21, 6, '#FEF08A')}
          {sparkle(2, 17, '#FEF08A')}
          {sparkle(21, 17, '#38BDF8')}
          {px(6, 2, 1, 1, '#FEF08A')}
          {px(12, 1, 1, 1, '#38BDF8')}
          {px(18, 2, 1, 1, '#FEF08A')}
        </g>
      );
    case 'lny_lantern_aura':
      return (
        <g className="animate-aura-pulse" style={{ transformOrigin: '12px 13px' }}>
          {px(3, 4, 18, 19, '#EF4444', 0.1)}
          {px(1, 7, 2, 2, '#EF4444')}
          {px(1, 7, 2, 1, '#FACC15')}
          {px(21, 9, 2, 2, '#EF4444')}
          {px(21, 9, 2, 1, '#FACC15')}
          {sparkle(3, 17, '#FACC15')}
          {sparkle(20, 18, '#FDE047')}
          {sparkle(12, 1, '#FACC15')}
        </g>
      );
    case 'val_hearts_aura':
      return (
        <g className="animate-aura-pulse" style={{ transformOrigin: '12px 13px' }}>
          {px(3, 4, 18, 19, '#EC4899', 0.09)}
          {px(1, 6, 1, 1, '#F43F5E')}
          {px(3, 6, 1, 1, '#F43F5E')}
          {px(1, 7, 3, 1, '#FB7185')}
          {px(2, 8, 1, 1, '#F43F5E')}
          {px(20, 11, 1, 1, '#EC4899')}
          {px(22, 11, 1, 1, '#EC4899')}
          {px(20, 12, 3, 1, '#F9A8D4')}
          {px(21, 13, 1, 1, '#EC4899')}
          {sparkle(3, 18, '#FDA4AF')}
          {sparkle(21, 5, '#F43F5E')}
        </g>
      );
    case 'ed_bloom_aura':
      return (
        <g>
          {px(3, 4, 18, 19, '#10B981', 0.09)}
          <g className="animate-fall-particle">
            {px(2, 5, 2, 1, '#22C55E')}
            {px(20, 6, 2, 1, '#38BDF8')}
            {px(3, 14, 1, 1, '#A3E635')}
            {px(20, 16, 2, 1, '#10B981')}
            {px(2, 19, 1, 1, '#38BDF8')}
          </g>
          {sparkle(21, 11, '#86EFAC')}
        </g>
      );
    case 'cm_papel_aura':
      return (
        <g className="animate-aura-pulse" style={{ transformOrigin: '12px 12px' }}>
          {px(3, 4, 18, 19, '#14B8A6', 0.08)}
          {px(2, 2, 2, 2, '#EC4899')}
          {px(5, 3, 2, 2, '#FACC15')}
          {px(17, 3, 2, 2, '#14B8A6')}
          {px(20, 2, 2, 2, '#F97316')}
          {sparkle(2, 13, '#FACC15')}
          {sparkle(21, 14, '#EC4899')}
        </g>
      );
    case 'jul_burst_aura':
      return (
        <g className="animate-aura-pulse" style={{ transformOrigin: '12px 13px' }}>
          {px(3, 4, 18, 19, '#3B82F6', 0.09)}
          {sparkle(2, 5, '#EF4444')}
          {sparkle(21, 6, '#3B82F6')}
          {sparkle(2, 17, '#FFFFFF')}
          {sparkle(21, 18, '#EF4444')}
          {px(12, 1, 1, 1, '#FFFFFF')}
          {px(6, 2, 1, 1, '#3B82F6')}
          {px(17, 2, 1, 1, '#EF4444')}
        </g>
      );
    case 'sum_sunbeam_aura':
      return (
        <g className="animate-aura-pulse" style={{ transformOrigin: '12px 12px' }}>
          {px(3, 4, 18, 19, '#FACC15', 0.1)}
          {px(1, 3, 2, 2, '#FDE047')}
          {px(21, 3, 2, 2, '#FDE047')}
          {px(1, 14, 1, 3, '#38BDF8', 0.7)}
          {px(22, 14, 1, 3, '#38BDF8', 0.7)}
          {sparkle(2, 9, '#FACC15')}
          {sparkle(21, 10, '#FDE047')}
        </g>
      );
    case 'diw_rangoli_aura':
      return (
        <g className="animate-aura-pulse" style={{ transformOrigin: '12px 13px' }}>
          {px(3, 4, 18, 19, '#E879F9', 0.1)}
          {sparkle(2, 5, '#FACC15')}
          {sparkle(21, 5, '#E879F9')}
          {sparkle(2, 18, '#E879F9')}
          {sparkle(21, 18, '#FACC15')}
          {px(12, 1, 1, 1, '#FEF08A')}
          {px(4, 2, 1, 1, '#F59E0B')}
          {px(19, 2, 1, 1, '#F59E0B')}
        </g>
      );
    default:
      return null;
  }
}

// Neck/shoulder accessories aligned right under the chibi head (y = 13..16)
function renderPixelNeck(id: string | undefined) {
  if (!id) return null;
  switch (id) {
    case 'emerald_cape':
      return (
        <g>
          {px(6, 13, 12, 2, '#10B981')}
          {px(5, 15, 14, 2, '#065F46')}
          {px(7, 13, 10, 1, '#F5A623')}
          {px(11, 13, 2, 2, '#FACC15')}
        </g>
      );
    case 'xmas_scarf':
      return (
        <g>
          {px(6, 13, 12, 2, '#DC2626')}
          {px(8, 13, 2, 2, '#F8FAFC')}
          {px(12, 13, 2, 2, '#F8FAFC')}
          {px(15, 13, 2, 2, '#F8FAFC')}
          {px(14, 15, 2, 3, '#DC2626')}
          {px(14, 16, 2, 1, '#F8FAFC')}
        </g>
      );
    case 'hal_vampire_cape':
      return (
        <g>
          {px(5, 11, 2, 4, '#18181B')}
          {px(17, 11, 2, 4, '#18181B')}
          {px(6, 13, 12, 3, '#18181B')}
          {px(7, 13, 10, 1, '#DC2626')}
          {px(11, 13, 2, 2, '#DC2626')}
          {px(11, 13, 1, 1, '#FACC15')}
        </g>
      );
    case 'ny_bowtie':
      return (
        <g>
          {px(7, 13, 10, 1, '#D97706')}
          {px(9, 13, 2, 2, '#FACC15')}
          {px(13, 13, 2, 2, '#FACC15')}
          {px(11, 13, 2, 2, '#FEF08A')}
        </g>
      );
    case 'tg_plaid_scarf':
      return (
        <g>
          {px(6, 13, 12, 2, '#B45309')}
          {px(8, 13, 1, 2, '#FDE68A')}
          {px(11, 13, 1, 2, '#FDE68A')}
          {px(14, 13, 1, 2, '#FDE68A')}
          {px(14, 15, 2, 3, '#92400E')}
          {px(14, 16, 2, 1, '#FDE68A')}
        </g>
      );
    case 'sp_shamrock_bow':
      return (
        <g>
          {px(9, 13, 2, 2, '#16A34A')}
          {px(13, 13, 2, 2, '#16A34A')}
          {px(11, 13, 2, 2, '#FACC15')}
        </g>
      );
    case 'ea_pastel_bow':
      return (
        <g>
          {px(9, 13, 2, 2, '#C084FC')}
          {px(13, 13, 2, 2, '#C084FC')}
          {px(11, 13, 2, 2, '#FDE047')}
        </g>
      );
    case 'han_sapphire_scarf':
      return (
        <g>
          {px(7, 13, 10, 2, '#1D4ED8')}
          {px(9, 13, 1, 2, '#F8FAFC')}
          {px(13, 13, 1, 2, '#F8FAFC')}
          {px(14, 15, 2, 3, '#1D4ED8')}
          {px(14, 16, 2, 1, '#E0F2FE')}
        </g>
      );
    case 'lny_silk_collar':
      return (
        <g>
          {px(7, 13, 10, 2, '#B91C1C')}
          {px(7, 14, 10, 1, '#FACC15')}
          {px(11, 13, 2, 2, '#FDE047')}
        </g>
      );
    case 'val_cupid_bow':
      return (
        <g>
          {px(9, 13, 2, 2, '#DB2777')}
          {px(13, 13, 2, 2, '#DB2777')}
          {px(11, 13, 2, 2, '#FACC15')}
        </g>
      );
    case 'ed_moss_cape':
      return (
        <g>
          {px(7, 13, 10, 2, '#16A34A')}
          {px(6, 15, 12, 2, '#15803D')}
          {px(11, 13, 2, 2, '#A3E635')}
        </g>
      );
    case 'cm_serape_scarf':
      return (
        <g>
          {px(7, 13, 10, 2, '#0D9488')}
          {px(8, 13, 2, 2, '#FACC15')}
          {px(12, 13, 2, 2, '#EF4444')}
          {px(14, 15, 2, 3, '#0D9488')}
          {px(14, 16, 2, 1, '#F97316')}
        </g>
      );
    case 'jul_ribbon_tie':
      return (
        <g>
          {px(9, 13, 2, 2, '#DC2626')}
          {px(13, 13, 2, 2, '#2563EB')}
          {px(11, 13, 2, 2, '#FFFFFF')}
        </g>
      );
    case 'sum_flower_lei':
      return (
        <g>
          {px(7, 13, 2, 2, '#FB7185')}
          {px(9, 13, 2, 2, '#FDE047')}
          {px(11, 13, 2, 2, '#FFFFFF')}
          {px(13, 13, 2, 2, '#38BDF8')}
          {px(15, 13, 2, 2, '#FB7185')}
        </g>
      );
    case 'diw_gold_shawl':
      return (
        <g>
          {px(7, 13, 10, 2, '#F59E0B')}
          {px(7, 14, 10, 1, '#A21CAF')}
          {px(14, 15, 2, 3, '#F59E0B')}
          {px(14, 17, 2, 1, '#FEF08A')}
        </g>
      );
    default:
      return null;
  }
}

// Eyewear aligned right across the chibi eyes (x = 8..15, y = 9..12)
function renderPixelFace(id: string | undefined) {
  if (!id) return null;
  switch (id) {
    case 'aviators':
      return (
        <g>
          {px(7, 9, 10, 1, '#F5A623')}
          {px(8, 10, 3, 2, '#0F172A')}
          {px(13, 10, 3, 2, '#0F172A')}
          {px(8, 10, 1, 1, '#FDE68A', 0.7)}
          {px(13, 10, 1, 1, '#FDE68A', 0.7)}
          {px(11, 10, 2, 1, '#F5A623')}
        </g>
      );
    case 'hal_bat_mask':
      return (
        <g>
          {px(6, 9, 12, 3, '#1E1B4B')}
          {px(7, 8, 2, 1, '#A855F7')}
          {px(15, 8, 2, 1, '#A855F7')}
          {px(9, 10, 2, 1, '#FDE047')}
          {px(13, 10, 2, 1, '#FDE047')}
        </g>
      );
    case 'ny_party_shades':
      return (
        <g>
          {px(7, 9, 4, 3, '#FACC15')}
          {px(13, 9, 4, 3, '#FACC15')}
          {px(8, 10, 2, 1, '#18181B')}
          {px(14, 10, 2, 1, '#18181B')}
          {px(11, 10, 2, 1, '#FACC15')}
        </g>
      );
    case 'sp_clover_shades':
      return (
        <g>
          {px(7, 9, 4, 3, '#22C55E')}
          {px(13, 9, 4, 3, '#22C55E')}
          {px(8, 10, 2, 1, '#052E16')}
          {px(14, 10, 2, 1, '#052E16')}
          {px(11, 10, 2, 1, '#FACC15')}
        </g>
      );
    case 'han_star_shades':
      return (
        <g>
          {px(8, 9, 3, 2, '#38BDF8')}
          {px(13, 9, 3, 2, '#38BDF8')}
          {px(9, 10, 1, 1, '#0C4A6E')}
          {px(14, 10, 1, 1, '#0C4A6E')}
          {px(11, 10, 2, 1, '#F8FAFC')}
        </g>
      );
    case 'lny_gold_mask':
      return (
        <g>
          {px(7, 9, 10, 2, '#DC2626')}
          {px(8, 9, 3, 2, '#FACC15')}
          {px(13, 9, 3, 2, '#FACC15')}
          {px(9, 10, 1, 1, '#18181B')}
          {px(14, 10, 1, 1, '#18181B')}
        </g>
      );
    case 'val_heart_shades':
      return (
        <g>
          {px(7, 9, 4, 2, '#F43F5E')}
          {px(8, 11, 2, 1, '#F43F5E')}
          {px(13, 9, 4, 2, '#F43F5E')}
          {px(14, 11, 2, 1, '#F43F5E')}
          {px(11, 10, 2, 1, '#FCE7F3')}
        </g>
      );
    case 'ed_eco_goggles':
      return (
        <g>
          {px(7, 9, 10, 1, '#059669')}
          {px(8, 10, 3, 2, '#38BDF8')}
          {px(13, 10, 3, 2, '#38BDF8')}
          {px(11, 10, 2, 1, '#86EFAC')}
        </g>
      );
    case 'cm_fiesta_shades':
      return (
        <g>
          {px(7, 9, 4, 2, '#14B8A6')}
          {px(13, 9, 4, 2, '#F97316')}
          {px(8, 10, 2, 1, '#0F172A')}
          {px(14, 10, 2, 1, '#0F172A')}
          {px(11, 10, 2, 1, '#FACC15')}
        </g>
      );
    case 'jul_aviator_shades':
      return (
        <g>
          {px(7, 9, 10, 1, '#FFFFFF')}
          {px(8, 10, 3, 2, '#2563EB')}
          {px(13, 10, 3, 2, '#DC2626')}
          {px(11, 10, 2, 1, '#F8FAFC')}
        </g>
      );
    case 'sum_ocean_shades':
      return (
        <g>
          {px(7, 9, 4, 2, '#06B6D4')}
          {px(13, 9, 4, 2, '#06B6D4')}
          {px(8, 10, 2, 1, '#083344')}
          {px(14, 10, 2, 1, '#083344')}
          {px(11, 10, 2, 1, '#F97316')}
        </g>
      );
    case 'diw_kajal_glint':
      return (
        <g>
          {px(11, 8, 2, 1, '#FACC15')}
          {px(11, 9, 2, 1, '#E879F9')}
          {px(8, 9, 3, 1, '#FACC15')}
          {px(13, 9, 3, 1, '#FACC15')}
        </g>
      );
    default:
      return null;
  }
}

// Headgear sitting cleanly on top of the blocky chibi head (y = 0..7)
function renderPixelHead(id: string | undefined) {
  if (!id) return null;
  switch (id) {
    case 'sweatband':
      return (
        <g>
          {px(6, 7, 12, 2, '#2EE58B')}
          {px(6, 8, 12, 1, '#F8FAFC')}
        </g>
      );
    case 'chef_toque':
      return (
        <g>
          {px(7, 1, 10, 4, '#FFFFFF')}
          {px(6, 2, 12, 3, '#F8FAFC')}
          {px(7, 5, 10, 2, '#CBD5E1')}
          {px(8, 5, 8, 1, '#FFFFFF')}
        </g>
      );
    case 'gold_crown':
      return (
        <g>
          {px(7, 3, 1, 3, '#F5A623')}
          {px(11, 1, 2, 5, '#F5A623')}
          {px(16, 3, 1, 3, '#F5A623')}
          {px(7, 4, 10, 3, '#F5A623')}
          {px(7, 6, 10, 1, '#92400E')}
          {px(11, 4, 2, 2, '#2EE58B')}
          {px(8, 5, 1, 1, '#FEF08A')}
          {px(15, 5, 1, 1, '#FEF08A')}
        </g>
      );
    case 'xmas_santa_hat':
      return (
        <g>
          {px(6, 5, 12, 2, '#F8FAFC')}
          {px(7, 3, 10, 2, '#DC2626')}
          {px(9, 1, 8, 2, '#DC2626')}
          {px(16, 2, 2, 3, '#DC2626')}
          {px(17, 4, 2, 2, '#F8FAFC')}
        </g>
      );
    case 'xmas_antlers':
      return (
        <g>
          {px(6, 2, 1, 4, '#92400E')}
          {px(4, 2, 2, 1, '#92400E')}
          {px(5, 1, 1, 1, '#92400E')}
          {px(17, 2, 1, 4, '#92400E')}
          {px(18, 2, 2, 1, '#92400E')}
          {px(18, 1, 1, 1, '#92400E')}
          {px(10, 5, 2, 1, '#16A34A')}
          {px(12, 5, 2, 1, '#16A34A')}
          {px(11, 5, 1, 1, '#EF4444')}
          {px(12, 6, 1, 1, '#EF4444')}
        </g>
      );
    case 'hal_witch_hat':
      return (
        <g>
          {px(4, 6, 16, 1, '#2E1065')}
          {px(7, 4, 10, 2, '#3B0764')}
          {px(7, 5, 10, 1, '#F97316')}
          {px(11, 5, 2, 1, '#FACC15')}
          {px(9, 2, 6, 2, '#3B0764')}
          {px(11, 0, 3, 2, '#2E1065')}
        </g>
      );
    case 'ny_top_hat':
      return (
        <g>
          {px(5, 5, 14, 1, '#09090B')}
          {px(7, 0, 10, 5, '#18181B')}
          {px(7, 4, 10, 1, '#FACC15')}
          {px(9, 1, 1, 2, '#FEF08A')}
          {px(14, 1, 1, 2, '#FEF08A')}
        </g>
      );
    case 'tg_pilgrim_hat':
      return (
        <g>
          {px(5, 5, 14, 1, '#1C1917')}
          {px(7, 1, 10, 4, '#292524')}
          {px(7, 4, 10, 1, '#D97706')}
          {px(11, 3, 2, 2, '#FACC15')}
        </g>
      );
    case 'tg_leaf_crown':
      return (
        <g>
          {px(6, 5, 12, 1, '#92400E')}
          {px(6, 4, 2, 2, '#EA580C')}
          {px(9, 3, 2, 2, '#F59E0B')}
          {px(12, 3, 2, 2, '#DC2626')}
          {px(15, 4, 2, 2, '#F59E0B')}
          {px(17, 5, 1, 1, '#EA580C')}
        </g>
      );
    case 'sp_leprechaun_hat':
      return (
        <g>
          {px(5, 5, 14, 1, '#052E16')}
          {px(7, 0, 10, 5, '#16A34A')}
          {px(7, 4, 10, 1, '#052E16')}
          {px(11, 3, 2, 2, '#FACC15')}
        </g>
      );
    case 'ea_bunny_ears':
      return (
        <g>
          {px(7, 0, 3, 6, '#F8FAFC')}
          {px(8, 1, 1, 4, '#F472B6')}
          {px(14, 0, 3, 6, '#F8FAFC')}
          {px(15, 1, 1, 4, '#F472B6')}
        </g>
      );
    case 'ea_floral_crown':
      return (
        <g>
          {px(6, 5, 12, 1, '#22C55E')}
          {px(7, 4, 2, 2, '#F9A8D4')}
          {px(7, 4, 1, 1, '#FDE047')}
          {px(11, 3, 2, 2, '#FFFFFF')}
          {px(11, 4, 1, 1, '#F472B6')}
          {px(15, 4, 2, 2, '#C084FC')}
          {px(15, 4, 1, 1, '#FDE047')}
        </g>
      );
    case 'han_star_kippah':
      return (
        <g>
          {px(7, 4, 10, 2, '#2563EB')}
          {px(8, 3, 8, 1, '#1D4ED8')}
          {px(11, 4, 2, 2, '#E0F2FE')}
          {px(10, 5, 4, 1, '#E0F2FE')}
        </g>
      );
    case 'lny_dragon_crown':
      return (
        <g>
          {px(6, 5, 12, 2, '#DC2626')}
          {px(7, 3, 10, 2, '#FACC15')}
          {px(6, 2, 2, 2, '#EF4444')}
          {px(16, 2, 2, 2, '#EF4444')}
          {px(11, 2, 2, 2, '#FDE047')}
        </g>
      );
    case 'val_heart_bopper':
      return (
        <g>
          {px(7, 5, 10, 1, '#EC4899')}
          {px(8, 3, 1, 2, '#FBCFE8')}
          {px(15, 3, 1, 2, '#FBCFE8')}
          {px(7, 1, 3, 2, '#F43F5E')}
          {px(14, 1, 3, 2, '#F43F5E')}
        </g>
      );
    case 'ed_sprout_crown':
      return (
        <g>
          {px(7, 4, 10, 2, '#10B981')}
          {px(6, 5, 12, 1, '#047857')}
          {px(11, 2, 2, 2, '#15803D')}
          {px(9, 1, 2, 2, '#86EFAC')}
          {px(13, 1, 2, 2, '#4ADE80')}
        </g>
      );
    case 'cm_sombrero':
      return (
        <g>
          {px(3, 5, 18, 2, '#F59E0B')}
          {px(4, 5, 16, 1, '#EF4444')}
          {px(7, 2, 10, 3, '#FBBF24')}
          {px(7, 4, 10, 1, '#14B8A6')}
          {px(8, 2, 8, 1, '#FEF08A')}
        </g>
      );
    case 'jul_star_hat':
      return (
        <g>
          {px(5, 5, 14, 1, '#1E3A8A')}
          {px(7, 0, 10, 5, '#EF4444')}
          {px(9, 0, 2, 5, '#FFFFFF')}
          {px(13, 0, 2, 5, '#FFFFFF')}
          {px(7, 4, 10, 1, '#1D4ED8')}
          {px(11, 4, 2, 1, '#FEF08A')}
        </g>
      );
    case 'sum_sun_hat':
      return (
        <g>
          {px(3, 5, 18, 1, '#EAB308')}
          {px(6, 3, 12, 2, '#FDE047')}
          {px(6, 4, 12, 1, '#06B6D4')}
          {px(8, 2, 8, 1, '#FEF9C3')}
        </g>
      );
    case 'diw_royal_turban':
      return (
        <g>
          {px(6, 4, 12, 3, '#C026D3')}
          {px(7, 2, 10, 2, '#A21CAF')}
          {px(6, 5, 12, 1, '#FACC15')}
          {px(11, 2, 2, 2, '#FEF08A')}
          {px(11, 3, 2, 1, '#E879F9')}
        </g>
      );
    default:
      return null;
  }
}

// Hand props positioned right next to the hero's right hand (x = 18..23, y = 11..21)
function renderPixelProp(id: string | undefined) {
  if (!id) return null;
  switch (id) {
    case 'dumbbell_prop':
      return (
        <g>
          {px(18, 15, 2, 4, '#1E293B')}
          {px(20, 16, 2, 2, '#94A3B8')}
          {px(22, 15, 2, 4, '#1E293B')}
        </g>
      );
    case 'shaker_prop':
      return (
        <g>
          {px(19, 14, 3, 1, '#E2E8F0')}
          {px(19, 15, 3, 5, '#2EE58B')}
          {px(20, 16, 1, 3, '#064E3B')}
        </g>
      );
    case 'xmas_candy_cane':
      return (
        <g>
          {px(19, 12, 3, 1, '#F8FAFC')}
          {px(21, 13, 1, 7, '#F8FAFC')}
          {px(19, 13, 1, 2, '#DC2626')}
          {px(21, 14, 1, 1, '#DC2626')}
          {px(21, 16, 1, 1, '#DC2626')}
          {px(21, 18, 1, 1, '#DC2626')}
        </g>
      );
    case 'hal_pumpkin_pail':
      return (
        <g>
          {px(19, 15, 3, 1, '#1C1917')}
          {px(18, 16, 5, 4, '#F97316')}
          {px(19, 17, 1, 1, '#FEF08A')}
          {px(21, 17, 1, 1, '#FEF08A')}
          {px(19, 19, 3, 1, '#FEF08A')}
        </g>
      );
    case 'ny_sparkler':
      return (
        <g>
          {px(20, 13, 1, 7, '#94A3B8')}
          {sparkle(20, 11, '#FACC15')}
          {px(20, 11, 1, 1, '#FFFFFF')}
        </g>
      );
    case 'tg_cornucopia':
      return (
        <g>
          {px(18, 18, 5, 2, '#92400E')}
          {px(19, 17, 2, 1, '#F59E0B')}
          {px(21, 17, 1, 1, '#DC2626')}
          {px(20, 16, 1, 1, '#22C55E')}
        </g>
      );
    case 'sp_gold_pot':
      return (
        <g>
          {px(19, 15, 4, 2, '#FACC15')}
          {px(20, 15, 1, 1, '#FEF08A')}
          {px(18, 17, 6, 4, '#1F2937')}
          {px(19, 21, 4, 1, '#09090B')}
        </g>
      );
    case 'ea_egg_basket':
      return (
        <g>
          {px(19, 14, 4, 1, '#B45309')}
          {px(19, 15, 1, 2, '#F472B6')}
          {px(20, 15, 2, 2, '#38BDF8')}
          {px(22, 15, 1, 2, '#FDE047')}
          {px(18, 17, 6, 3, '#D97706')}
        </g>
      );
    case 'han_menorah_prop':
      return (
        <g>
          {px(18, 18, 5, 1, '#FACC15')}
          {px(20, 15, 1, 5, '#FACC15')}
          {px(18, 16, 1, 2, '#FACC15')}
          {px(22, 16, 1, 2, '#FACC15')}
          {px(18, 15, 1, 1, '#38BDF8')}
          {px(20, 14, 1, 1, '#FEF08A')}
          {px(22, 15, 1, 1, '#38BDF8')}
          {px(19, 20, 3, 1, '#B45309')}
        </g>
      );
    case 'lny_paper_lantern':
      return (
        <g>
          {px(20, 13, 1, 2, '#FACC15')}
          {px(18, 15, 5, 4, '#EF4444')}
          {px(19, 15, 3, 4, '#DC2626')}
          {px(19, 14, 3, 1, '#FACC15')}
          {px(19, 19, 3, 1, '#FACC15')}
          {px(20, 20, 1, 1, '#FDE047')}
        </g>
      );
    case 'val_bouquet':
      return (
        <g>
          {px(19, 14, 2, 2, '#E11D48')}
          {px(21, 15, 2, 2, '#FB7185')}
          {px(18, 16, 2, 2, '#BE123C')}
          {px(19, 17, 3, 3, '#22C55E')}
          {px(20, 18, 1, 2, '#FBCFE8')}
        </g>
      );
    case 'ed_sapling':
      return (
        <g>
          {px(19, 17, 4, 3, '#B45309')}
          {px(18, 17, 6, 1, '#D97706')}
          {px(20, 14, 2, 3, '#15803D')}
          {px(19, 13, 4, 2, '#22C55E')}
          {px(20, 12, 2, 1, '#86EFAC')}
        </g>
      );
    case 'cm_maraca':
      return (
        <g>
          {px(20, 17, 1, 4, '#92400E')}
          {px(19, 13, 3, 4, '#F97316')}
          {px(19, 14, 3, 1, '#FACC15')}
          {px(19, 15, 3, 1, '#2EE58B')}
        </g>
      );
    case 'jul_rocket_pop':
      return (
        <g>
          {px(20, 18, 1, 3, '#FDE68A')}
          {px(19, 16, 3, 2, '#2563EB')}
          {px(19, 14, 3, 2, '#FFFFFF')}
          {px(19, 12, 3, 2, '#EF4444')}
          {px(20, 11, 1, 1, '#EF4444')}
        </g>
      );
    case 'sum_surfboard':
      return (
        <g>
          {px(19, 10, 3, 11, '#0EA5E9')}
          {px(20, 9, 1, 1, '#0EA5E9')}
          {px(20, 10, 1, 11, '#FDE047')}
          {px(19, 20, 3, 1, '#0369A1')}
        </g>
      );
    case 'diw_diya_lamp':
      return (
        <g>
          {px(18, 17, 5, 2, '#B45309')}
          {px(19, 19, 3, 1, '#78350F')}
          {px(20, 14, 1, 3, '#F59E0B')}
          {px(20, 15, 1, 2, '#FEF08A')}
          {px(19, 16, 3, 1, '#FACC15')}
        </g>
      );
    default:
      return null;
  }
}

export const CharacterAvatar: React.FC<CharacterAvatarProps> = ({
  characterId,
  level = 1,
  equipped = {},
  size = 180,
  showBackdrop = false,
  className = '',
}) => {
  const char = getCharacterById(characterId);

  return (
    <div
      className={`relative flex items-center justify-center select-none ${
        showBackdrop
          ? 'rounded-2xl bg-[#0B1119] border border-sky-200/[0.1]'
          : ''
      } ${className}`}
      style={{
        width: size,
        height: size,
        ...(showBackdrop
          ? {
              borderColor: `${char.primaryColor}35`,
              boxShadow: `inset 0 0 28px ${char.primaryColor}14, 0 8px 24px rgba(0,0,0,0.35)`,
            }
          : {}),
      }}
    >
      {showBackdrop && (
        <div
          className="pointer-events-none absolute inset-0 rounded-2xl"
          style={{
            background: `radial-gradient(circle at 50% 48%, ${char.accentColor}20 0%, ${char.primaryColor}16 38%, rgba(56, 139, 253, 0.08) 65%, transparent 80%)`,
          }}
        />
      )}
      <svg
        viewBox="-0.5 -1 25 26.5"
        shapeRendering="crispEdges"
        className="h-full w-full p-1 animate-float-slow overflow-visible"
        style={{
          imageRendering: 'pixelated',
          filter: `drop-shadow(0 5px 10px rgba(0, 0, 0, 0.5)) drop-shadow(0 0 8px ${char.primaryColor}2E)`,
        }}
        role="img"
        aria-label={`${char.name} avatar`}
      >
        {renderPixelAura(equipped.aura)}
        {renderEvolutionBackdrop(char, level)}
        {renderChibiSprite(char, level)}
        {renderEvolutionForeground(char, level)}
        {renderPixelNeck(equipped.neck)}
        {renderPixelFace(equipped.face)}
        {renderPixelHead(equipped.head)}
        {renderPixelProp(equipped.prop)}
      </svg>
    </div>
  );
};

interface AccessoryIconProps {
  accessoryId: string;
  slot: 'head' | 'face' | 'neck' | 'prop' | 'aura';
  size?: number;
  className?: string;
}

export const AccessoryIcon: React.FC<AccessoryIconProps> = ({
  accessoryId,
  slot,
  size = 44,
  className = '',
}) => {
  const viewBox =
    slot === 'head'
      ? '3 -1 18 10'
      : slot === 'face'
      ? '5 7 14 7'
      : slot === 'neck'
      ? '4 10 16 9'
      : slot === 'prop'
      ? '16 10 9 13'
      : '0 2 24 22';

  return (
    <svg
      viewBox={viewBox}
      shapeRendering="crispEdges"
      width={size}
      height={size}
      className={`overflow-visible ${className}`}
      style={{ imageRendering: 'pixelated' }}
      aria-hidden="true"
    >
      {slot === 'aura' && renderPixelAura(accessoryId)}
      {slot === 'head' && renderPixelHead(accessoryId)}
      {slot === 'face' && renderPixelFace(accessoryId)}
      {slot === 'neck' && renderPixelNeck(accessoryId)}
      {slot === 'prop' && renderPixelProp(accessoryId)}
    </svg>
  );
};
