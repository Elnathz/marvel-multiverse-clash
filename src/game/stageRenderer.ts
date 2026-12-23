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

  // 1. Deep Atmospheric Sky Gradient (Mortal Kombat dark cinematic mood)
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, stage.skyTop);
  sky.addColorStop(0.68, stage.skyBottom);
  sky.addColorStop(1, '#090D16');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  // Volumetric dramatic light shafts from sky
  ctx.save();
  const shaftGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  shaftGrad.addColorStop(0, `${stage.accentColor}26`);
  shaftGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shaftGrad;
  for (let i = 0; i < 3; i++) {
    const sx = 240 + i * 380 + Math.sin(t * 0.4 + i) * 35;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx + 130, 0);
    ctx.lineTo(sx + 280, GROUND_Y);
    ctx.lineTo(sx + 40, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 2. Universe-specific HD scenery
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

  // Rolling atmospheric ground mist
  ctx.save();
  const mist = ctx.createLinearGradient(0, GROUND_Y - 120, 0, GROUND_Y);
  mist.addColorStop(0, 'rgba(0,0,0,0)');
  mist.addColorStop(1, `${stage.accentColor}28`);
  ctx.fillStyle = mist;
  ctx.fillRect(0, GROUND_Y - 120, ARENA_WIDTH, 120);
  ctx.restore();

  // 3. Metallic Beveled Platforms
  for (const plat of stage.platforms) {
    ctx.save();
    // Deep drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.fillRect(plat.x + 6, plat.y + 8, plat.w, plat.h);

    // Metallic body gradient
    const pGrad = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + plat.h);
    pGrad.addColorStop(0, '#334155');
    pGrad.addColorStop(0.5, '#1E293B');
    pGrad.addColorStop(1, '#090D16');
    ctx.fillStyle = pGrad;
    ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

    // Glowing top rail
    ctx.fillStyle = plat.bouncy ? '#FACC15' : stage.floorTopColor;
    ctx.shadowColor = plat.bouncy ? '#FACC15' : stage.floorTopColor;
    ctx.shadowBlur = 10;
    ctx.fillRect(plat.x, plat.y, plat.w, 4.5);
    ctx.shadowBlur = 0;

    // Rivet details
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let rx = plat.x + 14; rx < plat.x + plat.w - 10; rx += 28) {
      ctx.fillRect(rx, plat.y + 9, 4, 4);
    }

    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 2;
    ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);

    if (plat.bouncy) {
      const pulse = 0.55 + Math.sin(t * 7) * 0.35;
      ctx.fillStyle = `rgba(250, 204, 21, ${pulse * 0.5})`;
      ctx.fillRect(plat.x + 14, plat.y + plat.h, plat.w - 28, 12 + Math.sin(t * 14) * 4);
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2.4;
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

  // 4. Main Reflective Ground Floor
  ctx.save();
  const floorGrad = ctx.createLinearGradient(0, GROUND_Y, 0, ARENA_HEIGHT);
  floorGrad.addColorStop(0, stage.floorColor);
  floorGrad.addColorStop(0.5, '#0B101D');
  floorGrad.addColorStop(1, '#03050A');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, ARENA_HEIGHT - GROUND_Y);

  // Subtle metallic perspective grid on arena deck
  ctx.strokeStyle = `${stage.accentColor}22`;
  ctx.lineWidth = 1.8;
  for (let i = -4; i <= 14; i++) {
    const topX = i * 110;
    const botX = ARENA_WIDTH / 2 + (topX - ARENA_WIDTH / 2) * 1.5;
    ctx.beginPath();
    ctx.moveTo(topX, GROUND_Y);
    ctx.lineTo(botX, ARENA_HEIGHT);
    ctx.stroke();
  }

  // Horizontal depth stripes
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  for (const fy of [GROUND_Y + 22, GROUND_Y + 50, GROUND_Y + 84]) {
    ctx.beginPath();
    ctx.moveTo(0, fy);
    ctx.lineTo(ARENA_WIDTH, fy);
    ctx.stroke();
  }

  // Glowing floor edge trim
  ctx.fillStyle = stage.floorTopColor;
  ctx.shadowColor = stage.floorTopColor;
  ctx.shadowBlur = 12;
  ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, 5);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, GROUND_Y + 5, ARENA_WIDTH, 3);
  ctx.restore();

  // 5. Earth-616 Arc Core pickup
  if (stage.id === 'earth-616' && dyn.arcCore?.active) {
    const { x, y } = dyn.arcCore;
    const bob = Math.sin(t * 5) * 6;
    ctx.save();
    ctx.translate(x, y + bob);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 40);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.95)');
    glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.35)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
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
    ctx.font = 'bold 12px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ARC CORE', 0, -26);
    ctx.restore();
  }

  // 6. Earth-10005 Sentinel Laser Sweep overlay
  if (stage.id === 'earth-10005' && dyn.sentinelLaser.phase !== 'idle') {
    ctx.save();
    if (dyn.sentinelLaser.phase === 'warning') {
      const flash = 0.25 + Math.abs(Math.sin(t * 18)) * 0.4;
      ctx.fillStyle = `rgba(239, 68, 68, ${flash})`;
      ctx.fillRect(0, GROUND_Y - 48, ARENA_WIDTH, 48);
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y - 48);
      ctx.lineTo(ARENA_WIDTH, GROUND_Y - 48);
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

  // 7. Cinematic Dark Edge Vignette (gives Mortal Kombat gritty arena focus)
  ctx.save();
  const vig = ctx.createRadialGradient(
    ARENA_WIDTH / 2,
    ARENA_HEIGHT / 2,
    ARENA_WIDTH * 0.34,
    ARENA_WIDTH / 2,
    ARENA_HEIGHT / 2,
    ARENA_WIDTH * 0.7
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2, 4, 10, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  ctx.restore();
}

function drawEarth616(ctx: CanvasRenderingContext2D, t: number) {
  // High-contrast night stars + moonlight glow
  const moon = ctx.createRadialGradient(1040, 120, 8, 1040, 120, 150);
  moon.addColorStop(0, 'rgba(224, 242, 254, 0.85)');
  moon.addColorStop(0.25, 'rgba(56, 189, 248, 0.28)');
  moon.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(1040, 120, 150, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  for (let i = 0; i < 42; i++) {
    const sx = (i * 197 + 41) % ARENA_WIDTH;
    const sy = (i * 89 + 25) % 240;
    const r = (i % 3 === 0 ? 1.8 : 1.1) + Math.sin(t * 2 + i) * 0.4;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(0.5, r), 0, Math.PI * 2);
    ctx.fill();
  }

  // Helicarrier in deep cloud cover
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.beginPath();
  ctx.moveTo(130, 175);
  ctx.lineTo(410, 162);
  ctx.lineTo(445, 184);
  ctx.lineTo(120, 194);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#38BDF8';
  ctx.shadowColor = '#38BDF8';
  ctx.shadowBlur = 12;
  ctx.fillRect(165, 188, 42, 4);
  ctx.fillRect(350, 181, 42, 4);
  ctx.restore();

  // Manhattan skyline with lit glass towers
  const buildings = [
    [0, 350, 100, 270],
    [90, 290, 85, 330],
    [170, 390, 75, 230],
    [240, 270, 95, 350],
    [340, 360, 90, 260],
    [860, 330, 100, 290],
    [960, 270, 90, 350],
    [1050, 370, 95, 250],
    [1140, 300, 140, 320],
  ];
  for (const [bx, by, bw, bh] of buildings) {
    const bGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    bGrad.addColorStop(0, '#13213C');
    bGrad.addColorStop(1, '#070E1C');
    ctx.fillStyle = bGrad;
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.26)';
    for (let wx = bx + 10; wx < bx + bw - 12; wx += 18) {
      for (let wy = by + 16; wy < GROUND_Y - 25; wy += 24) {
        if ((wx + wy) % 3 !== 0) ctx.fillRect(wx, wy, 7, 10);
      }
    }
  }

  // Iconic Avengers Tower centerpiece
  ctx.save();
  const towerGrad = ctx.createLinearGradient(570, 100, 725, GROUND_Y);
  towerGrad.addColorStop(0, '#1E3A5F');
  towerGrad.addColorStop(1, '#0B162C');
  ctx.fillStyle = towerGrad;
  ctx.beginPath();
  ctx.moveTo(570, GROUND_Y);
  ctx.lineTo(592, 125);
  ctx.lineTo(665, 88);
  ctx.lineTo(714, 175);
  ctx.lineTo(730, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.fillStyle = '#38BDF8';
  ctx.shadowColor = '#38BDF8';
  ctx.shadowBlur = 22;
  ctx.font = 'bold 62px "Anton", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('A', 650, 238);
  ctx.restore();

  // Patrolling Quinjet with blue thruster trail
  const qx = ((t * 68) % (ARENA_WIDTH + 260)) - 130;
  const qy = 128 + Math.sin(t * 2) * 8;
  ctx.save();
  ctx.translate(qx, qy);
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(38, 0);
  ctx.lineTo(-24, -11);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-28, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#38BDF8';
  ctx.shadowColor = '#38BDF8';
  ctx.shadowBlur = 10;
  ctx.fillRect(-34, -2, 16, 4);
  ctx.restore();
}

function drawEarth828(ctx: CanvasRenderingContext2D, t: number) {
  const sun = ctx.createRadialGradient(640, 250, 14, 640, 250, 250);
  sun.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
  sun.addColorStop(0.4, 'rgba(251, 146, 60, 0.45)');
  sun.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(640, 250, 250, 0, Math.PI * 2);
  ctx.fill();

  const towers = [
    [55, 270, 95],
    [175, 330, 80],
    [285, 230, 90],
    [905, 240, 90],
    [1015, 320, 85],
    [1125, 260, 100],
  ];
  for (const [tx, ty, tw] of towers) {
    const tGrad = ctx.createLinearGradient(tx, ty, tx + tw, GROUND_Y);
    tGrad.addColorStop(0, '#0E7490');
    tGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = tGrad;
    ctx.beginPath();
    ctx.roundRect(tx, ty, tw, GROUND_Y - ty, [42, 42, 0, 0]);
    ctx.fill();
    ctx.fillStyle = 'rgba(224, 242, 254, 0.25)';
    ctx.fillRect(tx + 16, ty + 35, 10, GROUND_Y - ty - 50);
  }

  ctx.save();
  const baxGrad = ctx.createLinearGradient(545, 140, 735, GROUND_Y);
  baxGrad.addColorStop(0, '#164E63');
  baxGrad.addColorStop(1, '#081B2D');
  ctx.fillStyle = baxGrad;
  ctx.fillRect(545, 140, 190, GROUND_Y - 140);
  ctx.strokeStyle = '#E0F2FE';
  ctx.lineWidth = 3;
  ctx.strokeRect(545, 140, 190, GROUND_Y - 140);

  ctx.beginPath();
  ctx.moveTo(640, 140);
  ctx.lineTo(640, 70);
  ctx.stroke();
  ctx.fillStyle = '#38BDF8';
  ctx.shadowColor = '#38BDF8';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(640, 68, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0284C7';
  ctx.beginPath();
  ctx.arc(640, 250, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 70px "Anton", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('4', 640, 254);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 420);
  ctx.quadraticCurveTo(640, 385, ARENA_WIDTH, 420);
  ctx.stroke();

  const mx = ((t * 220) % (ARENA_WIDTH + 300)) - 150;
  ctx.fillStyle = '#F8FAFC';
  ctx.shadowColor = '#38BDF8';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.roundRect(mx, 396, 118, 14, 7);
  ctx.fill();
  ctx.restore();
}

function drawEarth10005(
  ctx: CanvasRenderingContext2D,
  t: number,
  sentinelLaser: StageDynamicState['sentinelLaser']
) {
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

  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(0, 0, 140, GROUND_Y);
  ctx.fillRect(ARENA_WIDTH - 140, 0, 140, GROUND_Y);

  ctx.translate(640, 310);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 10;
  ctx.globalAlpha = 0.28 + Math.sin(t * 2) * 0.06;
  ctx.beginPath();
  ctx.arc(0, 0, 134, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(-78, -78);
  ctx.lineTo(78, 78);
  ctx.moveTo(78, -78);
  ctx.lineTo(-78, 78);
  ctx.stroke();
  ctx.restore();

  const sx = 640 + Math.sin(t * 0.9) * 185;
  ctx.save();
  ctx.translate(sx, 78);
  ctx.fillStyle = '#312E81';
  ctx.strokeStyle = '#A855F7';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-44, -34);
  ctx.lineTo(44, -34);
  ctx.lineTo(34, 32);
  ctx.lineTo(-34, 32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const eyeColor = sentinelLaser.phase !== 'idle' ? '#EF4444' : '#FACC15';
  ctx.fillStyle = eyeColor;
  ctx.shadowColor = eyeColor;
  ctx.shadowBlur = 18;
  ctx.fillRect(-23, -4, 16, 9);
  ctx.fillRect(7, -4, 16, 9);
  ctx.restore();
}

function drawEarth96283(ctx: CanvasRenderingContext2D, t: number) {
  const sun = ctx.createRadialGradient(640, 420, 20, 640, 420, 340);
  sun.addColorStop(0, '#FEF08A');
  sun.addColorStop(0.28, '#F59E0B');
  sun.addColorStop(0.65, 'rgba(220, 38, 38, 0.36)');
  sun.addColorStop(1, 'rgba(59, 13, 17, 0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(640, 420, 340, 0, Math.PI * 2);
  ctx.fill();

  const bldgs = [
    [20, 330, 95],
    [125, 280, 90],
    [230, 360, 80],
    [950, 330, 85],
    [1045, 260, 100],
    [1155, 350, 110],
  ];
  for (const [bx, by, bw] of bldgs) {
    const g = ctx.createLinearGradient(bx, by, bx, GROUND_Y);
    g.addColorStop(0, '#292524');
    g.addColorStop(1, '#0C0A09');
    ctx.fillStyle = g;
    ctx.fillRect(bx, by, bw, GROUND_Y - by);
  }

  ctx.save();
  ctx.fillStyle = '#991B1B';
  ctx.fillRect(1042, 224, 108, 34);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2;
  ctx.strokeRect(1042, 224, 108, 34);
  ctx.fillStyle = '#FEF08A';
  ctx.font = 'bold 14px "Anton", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DAILY BUGLE', 1096, 247);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = '#44403C';
  ctx.lineWidth = 11;
  ctx.strokeRect(320, 165, 48, GROUND_Y - 165);
  ctx.strokeRect(912, 165, 48, GROUND_Y - 165);

  ctx.strokeStyle = '#A8A29E';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 360);
  ctx.quadraticCurveTo(170, 310, 344, 170);
  ctx.quadraticCurveTo(640, 365, 936, 170);
  ctx.quadraticCurveTo(1110, 310, ARENA_WIDTH, 360);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(168, 162, 158, 0.42)';
  ctx.lineWidth = 2;
  for (let cx = 380; cx <= 900; cx += 40) {
    ctx.beginPath();
    ctx.moveTo(cx, 255);
    ctx.lineTo(cx, GROUND_Y);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(254, 240, 138, 0.65)';
  for (let i = 0; i < 24; i++) {
    const ex = (i * 137 + t * 32) % ARENA_WIDTH;
    const ey = 170 + ((i * 73 + Math.sin(t + i) * 35) % 410);
    ctx.beginPath();
    ctx.arc(ex, ey, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
