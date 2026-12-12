import React, { useEffect, useRef } from 'react';
import { AnimState, CharacterDefinition, EnemyDefinition, SpriteMode } from '../types/game';
import { drawCharacterPixelFrame, drawEnemyPixelFrame } from '../utils/pixelSpriteRenderer';

interface PixelSpriteProps {
  character?: CharacterDefinition;
  enemy?: EnemyDefinition;
  mode?: SpriteMode;
  anim?: AnimState;
  size?: number;
  customImageUrl?: string;
  fps?: number;
  className?: string;
  flipX?: boolean;
}

export const PixelSprite: React.FC<PixelSpriteProps> = ({
  character,
  enemy,
  mode = 'BATTLE',
  anim = 'IDLE',
  size = 112,
  customImageUrl,
  fps,
  className = '',
  flipX = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const effectiveFps = fps ?? (anim === 'IDLE' ? 6 : 11);

  useEffect(() => {
    if (customImageUrl) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frame = 0;
    const render = () => {
      if (character) {
        drawCharacterPixelFrame(ctx, character, mode, anim, frame, size, size);
      } else if (enemy) {
        drawEnemyPixelFrame(ctx, enemy, anim, frame, size, size);
      }
    };

    render();
    const interval = window.setInterval(() => {
      frame = (frame + 1) % 4;
      render();
    }, Math.max(70, Math.round(1000 / effectiveFps)));

    return () => window.clearInterval(interval);
  }, [character, enemy, mode, anim, size, effectiveFps, customImageUrl]);

  if (customImageUrl) {
    return (
      <img
        src={customImageUrl}
        alt={character?.name || enemy?.name || 'Sprite'}
        referrerPolicy="no-referrer"
        style={{ width: size, height: size }}
        className={`pixelated object-contain select-none ${flipX ? '-scale-x-100' : ''} ${className}`}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`pixelated select-none ${flipX ? '-scale-x-100' : ''} ${className}`}
    />
  );
};

interface PixelImpactVfxProps {
  kind: 'SLASH' | 'FLAME' | 'VOID' | 'SHIELD';
}

export const PixelImpactVfx: React.FC<PixelImpactVfxProps> = ({ kind }) => {
  if (kind === 'FLAME') {
    return (
      <svg viewBox="0 0 32 32" className="w-24 h-24 pixelated animate-vfx-impact pointer-events-none">
        <rect x="13" y="3" width="6" height="24" fill="#F97316" />
        <rect x="7" y="9" width="18" height="14" fill="#F59E0B" />
        <rect x="12" y="8" width="8" height="16" fill="#FDE047" />
        <rect x="14" y="11" width="4" height="10" fill="#FFFFFF" />
        <rect x="5" y="6" width="3" height="3" fill="#FDE047" />
        <rect x="24" y="5" width="3" height="3" fill="#F97316" />
      </svg>
    );
  }
  if (kind === 'VOID') {
    return (
      <svg viewBox="0 0 32 32" className="w-24 h-24 pixelated animate-vfx-impact pointer-events-none">
        <rect x="6" y="6" width="20" height="20" fill="#4C1D95" />
        <rect x="10" y="10" width="12" height="12" fill="#A855F7" />
        <rect x="13" y="13" width="6" height="6" fill="#FFFFFF" />
        <rect x="4" y="14" width="24" height="4" fill="#E879F9" />
      </svg>
    );
  }
  if (kind === 'SHIELD') {
    return (
      <svg viewBox="0 0 32 32" className="w-24 h-24 pixelated animate-vfx-impact pointer-events-none">
        <rect x="8" y="6" width="16" height="20" fill="#10B981" fillOpacity="0.45" />
        <rect x="8" y="6" width="16" height="2" fill="#86EFAC" />
        <rect x="8" y="24" width="16" height="2" fill="#86EFAC" />
        <rect x="8" y="6" width="2" height="20" fill="#86EFAC" />
        <rect x="22" y="6" width="2" height="20" fill="#86EFAC" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 32" className="w-24 h-24 pixelated animate-vfx-impact pointer-events-none">
      <rect x="6" y="22" width="4" height="4" fill="#FDE047" />
      <rect x="10" y="18" width="4" height="4" fill="#FFFFFF" />
      <rect x="14" y="14" width="4" height="4" fill="#FFFFFF" />
      <rect x="18" y="10" width="4" height="4" fill="#FFFFFF" />
      <rect x="22" y="6" width="4" height="4" fill="#F59E0B" />
      <rect x="8" y="8" width="4" height="4" fill="#F59E0B" />
      <rect x="20" y="20" width="4" height="4" fill="#FDE047" />
    </svg>
  );
};
