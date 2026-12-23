import type { StageDef } from '../types/game';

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

  // 1. Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, stage.skyTop);
  sky.addColorStop(1, stage.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  // Subtle comic halftone dots in upper sky
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let gx = 20; gx < ARENA_WIDTH; gx += 36) {
    for (let gy = 20; gy < 280; gy += 36) {
      ctx.beginPath();
      ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 2. Universe-specific scenery
  switch (stage.id) {
    case 'earth-616':
      drawEarth616(ctx, t);
      break;
    case 'earth-828':
      drawEarth828(ctx, t);
      break;
    case 'earth-10005':
      drawEarth10005(ctx, t, dyn.sentinelLaser);
      break;
    case 'earth-96283':
      drawEarth96283(ctx, t);
      break;
  }

  // 3. Platforms
  for (const plat of stage.platforms) {
    ctx.save();
    // Platform shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(plat.x + 4, plat.y + 6, plat.w, plat.h);

    // Body
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

    // Top trim
    ctx.fillStyle = plat.bouncy ? '#FACC15' : stage.floorTopColor;
    ctx.fillRect(plat.x, plat.y, plat.w, 5);

    // Border ink
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);

    // Bouncy visual cues (Earth-828 thrusters / Earth-96283 spring cables)
    if (plat.bouncy) {
      const pulse = 0.55 + Math.sin(t * 7) * 0.35;
      ctx.fillStyle = `rgba(250, 204, 21, ${pulse * 0.45})`;
      ctx.fillRect(plat.x + 12, plat.y + plat.h, plat.w - 24, 10 + Math.sin(t * 14) * 4);
      // Upward chevron indicators
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2;
      const cx = plat.x + plat.w / 2;
      const bob = Math.sin(t * 6) * 4;
      ctx.beginPath();
      ctx.moveTo(cx - 12, plat.y - 8 + bob);
      ctx.lineTo(cx, plat.y - 18 + bob);
      ctx.lineTo(cx + 12, plat.y - 8 + bob);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Main Ground Floor
  ctx.save();
  ctx.fillStyle = stage.floorColor;
  ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, ARENA_HEIGHT - GROUND_Y);

  // Perspective floor lines
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  for (let i = -4; i <= 14; i++) {
    const topX = i * 110;
    const botX = ARENA_WIDTH / 2 + (topX - ARENA_WIDTH / 2) * 1.45;
    ctx.beginPath();
    ctx.moveTo(topX, GROUND_Y);
    ctx.lineTo(botX, ARENA_HEIGHT);
    ctx.stroke();
  }

  // Floor neon/comic top strip
  ctx.fillStyle = stage.floorTopColor;
  ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, 6);
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, GROUND_Y + 6, ARENA_WIDTH, 3);
  ctx.restore();

  // 5. Earth-616 Arc Core pickup
  if (stage.id === 'earth-616' && dyn.arcCore?.active) {
    const { x, y } = dyn.arcCore;
    const bob = Math.sin(t * 5) * 6;
    ctx.save();
    ctx.translate(x, y + bob);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.95)');
    glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.35)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#E0F2FE';
    ctx.font = 'bold 11px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ARC CORE', 0, -24);
    ctx.restore();
  }

  // 6. Earth-10005 Sentinel Laser Sweep overlay
  if (stage.id === 'earth-10005' && dyn.sentinelLaser.phase !== 'idle') {
    ctx.save();
    if (dyn.sentinelLaser.phase === 'warning') {
      const flash = 0.25 + Math.abs(Math.sin(t * 18)) * 0.4;
      ctx.fillStyle = `rgba(239, 68, 68, ${flash})`;
      ctx.fillRect(0, GROUND_Y - 46, ARENA_WIDTH, 46);
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y - 46);
      ctx.lineTo(ARENA_WIDTH, GROUND_Y - 46);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (dyn.sentinelLaser.phase === 'firing') {
      const beamGrad = ctx.createLinearGradient(0, GROUND_Y - 52, 0, GROUND_Y);
      beamGrad.addColorStop(0, '#EF4444');
      beamGrad.addColorStop(0.5, '#FEF2F2');
      beamGrad.addColorStop(1, '#DC2626');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, GROUND_Y - 50, ARENA_WIDTH, 50);
    }
    ctx.restore();
  }
}

function drawEarth616(ctx: CanvasRenderingContext2D, t: number) {
  // Stars
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  for (let i = 0; i < 38; i++) {
    const sx = (i * 197 + 41) % ARENA_WIDTH;
    const sy = (i * 89 + 25) % 240;
    const r = (i % 3 === 0 ? 1.8 : 1.1) + Math.sin(t * 2 + i) * 0.4;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(0.5, r), 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant Helicarrier silhouette
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.beginPath();
  ctx.moveTo(150, 175);
  ctx.lineTo(390, 165);
  ctx.lineTo(420, 185);
  ctx.lineTo(135, 192);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.fillRect(175, 188, 36, 4);
  ctx.fillRect(340, 182, 36, 4);
  ctx.restore();

  // Manhattan skyline silhouettes
  const buildings = [
    [0, 370, 95, 250],
    [85, 310, 80, 310],
    [160, 410, 70, 210],
    [225, 290, 90, 330],
    [320, 380, 85, 240],
    [880, 350, 95, 270],
    [970, 290, 85, 330],
    [1055, 390, 90, 230],
    [1140, 320, 140, 300],
  ];
  ctx.fillStyle = '#0B172A';
  for (const [bx, by, bw, bh] of buildings) {
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
    for (let wx = bx + 10; wx < bx + bw - 12; wx += 18) {
      for (let wy = by + 16; wy < GROUND_Y - 25; wy += 24) {
        if ((wx + wy) % 3 !== 0) {
          ctx.fillRect(wx, wy, 7, 10);
        }
      }
    }
    ctx.fillStyle = '#0B172A';
  }

  // Iconic Avengers Tower centerpiece
  ctx.save();
  ctx.fillStyle = '#112240';
  ctx.beginPath();
  ctx.moveTo(575, GROUND_Y);
  ctx.lineTo(595, 130);
  ctx.lineTo(665, 95);
  ctx.lineTo(710, 180);
  ctx.lineTo(725, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Glowing A emblem on tower
  ctx.fillStyle = '#38BDF8';
  ctx.shadowColor = '#38BDF8';
  ctx.shadowBlur = 18;
  ctx.font = 'bold 58px "Anton", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('A', 650, 235);
  ctx.restore();

  // Flying Quinjet across the sky
  const qx = ((t * 58) % (ARENA_WIDTH + 260)) - 130;
  const qy = 128 + Math.sin(t * 2) * 8;
  ctx.save();
  ctx.translate(qx, qy);
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.moveTo(35, 0);
  ctx.lineTo(-22, -10);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-26, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(-26, -2, 10, 4);
  ctx.restore();
}

function drawEarth828(ctx: CanvasRenderingContext2D, t: number) {
  // Retro-futuristic twin sun glow
  const sun = ctx.createRadialGradient(640, 250, 12, 640, 250, 220);
  sun.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
  sun.addColorStop(0.4, 'rgba(251, 146, 60, 0.4)');
  sun.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(640, 250, 220, 0, Math.PI * 2);
  ctx.fill();

  // Retro 1960s curved chrome skyscrapers
  ctx.fillStyle = '#164E63';
  const towers = [
    [60, 280, 90],
    [180, 340, 75],
    [290, 240, 85],
    [910, 250, 85],
    [1020, 330, 80],
    [1130, 270, 95],
  ];
  for (const [tx, ty, tw] of towers) {
    ctx.beginPath();
    ctx.roundRect(tx, ty, tw, GROUND_Y - ty, [40, 40, 0, 0]);
    ctx.fill();
    ctx.fillStyle = 'rgba(224, 242, 254, 0.25)';
    ctx.fillRect(tx + 16, ty + 35, 10, GROUND_Y - ty - 50);
    ctx.fillStyle = '#164E63';
  }

  // Baxter Building centerpiece with iconic "4"
  ctx.save();
  ctx.fillStyle = '#0F2942';
  ctx.fillRect(545, 145, 190, GROUND_Y - 145);
  ctx.strokeStyle = '#E0F2FE';
  ctx.lineWidth = 3;
  ctx.strokeRect(545, 145, 190, GROUND_Y - 145);

  // Retro antenna spire
  ctx.beginPath();
  ctx.moveTo(640, 145);
  ctx.lineTo(640, 75);
  ctx.stroke();
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(640, 72, 7, 0, Math.PI * 2);
  ctx.fill();

  // Giant Fantastic "4" badge
  ctx.fillStyle = '#0284C7';
  ctx.beginPath();
  ctx.arc(640, 250, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 68px "Anton", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('4', 640, 254);
  ctx.restore();

  // Animated futuristic monorail streak
  ctx.save();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 420);
  ctx.quadraticCurveTo(640, 385, ARENA_WIDTH, 420);
  ctx.stroke();

  const mx = ((t * 210) % (ARENA_WIDTH + 300)) - 150;
  ctx.fillStyle = '#F8FAFC';
  ctx.shadowColor = '#38BDF8';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.roundRect(mx, 396, 110, 14, 7);
  ctx.fill();
  ctx.restore();
}

function drawEarth10005(
  ctx: CanvasRenderingContext2D,
  t: number,
  sentinelLaser: StageDynamicState['sentinelLaser']
) {
  // Holographic Danger Room grid
  ctx.save();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.14)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= ARENA_WIDTH; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, GROUND_Y);
    ctx.stroke();
  }
  for (let y = 0; y <= GROUND_Y; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(ARENA_WIDTH, y);
    ctx.stroke();
  }

  // Steel wall panels
  ctx.fillStyle = 'rgba(15, 23, 42, 0.6)';
  ctx.fillRect(0, 0, 140, GROUND_Y);
  ctx.fillRect(ARENA_WIDTH - 140, 0, 140, GROUND_Y);

  // Massive X-Men Cerebro Door Emblem in center background
  ctx.translate(640, 310);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 10;
  ctx.globalAlpha = 0.25 + Math.sin(t * 2) * 0.06;
  ctx.beginPath();
  ctx.arc(0, 0, 130, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(-78, -78);
  ctx.lineTo(78, 78);
  ctx.moveTo(78, -78);
  ctx.lineTo(-78, 78);
  ctx.stroke();
  ctx.restore();

  // Overhead Sentinel Scanner head silhouette
  const sx = 640 + Math.sin(t * 0.9) * 180;
  ctx.save();
  ctx.translate(sx, 78);
  ctx.fillStyle = '#312E81';
  ctx.strokeStyle = '#A855F7';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-42, -32);
  ctx.lineTo(42, -32);
  ctx.lineTo(32, 30);
  ctx.lineTo(-32, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sentinel glowing eyes
  const eyeColor = sentinelLaser.phase !== 'idle' ? '#EF4444' : '#FACC15';
  ctx.fillStyle = eyeColor;
  ctx.shadowColor = eyeColor;
  ctx.shadowBlur = 16;
  ctx.fillRect(-22, -4, 15, 9);
  ctx.fillRect(7, -4, 15, 9);
  ctx.restore();
}

function drawEarth96283(ctx: CanvasRenderingContext2D, t: number) {
  // Golden-hour Raimi sunset orb
  const sun = ctx.createRadialGradient(640, 420, 20, 640, 420, 320);
  sun.addColorStop(0, '#FEF08A');
  sun.addColorStop(0.28, '#F59E0B');
  sun.addColorStop(0.65, 'rgba(220, 38, 38, 0.32)');
  sun.addColorStop(1, 'rgba(59, 13, 17, 0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(640, 420, 320, 0, Math.PI * 2);
  ctx.fill();

  // Manhattan sunset skyscrapers + Daily Bugle
  ctx.fillStyle = '#1C1917';
  const bldgs = [
    [20, 340, 95],
    [125, 290, 90],
    [230, 370, 80],
    [950, 340, 85],
    [1045, 270, 100],
    [1155, 360, 110],
  ];
  for (const [bx, by, bw] of bldgs) {
    ctx.fillRect(bx, by, bw, GROUND_Y - by);
  }

  // Daily Bugle rooftop sign
  ctx.save();
  ctx.fillStyle = '#991B1B';
  ctx.fillRect(1042, 232, 108, 34);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2;
  ctx.strokeRect(1042, 232, 108, 34);
  ctx.fillStyle = '#FEF08A';
  ctx.font = 'bold 14px "Anton", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DAILY BUGLE', 1096, 255);
  ctx.restore();

  // Queensboro Bridge steel towers & suspension web cables
  ctx.save();
  ctx.strokeStyle = '#44403C';
  ctx.lineWidth = 10;
  // Left & right bridge pylons
  ctx.strokeRect(320, 170, 48, GROUND_Y - 170);
  ctx.strokeRect(912, 170, 48, GROUND_Y - 170);

  // Suspension cables
  ctx.strokeStyle = '#78716C';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 360);
  ctx.quadraticCurveTo(170, 310, 344, 175);
  ctx.quadraticCurveTo(640, 365, 936, 175);
  ctx.quadraticCurveTo(1110, 310, ARENA_WIDTH, 360);
  ctx.stroke();

  // Vertical bridge suspender cables
  ctx.strokeStyle = 'rgba(120, 113, 108, 0.45)';
  ctx.lineWidth = 2;
  for (let cx = 380; cx <= 900; cx += 40) {
    ctx.beginPath();
    ctx.moveTo(cx, 255);
    ctx.lineTo(cx, GROUND_Y);
    ctx.stroke();
  }

  // Drifting golden embers
  ctx.fillStyle = 'rgba(254, 240, 138, 0.55)';
  for (let i = 0; i < 18; i++) {
    const ex = ((i * 137 + t * 28) % ARENA_WIDTH);
    const ey = 180 + ((i * 73 + Math.sin(t + i) * 35) % 390);
    ctx.beginPath();
    ctx.arc(ex, ey, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
