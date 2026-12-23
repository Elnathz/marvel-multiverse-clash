import type { StageDef } from '../types/game';
import { getLoadedImage, getStageAssetUrl } from './assets';

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 720;
export const GROUND_Y = 620;

export interface StageDynamicState {
  time: number;
  arcCore: { active: boolean; x: number; y: number } | null;
  sentinelLaser: {
    phase: 'idle' | 'warning' | 'firing';
    timer: number;
  };
}

export function drawStageBackground(
  ctx: CanvasRenderingContext2D,
  stage: StageDef,
  dyn: StageDynamicState
) {
  const t = dyn.time;

  ctx.save();
  try {
    // 1. HD Realistic Cinematic Stage Artwork
    const stageImg = getLoadedImage(getStageAssetUrl(stage.id));
    if (stageImg) {
      ctx.drawImage(stageImg, 0, 0, ARENA_WIDTH, ARENA_HEIGHT);
      // Slight moody contrast scrim so fighters & energy VFX pop with crystal clarity
      const scrim = ctx.createLinearGradient(0, 0, 0, ARENA_HEIGHT);
      scrim.addColorStop(0, 'rgba(4, 7, 15, 0.34)');
      scrim.addColorStop(0.55, 'rgba(4, 7, 15, 0.14)');
      scrim.addColorStop(0.86, 'rgba(4, 7, 15, 0.45)');
      scrim.addColorStop(1, 'rgba(4, 7, 15, 0.85)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    } else {
      // Smooth gradient fallback while HD image streams in
      const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      sky.addColorStop(0, stage.skyTop);
      sky.addColorStop(0.75, stage.skyBottom);
      sky.addColorStop(1, '#090D16');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    }

    // 2. Subtle floating atmospheric embers / dust particles
    ctx.fillStyle = `${stage.accentColor}66`;
    for (let i = 0; i < 16; i++) {
      const px = (i * 173 + t * 24) % ARENA_WIDTH;
      const py = 140 + ((i * 97 + Math.sin(t * 0.9 + i) * 40) % 440);
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Sleek Translucent Energy / Steel Platforms
    for (const plat of stage.platforms) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(plat.x + 4, plat.y + 6, plat.w, plat.h);

      const pGrad = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + plat.h);
      pGrad.addColorStop(0, 'rgba(30, 41, 59, 0.92)');
      pGrad.addColorStop(1, 'rgba(9, 13, 24, 0.95)');
      ctx.fillStyle = pGrad;
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

      const railColor = plat.bouncy ? '#FACC15' : stage.floorTopColor;
      ctx.fillStyle = railColor;
      ctx.shadowColor = railColor;
      ctx.shadowBlur = 12;
      ctx.fillRect(plat.x, plat.y, plat.w, 4);
      ctx.shadowBlur = 0;

      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);

      if (plat.bouncy) {
        const pulse = 0.55 + Math.sin(t * 7) * 0.35;
        ctx.fillStyle = `rgba(250, 204, 21, ${pulse * 0.45})`;
        ctx.fillRect(plat.x + 14, plat.y + plat.h, plat.w - 28, 10 + Math.sin(t * 14) * 3);
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 2.4;
        const cx = plat.x + plat.w / 2;
        const bob = Math.sin(t * 6) * 4;
        ctx.beginPath();
        ctx.moveTo(cx - 11, plat.y - 8 + bob);
        ctx.lineTo(cx, plat.y - 17 + bob);
        ctx.lineTo(cx + 11, plat.y - 8 + bob);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Clean Ground Combat Deck Trim Line (so fighters feel anchored on HD floor)
    const deckGrad = ctx.createLinearGradient(0, GROUND_Y, 0, ARENA_HEIGHT);
    deckGrad.addColorStop(0, 'rgba(15, 23, 42, 0.72)');
    deckGrad.addColorStop(1, 'rgba(3, 5, 10, 0.96)');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, ARENA_HEIGHT - GROUND_Y);

    ctx.fillStyle = stage.floorTopColor;
    ctx.shadowColor = stage.floorTopColor;
    ctx.shadowBlur = 14;
    ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, 4);
    ctx.shadowBlur = 0;

    // 5. Earth-616 Stark Arc Core Pickup
    if (stage.id === 'earth-616' && dyn.arcCore?.active) {
      const { x, y } = dyn.arcCore;
      const bob = Math.sin(t * 5) * 6;
      ctx.save();
      ctx.translate(x, y + bob);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 42);
      glow.addColorStop(0, 'rgba(56, 189, 248, 0.95)');
      glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.35)');
      glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 42, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#E0F2FE';
      ctx.font = '700 12px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ARC CORE', 0, -26);
      ctx.restore();
    }

    // 6. Earth-10005 Sentinel Laser Sweep Hazard
    if (stage.id === 'earth-10005' && dyn.sentinelLaser.phase !== 'idle') {
      ctx.save();
      if (dyn.sentinelLaser.phase === 'warning') {
        const flash = 0.25 + Math.abs(Math.sin(t * 18)) * 0.4;
        ctx.fillStyle = `rgba(239, 68, 68, ${flash})`;
        ctx.fillRect(0, GROUND_Y - 50, ARENA_WIDTH, 50);
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 3;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.moveTo(0, GROUND_Y - 50);
        ctx.lineTo(ARENA_WIDTH, GROUND_Y - 50);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (dyn.sentinelLaser.phase === 'firing') {
        const beamGrad = ctx.createLinearGradient(0, GROUND_Y - 54, 0, GROUND_Y);
        beamGrad.addColorStop(0, '#EF4444');
        beamGrad.addColorStop(0.5, '#FEF2F2');
        beamGrad.addColorStop(1, '#DC2626');
        ctx.fillStyle = beamGrad;
        ctx.shadowColor = '#EF4444';
        ctx.shadowBlur = 24;
        ctx.fillRect(0, GROUND_Y - 52, ARENA_WIDTH, 52);
      }
      ctx.restore();
    }

    // 7. Cinematic Dark Vignette
    const vig = ctx.createRadialGradient(
      ARENA_WIDTH / 2,
      ARENA_HEIGHT / 2,
      ARENA_WIDTH * 0.36,
      ARENA_WIDTH / 2,
      ARENA_HEIGHT / 2,
      ARENA_WIDTH * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2, 4, 10, 0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  } finally {
    ctx.restore();
  }
}
