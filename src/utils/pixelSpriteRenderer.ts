import { RIDER_SPRITE_HEIGHT, RIDER_SPRITE_WIDTH, RIDER_SPRITES } from '../data/riderSprites';
import { AnimState, CharacterDefinition, EnemyDefinition, SpriteMode } from '../types/game';

/**
 * Renders the user's exact 19x32 Pixel Rider models onto an HTML5 Canvas
 * with crisp nearest-neighbor scaling and energetic 5-state animations:
 *   IDLE, ATTACK, SKILL, DAMAGE, VICTORY
 */
export function drawCharacterPixelFrame(
  ctx: CanvasRenderingContext2D,
  char: CharacterDefinition,
  mode: SpriteMode,
  anim: AnimState,
  frame: number,
  width: number,
  height: number
) {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);

  const matrix = RIDER_SPRITES[char.id];
  const gridW = mode === 'FULL_BODY' ? 25 : 34;
  const gridH = 38;
  const px = Math.max(1, Math.floor(Math.min(width / gridW, height / gridH)));
  const offsetX = Math.floor((width - gridW * px) / 2);
  const offsetY = Math.floor((height - gridH * px) / 2);

  const f = frame % 4;
  let bobUpperY = 0;
  let leanX = 0;
  let jumpY = 0;
  let isDamageFlash = false;

  if (mode === 'BATTLE') {
    if (anim === 'IDLE') {
      bobUpperY = f === 1 || f === 2 ? -1 : 0;
    } else if (anim === 'ATTACK') {
      leanX = f === 0 ? -1 : f === 1 ? 5 : f === 2 ? 7 : 3;
      bobUpperY = f === 1 || f === 2 ? -1 : 0;
    } else if (anim === 'SKILL') {
      jumpY = f === 1 || f === 2 ? -3 : -1;
      bobUpperY = -1;
    } else if (anim === 'DAMAGE') {
      leanX = f % 2 === 0 ? -4 : -1;
      isDamageFlash = f === 0 || f === 2;
    } else if (anim === 'VICTORY') {
      jumpY = f % 2 === 0 ? -3 : 0;
      bobUpperY = -1;
    }
  } else {
    bobUpperY = f === 1 || f === 2 ? -1 : 0;
  }

  const baseX = Math.floor((gridW - RIDER_SPRITE_WIDTH) / 2) + leanX - (mode === 'BATTLE' ? 2 : 0);
  const baseY = 3 + jumpY;

  const dot = (x: number, y: number, color: string, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(offsetX + Math.round(x) * px, offsetY + Math.round(y) * px, w * px, h * px);
  };

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(offsetX + (baseX + 3) * px, offsetY + 35 * px, 13 * px, 2 * px);

  const p = char.palette;

  // Back aura flames / energy for SKILL or PR-001
  if (mode === 'BATTLE' && (anim === 'SKILL' || anim === 'VICTORY')) {
    const shift = f % 2;
    dot(baseX - 3, baseY + 8 - shift * 3, p.aura, 2, 10);
    dot(baseX - 1, baseY + 4 - shift * 2, p.trim, 2, 8);
    dot(baseX + RIDER_SPRITE_WIDTH + 1, baseY + 6 + shift * 2, p.aura, 2, 10);
    dot(baseX + RIDER_SPRITE_WIDTH - 1, baseY + 3 - shift * 2, p.trim, 2, 7);
    dot(baseX + 3, baseY - 3 - shift, p.trim, 2, 3);
    dot(baseX + 13, baseY - 3 + shift, p.aura, 2, 3);
  } else if (char.id === 'PR-001') {
    const shift = f % 2;
    dot(baseX - 1, baseY + 13 - shift * 2, '#F59E0B', 1, 3);
    dot(baseX + RIDER_SPRITE_WIDTH, baseY + 11 + shift * 2, '#FDE047', 1, 3);
  }

  if (matrix) {
    for (let r = 0; r < RIDER_SPRITE_HEIGHT; r++) {
      const rowOffsetY = r <= 22 ? bobUpperY : 0;
      const rowOffsetX = r <= 12 && anim === 'ATTACK' && (f === 1 || f === 2) ? 1 : 0;
      const legStrideX = r >= 24 && anim === 'ATTACK' && (f === 1 || f === 2) ? (r % 2 === 0 ? 1 : 0) : 0;

      for (let c = 0; c < RIDER_SPRITE_WIDTH; c++) {
        const hex = matrix[r][c];
        if (!hex) continue;

        let drawColor = hex;
        if (isDamageFlash) {
          drawColor = hex === '#0B0C10' ? '#EF4444' : '#FFFFFF';
        }

        // Raise front arm during ATTACK / SKILL / VICTORY
        let armLiftY = 0;
        let armThrustX = 0;
        if (mode === 'BATTLE' && c >= 14 && r >= 14 && r <= 22) {
          if (anim === 'SKILL' || anim === 'VICTORY') {
            armLiftY = -4;
          } else if (anim === 'ATTACK' && (f === 1 || f === 2)) {
            armLiftY = -2;
            armThrustX = 2;
          }
        }

        dot(baseX + c + rowOffsetX + legStrideX + armThrustX, baseY + r + rowOffsetY + armLiftY, drawColor, 1, 1);
      }
    }
  }

  // Prominent Blade & Wide Slash Wave during ATTACK
  if (mode === 'BATTLE' && anim === 'ATTACK' && (f === 1 || f === 2)) {
    const sx = baseX + RIDER_SPRITE_WIDTH + 1;
    const sy = baseY + 10;
    // Weapon blade thrust
    dot(sx - 2, sy + 5, p.armorSecondary, 6, 2);
    dot(sx + 3, sy + 4, '#FFFFFF', 5, 2);
    // Wide pixel slash crescent
    dot(sx + 6, sy - 4, p.aura, 2, 5);
    dot(sx + 8, sy, '#FFFFFF', 2, 9);
    dot(sx + 6, sy + 9, p.aura, 2, 5);
    dot(sx + 10, sy + 2, p.trim, 2, 5);
  }

  // Impact sparks on DAMAGE
  if (mode === 'BATTLE' && anim === 'DAMAGE') {
    dot(baseX + 1, baseY + 7, '#EF4444', 3, 2);
    dot(baseX + 14, baseY + 13, '#FFFFFF', 3, 2);
    dot(baseX + 6, baseY + 19, '#FDE047', 2, 2);
  }

  // Victory golden stars
  if (mode === 'BATTLE' && anim === 'VICTORY') {
    const sp = f % 2 === 0 ? 0 : -2;
    dot(baseX, baseY + 1 + sp, '#FDE047', 2, 2);
    dot(baseX + 17, baseY - 1 - sp, '#F59E0B', 2, 2);
  }
}

export function drawEnemyPixelFrame(
  ctx: CanvasRenderingContext2D,
  enemy: EnemyDefinition,
  anim: AnimState,
  frame: number,
  width: number,
  height: number
) {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);

  const gridW = 36;
  const gridH = 36;
  const px = Math.floor(Math.min(width / gridW, height / gridH));
  const offsetX = Math.floor((width - gridW * px) / 2);
  const offsetY = Math.floor((height - gridH * px) / 2);

  const f = frame % 4;
  const bobY = anim === 'IDLE' ? (f === 1 || f === 2 ? -1 : 0) : 0;
  let lungeX = anim === 'ATTACK' || anim === 'SKILL' ? (f === 1 || f === 2 ? -5 : 0) : 0;
  const hitFlash = anim === 'DAMAGE' && (f === 0 || f === 2);
  if (anim === 'DAMAGE') {
    lungeX = f % 2 === 0 ? 4 : 1;
  }

  const p = enemy.palette;
  const body = hitFlash ? '#FFFFFF' : p.body;
  const dark = hitFlash ? '#EF4444' : p.dark;
  const accent = hitFlash ? '#FFFFFF' : p.accent;
  const eye = hitFlash ? '#FFFFFF' : p.eye;

  const dot = (x: number, y: number, color: string, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(offsetX + Math.round(x) * px, offsetY + Math.round(y) * px, w * px, h * px);
  };

  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.fillRect(offsetX + (9 + lungeX) * px, offsetY + 32 * px, 18 * px, 2 * px);

  const bx = 10 + lungeX;
  const by = (enemy.isBoss ? 4 : 8) + bobY;

  if (enemy.isBoss) {
    dot(bx + 1, by, accent, 3, 5);
    dot(bx, by - 2, '#FDE047', 2, 3);
    dot(bx + 13, by, accent, 3, 5);
    dot(bx + 15, by - 2, '#FDE047', 2, 3);

    dot(bx - 3, by + 8, dark, 23, 14);
    dot(bx + 2, by + 4, body, 13, 16);
    dot(bx + 6, by + 11, accent, 5, 4);
    dot(bx + 7, by + 12, eye, 3, 2);
    dot(bx + 4, by + 3, dark, 9, 6);
    dot(bx + 5, by + 5, eye, 2, 2);
    dot(bx + 10, by + 5, eye, 2, 2);
    dot(bx + 3, by + 20, dark, 4, 7);
    dot(bx + 10, by + 20, dark, 4, 7);
    dot(bx - 5, by + 6, accent, 3, 16);
    dot(bx - 4, by + 4, '#FFFFFF', 1, 14);
  } else if (enemy.name.includes('Slime')) {
    dot(bx + 3, by + 10, dark, 10, 12);
    dot(bx + 4, by + 11, body, 8, 10);
    dot(bx + 5, by + 12, accent, 3, 2);
    dot(bx + 5, by + 15, eye, 2, 2);
    dot(bx + 9, by + 15, eye, 2, 2);
  } else {
    dot(bx + 4, by + 2, dark, 8, 7);
    dot(bx + 5, by + 3, body, 6, 5);
    dot(bx + 5, by + 5, eye, 2, 1);
    dot(bx + 8, by + 5, eye, 2, 1);
    dot(bx + 3, by + 9, body, 10, 9);
    dot(bx + 5, by + 10, accent, 6, 2);
    dot(bx + 3, by + 18, dark, 3, 6);
    dot(bx + 9, by + 18, dark, 3, 6);
    dot(bx - 1, by + 7, accent, 2, 11);
  }

  // Enemy attack claw flash
  if ((anim === 'ATTACK' || anim === 'SKILL') && (f === 1 || f === 2)) {
    dot(bx - 6, by + 9, accent, 2, 8);
    dot(bx - 8, by + 11, '#FFFFFF', 2, 5);
  }
}

export function generateSpriteSheetPreview(char: CharacterDefinition): string {
  if (typeof document === 'undefined') return '';
  const cellSize = 72;
  const anims: AnimState[] = ['IDLE', 'ATTACK', 'SKILL', 'DAMAGE', 'VICTORY'];
  const frames = 4;
  const canvas = document.createElement('canvas');
  canvas.width = cellSize * frames;
  canvas.height = cellSize * anims.length;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const cellCanvas = document.createElement('canvas');
  cellCanvas.width = cellSize;
  cellCanvas.height = cellSize;
  const cellCtx = cellCanvas.getContext('2d');
  if (!cellCtx) return '';

  ctx.fillStyle = '#0D0F16';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  anims.forEach((anim, row) => {
    for (let col = 0; col < frames; col++) {
      drawCharacterPixelFrame(cellCtx, char, 'BATTLE', anim, col, cellSize, cellSize);
      ctx.drawImage(cellCanvas, col * cellSize, row * cellSize);
      ctx.strokeStyle = '#252936';
      ctx.strokeRect(col * cellSize + 0.5, row * cellSize + 0.5, cellSize - 1, cellSize - 1);
    }
  });

  return canvas.toDataURL('image/png');
}
