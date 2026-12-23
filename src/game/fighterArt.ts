import type { CharacterDef, StatusType } from '../types/game';

export interface FighterRenderState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  blocking: boolean;
  action: 'idle' | 'run' | 'jump' | 'attack' | 'skill' | 'ult' | 'hit' | 'ko';
  actionTimer: number;
  animTime: number;
  playerNum: 1 | 2;
  statuses: Set<StatusType>;
  hitFlash: number;
}

// Color shading utility for 3D volumetric lighting (Mortal Kombat realistic lighting style)
function shadeHex(hex: string, percent: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 0xff) + Math.round(2.55 * percent)));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + Math.round(2.55 * percent)));
  const b = Math.max(0, Math.min(255, (num & 0xff) + Math.round(2.55 * percent)));
  return `rgb(${r}, ${g}, ${b})`;
}

function make3DGradient(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  baseHex: string,
  rimHex?: string
): CanvasGradient {
  const grad = ctx.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0, shadeHex(baseHex, 30));
  grad.addColorStop(0.45, baseHex);
  grad.addColorStop(0.85, shadeHex(baseHex, -34));
  if (rimHex) {
    grad.addColorStop(1, rimHex);
  }
  return grad;
}

export function drawFighter(
  ctx: CanvasRenderingContext2D,
  char: CharacterDef,
  f: FighterRenderState
) {
  const v = char.visuals;
  const scale = (v.scale ?? 1) * 1.16; // Slightly larger heroic presence on screen
  const t = f.animTime;
  const isMoving = Math.abs(f.vx) > 25;
  const runCycle = isMoving && f.onGround ? Math.sin(t * 14) : 0;
  const idleBreathe = Math.sin(t * 4.2) * 2.2;
  const stanceBob = f.onGround && !isMoving ? Math.abs(Math.sin(t * 4.2)) * 2 : 0;

  ctx.save();
  ctx.translate(f.x, f.y);

  // Soft dramatic ground shadow + rim glow reflection on floor
  const shadowGrad = ctx.createRadialGradient(0, 2, 4, 0, 2, 46 * scale);
  shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  shadowGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.34)');
  shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(0, 3, 46 * scale, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle floor energy bounce light for powered/flying heroes
  if (f.action === 'skill' || f.action === 'ult' || f.statuses.has('rage')) {
    const floorGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, 56 * scale);
    floorGlow.addColorStop(0, `${v.glow}77`);
    floorGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = floorGlow;
    ctx.beginPath();
    ctx.ellipse(0, 2, 56 * scale, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player indicator overhead
  const pColor = f.playerNum === 1 ? '#00D2FF' : '#FF9F1C';
  ctx.save();
  ctx.translate(0, -132 * scale - idleBreathe);
  ctx.fillStyle = pColor;
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.lineTo(-8, -3);
  ctx.lineTo(8, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.font = 'bold 12px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 3;
  ctx.strokeText(f.playerNum === 1 ? 'P1' : 'P2', 0, -8);
  ctx.fillText(f.playerNum === 1 ? 'P1' : 'P2', 0, -8);
  ctx.restore();

  if (f.statuses.has('phase')) {
    ctx.globalAlpha = 0.42 + Math.sin(t * 24) * 0.16;
  }

  // Flip according to facing direction & scale
  ctx.scale(f.facing * scale, scale);

  // Dynamic body posture (Mortal Kombat fighting stance leaning)
  let bodyLean = 0.08;
  if (f.action === 'ko') {
    ctx.translate(0, -16);
    ctx.rotate(-Math.PI / 2.15);
    bodyLean = 0;
  } else if (f.action === 'hit') {
    bodyLean = -0.24;
  } else if (f.action === 'attack') {
    bodyLean = 0.22;
  } else if (f.action === 'skill' || f.action === 'ult') {
    bodyLean = 0.16;
  } else if (isMoving) {
    bodyLean = 0.18;
  }

  // Silver Surfer chrome board
  if (v.weaponStyle === 'surfboard') {
    ctx.save();
    const boardGrad = ctx.createLinearGradient(-46, -6, 46, 2);
    boardGrad.addColorStop(0, '#64748B');
    boardGrad.addColorStop(0.5, '#F8FAFC');
    boardGrad.addColorStop(1, '#38BDF8');
    ctx.fillStyle = boardGrad;
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -4, 48, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Flight thruster / energy plume
  if (!f.onGround && char.canFly) {
    ctx.save();
    const thruster = ctx.createRadialGradient(0, -8, 4, 0, -4, 44);
    thruster.addColorStop(0, '#FFFFFF');
    thruster.addColorStop(0.35, v.glow);
    thruster.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = thruster;
    ctx.beginPath();
    ctx.arc(0, -8, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Dramatic Heroic Cape (multi-fold cloth physics behind body)
  if (v.cape) {
    const wave1 = Math.sin(t * 7.5) * 9 + (isMoving ? 18 : 4);
    const wave2 = Math.cos(t * 6.2) * 7 + (isMoving ? 12 : 2);
    ctx.save();
    const capeGrad = make3DGradient(ctx, -45, -90, 10, -10, v.cape);
    ctx.fillStyle = capeGrad;
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -92 + idleBreathe);
    ctx.quadraticCurveTo(-30 - wave1 * 0.5, -52, -42 - wave1, -12);
    ctx.quadraticCurveTo(-24 - wave2, -6, -8 - wave2 * 0.3, -10);
    ctx.lineTo(10, -88 + idleBreathe);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner cape fold shadow
    ctx.strokeStyle = shadeHex(v.cape, -38);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -82 + idleBreathe);
    ctx.quadraticCurveTo(-22 - wave1 * 0.4, -48, -28 - wave1 * 0.7, -14);
    ctx.stroke();
    ctx.restore();
  }

  // Articulated 2-Segment Legs (Thigh -> Knee -> Shin -> Combat Boot)
  const isHeavy = (v.scale ?? 1) >= 1.15;
  const legW = isHeavy ? 15.5 : 12.5;
  const hipY = -48 + stanceBob;

  let backThighAng = -0.22;
  let backShinAng = 0.25;
  let frontThighAng = 0.26;
  let frontShinAng = -0.18;

  if (!f.onGround) {
    backThighAng = -0.35;
    backShinAng = 0.85;
    frontThighAng = 0.55;
    frontShinAng = 0.35;
  } else if (isMoving) {
    backThighAng = runCycle * 0.65;
    backShinAng = Math.max(0.05, -runCycle * 0.55 + 0.3);
    frontThighAng = -runCycle * 0.65;
    frontShinAng = Math.max(0.05, runCycle * 0.55 + 0.3);
  } else if (f.action === 'attack') {
    backThighAng = -0.4;
    backShinAng = 0.2;
    frontThighAng = 0.42;
    frontShinAng = -0.25;
  }

  // Back Leg (darker depth shading)
  drawArticulatedLeg(
    ctx,
    -9,
    hipY,
    backThighAng,
    backShinAng,
    legW,
    24,
    24,
    shadeHex(v.suitSecondary, -16),
    shadeHex(v.suitPrimary, -20),
    v.accent
  );

  // Front Leg
  drawArticulatedLeg(
    ctx,
    10,
    hipY,
    frontThighAng,
    frontShinAng,
    legW,
    24,
    24,
    v.suitPrimary,
    v.suitSecondary,
    v.accent
  );

  // Torso + Upper Body group (leans dynamically)
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(bodyLean);

  // Back Arm (upper + forearm + hand)
  let backUpperAng = -0.55;
  let backForeAng = -1.25;
  if (f.blocking) {
    backUpperAng = -1.05;
    backForeAng = -1.1;
  } else if (f.action === 'attack') {
    backUpperAng = 0.45;
    backForeAng = -0.8;
  } else if (f.action === 'skill' || f.action === 'ult') {
    backUpperAng = -1.35;
    backForeAng = -0.25;
  } else if (isMoving) {
    backUpperAng = -runCycle * 0.55;
    backForeAng = -0.9;
  }

  const backArmColor =
    v.weaponStyle === 'metal_arm' ? '#CBD5E1' : shadeHex(v.suitPrimary, -14);
  drawArticulatedArm(
    ctx,
    -16,
    -38 + idleBreathe,
    backUpperAng,
    backForeAng,
    isHeavy ? 12.5 : 9.8,
    20,
    19,
    backArmColor,
    v.weaponStyle === 'metal_arm' ? '#94A3B8' : shadeHex(v.suitSecondary, -12),
    v.accent,
    false
  );

  // Sculpted Heroic Torso (V-Taper Chest + Pectorals + Abs + Tactical Belt)
  const torsoTopW = isHeavy ? 25 : 21;
  const waistW = isHeavy ? 17 : 13.5;
  const torsoH = 46;

  ctx.save();
  const torsoBase = f.hitFlash > 0 ? '#FFFFFF' : v.suitPrimary;
  ctx.fillStyle = make3DGradient(ctx, -torsoTopW, -torsoH, torsoTopW, 0, torsoBase, v.glow);
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 2.2;

  ctx.beginPath();
  ctx.moveTo(-torsoTopW, -torsoH + idleBreathe);
  ctx.quadraticCurveTo(0, -torsoH - 5 + idleBreathe, torsoTopW, -torsoH + idleBreathe);
  ctx.lineTo(waistW, -4);
  ctx.lineTo(0, 4);
  ctx.lineTo(-waistW, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Armor / Pectoral / Muscle sculpt lines
  if (f.hitFlash <= 0) {
    ctx.strokeStyle = shadeHex(v.suitPrimary, -42);
    ctx.lineWidth = 1.6;
    // Pectoral ridge
    ctx.beginPath();
    ctx.moveTo(-torsoTopW + 5, -30 + idleBreathe);
    ctx.quadraticCurveTo(-4, -24 + idleBreathe, 1, -29 + idleBreathe);
    ctx.quadraticCurveTo(9, -24 + idleBreathe, torsoTopW - 4, -30 + idleBreathe);
    ctx.stroke();

    // Abdominal plating / muscle definition
    ctx.beginPath();
    ctx.moveTo(-8, -21 + idleBreathe);
    ctx.lineTo(10, -21 + idleBreathe);
    ctx.moveTo(-7, -14 + idleBreathe);
    ctx.lineTo(9, -14 + idleBreathe);
    ctx.stroke();

    // Special chest armor / web / vibranium kinetic lines
    if (v.headStyle === 'panther_mask' || v.headStyle === 'killmonger_mask') {
      // Panther tooth necklace + glowing vibranium veins
      ctx.strokeStyle = v.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(1, -40 + idleBreathe, 11, 0.25, Math.PI - 0.25);
      ctx.stroke();
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(-12, -32 + idleBreathe);
      ctx.lineTo(14, -22 + idleBreathe);
      ctx.moveTo(12, -32 + idleBreathe);
      ctx.lineTo(-10, -18 + idleBreathe);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (v.headStyle === 'spider_mask') {
      // Spider-Man subtle webbing lines
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(2, -45 + idleBreathe);
      ctx.lineTo(2, -5);
      ctx.moveTo(-14, -36 + idleBreathe);
      ctx.lineTo(16, -24 + idleBreathe);
      ctx.stroke();
    } else if (v.headStyle === 'thing_rock') {
      // Rocky crag lines
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, -38);
      ctx.lineTo(-4, -28);
      ctx.lineTo(-11, -16);
      ctx.moveTo(10, -40);
      ctx.lineTo(4, -26);
      ctx.lineTo(14, -14);
      ctx.stroke();
    }
  }

  // Tactical Belt / Waistband
  ctx.fillStyle = make3DGradient(ctx, -waistW, -9, waistW, 2, v.suitSecondary);
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 1.8;
  ctx.fillRect(-waistW, -9, waistW * 2, 8);
  ctx.strokeRect(-waistW, -9, waistW * 2, 8);
  // Belt buckle
  ctx.fillStyle = v.accent;
  ctx.fillRect(-3, -8, 8, 6);

  // Chest Emblem (crisp glowing detail)
  drawChestEmblem(ctx, char, idleBreathe);

  // Neck
  ctx.fillStyle = make3DGradient(ctx, -6, -56 + idleBreathe, 6, -45 + idleBreathe, v.skin);
  ctx.fillRect(-5, -56 + idleBreathe, 10, 12);

  // Sculpted Realistic Hero Head
  drawRealisticHead(ctx, char, idleBreathe, t, f.hitFlash > 0);

  // Front Shoulder Pauldron / Deltoid
  ctx.fillStyle = make3DGradient(ctx, 6, -46 + idleBreathe, 22, -32 + idleBreathe, v.suitSecondary);
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(14, -39 + idleBreathe, isHeavy ? 10 : 8, isHeavy ? 9 : 7, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Front Arm + Weapon
  let frontUpperAng = 0.2;
  let frontForeAng = -1.35;
  if (f.blocking) {
    frontUpperAng = -0.85;
    frontForeAng = -1.25;
  } else if (f.action === 'attack') {
    frontUpperAng = -1.42;
    frontForeAng = -0.15;
  } else if (f.action === 'skill' || f.action === 'ult') {
    frontUpperAng = -1.52;
    frontForeAng = -0.05;
  } else if (isMoving) {
    frontUpperAng = runCycle * 0.55;
    frontForeAng = -0.95;
  }

  drawArticulatedArm(
    ctx,
    14,
    -38 + idleBreathe,
    frontUpperAng,
    frontForeAng,
    isHeavy ? 13 : 10,
    21,
    20,
    f.hitFlash > 0 ? '#FFFFFF' : v.suitPrimary,
    v.suitSecondary,
    v.accent,
    true,
    char,
    f.action,
    t
  );

  // Energy casting aura in hands for mystic / cosmic / elemental heroes
  if (
    (f.action === 'skill' || f.action === 'ult') &&
    (v.weaponStyle === 'none' || v.weaponStyle === 'gauntlets')
  ) {
    ctx.save();
    const castGlow = ctx.createRadialGradient(42, -38 + idleBreathe, 3, 42, -38 + idleBreathe, 28);
    castGlow.addColorStop(0, '#FFFFFF');
    castGlow.addColorStop(0.4, v.glow);
    castGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = castGlow;
    ctx.beginPath();
    ctx.arc(42, -38 + idleBreathe, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore(); // End torso group

  // Blocking Guard Arc (hexagonal energy barrier)
  if (f.blocking) {
    ctx.save();
    ctx.strokeStyle = v.glow;
    ctx.lineWidth = 4.5;
    ctx.shadowColor = v.glow;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(18, -62, 42, -Math.PI * 0.44, Math.PI * 0.44);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(21, -62, 39, -Math.PI * 0.36, Math.PI * 0.36);
    ctx.stroke();
    ctx.restore();
  }

  // Active Status VFX
  drawStatusOverlays(ctx, f, v.glow, t);

  ctx.restore();
}

function drawArticulatedLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  thighAngle: number,
  shinAngle: number,
  width: number,
  thighLen: number,
  shinLen: number,
  thighColor: string,
  bootColor: string,
  accent: string
) {
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(thighAngle);

  // Thigh (tapered muscular shape)
  ctx.fillStyle = make3DGradient(ctx, -width / 2, 0, width / 2, thighLen, thighColor);
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-width * 0.55, 0);
  ctx.lineTo(width * 0.58, 0);
  ctx.lineTo(width * 0.42, thighLen);
  ctx.lineTo(-width * 0.42, thighLen);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Knee pad
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.ellipse(2, thighLen, width * 0.36, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Shin + Boot
  ctx.translate(0, thighLen);
  ctx.rotate(shinAngle);
  ctx.fillStyle = make3DGradient(ctx, -width / 2, 0, width / 2, shinLen, bootColor);
  ctx.beginPath();
  ctx.moveTo(-width * 0.44, 0);
  ctx.lineTo(width * 0.48, 0);
  ctx.lineTo(width * 0.38, shinLen);
  ctx.lineTo(-width * 0.4, shinLen);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Combat Boot foot
  ctx.fillStyle = shadeHex(bootColor, -18);
  ctx.beginPath();
  ctx.roundRect(-width * 0.45, shinLen - 5, width * 1.45, 9, 4);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawArticulatedArm(
  ctx: CanvasRenderingContext2D,
  shX: number,
  shY: number,
  upperAngle: number,
  foreAngle: number,
  width: number,
  upperLen: number,
  foreLen: number,
  armColor: string,
  gauntletColor: string,
  accent: string,
  drawEquipped: boolean,
  char?: CharacterDef,
  action?: FighterRenderState['action'],
  t = 0
) {
  ctx.save();
  ctx.translate(shX, shY);
  ctx.rotate(upperAngle);

  // Upper Arm (bicep curve)
  ctx.fillStyle = make3DGradient(ctx, -width / 2, 0, width / 2, upperLen, armColor);
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-width * 0.5, 0, width, upperLen, width * 0.45);
  ctx.fill();
  ctx.stroke();

  // Forearm + Gauntlet
  ctx.translate(0, upperLen);
  ctx.rotate(foreAngle);
  ctx.fillStyle = make3DGradient(ctx, -width / 2, 0, width / 2, foreLen, gauntletColor, accent);
  ctx.beginPath();
  ctx.roundRect(-width * 0.44, -2, width * 0.88, foreLen, width * 0.4);
  ctx.fill();
  ctx.stroke();

  // Clenched Combat Fist
  ctx.fillStyle = shadeHex(gauntletColor, 14);
  ctx.beginPath();
  ctx.arc(0, foreLen, width * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (drawEquipped && char && action) {
    drawDetailedWeapon(ctx, char, action, foreLen, t);
  }

  ctx.restore();
}

function drawChestEmblem(ctx: CanvasRenderingContext2D, char: CharacterDef, breathe: number) {
  const v = char.visuals;
  const ey = -33 + breathe;

  if (v.emblem === 'ARC') {
    ctx.save();
    ctx.fillStyle = '#E0F2FE';
    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(2, ey + 6);
    ctx.lineTo(-5, ey - 5);
    ctx.lineTo(9, ey - 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (v.emblem === 'STAR') {
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★', 2, ey + 5);
  } else if (v.emblem === '4') {
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(2, ey, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#0284C7';
    ctx.font = 'bold 12px "Anton", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('4', 2, ey + 4.5);
  } else if (v.emblem === 'X') {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-5, ey - 6);
    ctx.lineTo(9, ey + 6);
    ctx.moveTo(9, ey - 6);
    ctx.lineTo(-5, ey + 6);
    ctx.stroke();
  } else if (v.emblem === 'EYE') {
    ctx.save();
    ctx.fillStyle = '#22C55E';
    ctx.shadowColor = '#22C55E';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(2, ey, 6, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (v.emblem === 'S' || v.emblem === 'PHOENIX' || v.emblem === 'SPIDER') {
    ctx.fillStyle = v.accent;
    ctx.beginPath();
    ctx.arc(2, ey, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRealisticHead(
  ctx: CanvasRenderingContext2D,
  char: CharacterDef,
  breathe: number,
  t: number,
  hitFlash: boolean
) {
  const v = char.visuals;
  const hy = -66 + breathe;

  ctx.save();
  ctx.translate(1, hy);

  // Flame plume for Human Torch
  if (v.headStyle === 'torch_flame') {
    const fl = Math.sin(t * 22) * 4;
    const fGrad = ctx.createLinearGradient(0, 6, 0, -30);
    fGrad.addColorStop(0, '#FEF08A');
    fGrad.addColorStop(0.5, '#F97316');
    fGrad.addColorStop(1, '#DC2626');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.lineTo(-10, -24 - fl);
    ctx.lineTo(-2, -16);
    ctx.lineTo(4, -30 + fl);
    ctx.lineTo(12, -15);
    ctx.lineTo(14, 2);
    ctx.closePath();
    ctx.fill();
  }

  // Sculpted Heroic Head Silhouette (jawline + cranium, not a plain circle)
  const baseSkin = hitFlash ? '#FFFFFF' : v.skin;
  ctx.fillStyle = make3DGradient(ctx, -13, -15, 13, 14, baseSkin);
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-11, -6);
  ctx.quadraticCurveTo(-12, -17, 1, -17);
  ctx.quadraticCurveTo(13, -17, 13, -4);
  ctx.lineTo(11, 7);
  ctx.lineTo(3, 14); // sculpted chin
  ctx.lineTo(-8, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Headgear / Masks / Hair
  switch (v.headStyle) {
    case 'iron_helmet': {
      ctx.fillStyle = make3DGradient(ctx, -13, -16, 13, 14, '#B91C1C');
      ctx.beginPath();
      ctx.roundRect(-13, -16, 26, 29, 9);
      ctx.fill();
      ctx.stroke();
      // Gold titanium faceplate
      ctx.fillStyle = make3DGradient(ctx, -2, -13, 13, 12, '#FACC15');
      ctx.beginPath();
      ctx.moveTo(-1, -13);
      ctx.lineTo(12, -11);
      ctx.lineTo(13, 8);
      ctx.lineTo(4, 13);
      ctx.lineTo(-2, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing cyan eye slit
      ctx.fillStyle = '#E0F2FE';
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 10;
      ctx.fillRect(3, -5, 8.5, 3);
      ctx.shadowBlur = 0;
      break;
    }

    case 'cap_helmet':
    case 'red_guardian_helm':
    case 'usagent_helm': {
      ctx.fillStyle = make3DGradient(ctx, -13, -17, 13, 2, v.suitPrimary);
      ctx.beginPath();
      ctx.moveTo(-13, 2);
      ctx.quadraticCurveTo(-13, -18, 1, -18);
      ctx.quadraticCurveTo(14, -18, 14, 0);
      ctx.lineTo(1, 0);
      ctx.lineTo(-4, 10);
      ctx.lineTo(-12, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(5, -4, 5, 2.5);
      break;
    }

    case 'thor_helm': {
      if (v.hair) {
        ctx.fillStyle = v.hair;
        ctx.beginPath();
        ctx.moveTo(-11, -6);
        ctx.lineTo(-16, 15);
        ctx.lineTo(-6, 14);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = make3DGradient(ctx, -13, -17, 13, -2, '#CBD5E1');
      ctx.beginPath();
      ctx.arc(0, -6, 13.5, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Winged helmet crest
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(-4, -9);
      ctx.lineTo(-16, -24);
      ctx.lineTo(-1, -15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Lightning eye
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(5, -4, 5, 2.5);
      break;
    }

    case 'spider_mask': {
      ctx.fillStyle = make3DGradient(ctx, -13, -16, 13, 14, '#DC2626');
      ctx.beginPath();
      ctx.ellipse(1, -2, 13, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Expressive angular Spider lens
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(2, -3);
      ctx.lineTo(13, -9);
      ctx.lineTo(12, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'wolverine_cowl': {
      ctx.fillStyle = make3DGradient(ctx, -13, -17, 13, 2, '#FACC15');
      ctx.beginPath();
      ctx.arc(0, -4, 13.5, Math.PI * 0.9, Math.PI * 2.1);
      ctx.fill();
      ctx.stroke();
      // Sharp black cowl fins
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(2, -9);
      ctx.lineTo(18, -23);
      ctx.lineTo(11, -1);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-4, -9);
      ctx.lineTo(-17, -21);
      ctx.lineTo(-10, -2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(4, -5, 7, 2.8);
      break;
    }

    case 'cyclops_visor': {
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.arc(0, -6, 13.5, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.shadowColor = '#EF4444';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.6;
      ctx.fillRect(0, -7, 15, 6);
      ctx.strokeRect(0, -7, 15, 6);
      ctx.shadowBlur = 0;
      break;
    }

    case 'magneto_helm': {
      ctx.fillStyle = make3DGradient(ctx, -14, -18, 14, 8, '#991B1B');
      ctx.beginPath();
      ctx.moveTo(-14, 10);
      ctx.quadraticCurveTo(-15, -19, 1, -19);
      ctx.quadraticCurveTo(15, -19, 14, 4);
      ctx.lineTo(8, 2);
      ctx.lineTo(7, -6);
      ctx.lineTo(0, -2);
      ctx.lineTo(-4, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'panther_mask':
    case 'killmonger_mask': {
      ctx.fillStyle = make3DGradient(ctx, -13, -16, 13, 14, '#0F172A', v.accent);
      ctx.beginPath();
      ctx.ellipse(1, -2, 13, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Pointed panther ears
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(-9, -12);
      ctx.lineTo(-12, -23);
      ctx.lineTo(-2, -15);
      ctx.moveTo(2, -15);
      ctx.lineTo(9, -23);
      ctx.lineTo(10, -11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = v.accent;
      ctx.shadowColor = v.accent;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(3, -4);
      ctx.lineTo(12, -6);
      ctx.lineTo(10, -1);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      break;
    }

    case 'doom_hood':
    case 'ghost_hood': {
      const hoodCol = v.headStyle === 'doom_hood' ? '#166534' : '#E2E8F0';
      ctx.fillStyle = make3DGradient(ctx, -15, -18, 14, 14, hoodCol);
      ctx.beginPath();
      ctx.arc(0, -2, 15.5, Math.PI * 0.72, Math.PI * 2.28);
      ctx.lineTo(13, 12);
      ctx.lineTo(-13, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Metallic faceplate inside hood
      ctx.fillStyle = v.headStyle === 'doom_hood' ? '#94A3B8' : '#1E293B';
      ctx.fillRect(1, -8, 11, 16);
      ctx.fillStyle = v.accent;
      ctx.shadowColor = v.accent;
      ctx.shadowBlur = 8;
      ctx.fillRect(4, -4, 6, 3);
      ctx.shadowBlur = 0;
      break;
    }

    case 'starlord_mask': {
      ctx.fillStyle = make3DGradient(ctx, -13, -16, 13, 14, '#64748B');
      ctx.beginPath();
      ctx.ellipse(1, -2, 13, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.shadowColor = '#EF4444';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(7, -4, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      break;
    }

    case 'rocket_ears': {
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.moveTo(-10, -11);
      ctx.lineTo(-14, -24);
      ctx.lineTo(-3, -14);
      ctx.moveTo(3, -14);
      ctx.lineTo(11, -24);
      ctx.lineTo(11, -11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(2, -6, 11, 5);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(8, -3.5, 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'groot_bark': {
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.moveTo(-13, -6);
      ctx.lineTo(-10, -24);
      ctx.lineTo(-3, -15);
      ctx.lineTo(4, -26);
      ctx.lineTo(11, -15);
      ctx.lineTo(13, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#84CC16';
      ctx.beginPath();
      ctx.arc(5, -24, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(7, -3, 2.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'wanda_tiara': {
      if (v.hair) {
        ctx.fillStyle = v.hair;
        ctx.beginPath();
        ctx.moveTo(-12, -8);
        ctx.quadraticCurveTo(-15, -18, 2, -18);
        ctx.lineTo(12, -10);
        ctx.lineTo(-10, 14);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(-2, -11);
      ctx.lineTo(6, -24);
      ctx.lineTo(13, -11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(5, -4, 4.5, 2.5);
      break;
    }

    default: {
      if (v.hair) {
        ctx.fillStyle = make3DGradient(ctx, -13, -19, 12, -2, v.hair);
        ctx.beginPath();
        ctx.arc(-1, -6, 13.5, Math.PI * 0.85, Math.PI * 2.12);
        ctx.fill();
        ctx.stroke();
      }
      // Sharp heroic brow + glowing or focused eye
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(4, -7, 8, 2);
      ctx.fillStyle = v.headStyle === 'storm_hair' || v.headStyle === 'phoenix_hair' ? '#FFFFFF' : '#0F172A';
      ctx.fillRect(6, -4, 4.5, 2.5);
      break;
    }
  }

  ctx.restore();
}

function drawDetailedWeapon(
  ctx: CanvasRenderingContext2D,
  char: CharacterDef,
  action: FighterRenderState['action'],
  handOffset: number,
  t: number
) {
  const v = char.visuals;
  const w = v.weaponStyle ?? 'none';
  if (w === 'none' || w === 'surfboard' || w === 'metal_arm') return;

  ctx.save();
  ctx.translate(0, handOffset);

  switch (w) {
    case 'shield': {
      const sGrad = ctx.createRadialGradient(2, -4, 3, 4, 0, 20);
      sGrad.addColorStop(0, '#FFFFFF');
      sGrad.addColorStop(0.28, v.suitPrimary);
      sGrad.addColorStop(0.65, '#F8FAFC');
      sGrad.addColorStop(1, v.suitSecondary);
      ctx.fillStyle = sGrad;
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(4, 0, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'hammer': {
      ctx.fillStyle = '#78350F';
      ctx.fillRect(-2.5, -6, 5, 24);
      const mGrad = make3DGradient(ctx, -11, 12, 12, 27, '#CBD5E1', '#38BDF8');
      ctx.fillStyle = mGrad;
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-11, 12, 23, 14, 3);
      ctx.fill();
      ctx.stroke();
      // Live crackling Asgardian lightning around Mjolnir
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 1.6;
      const j = Math.sin(t * 28) * 5;
      ctx.beginPath();
      ctx.moveTo(-10, 18);
      ctx.lineTo(-16, 14 + j);
      ctx.lineTo(-12, 26);
      ctx.stroke();
      break;
    }

    case 'claws': {
      ctx.strokeStyle = '#E2E8F0';
      ctx.shadowColor = v.glow;
      ctx.shadowBlur = 8;
      ctx.lineWidth = 2.4;
      for (const offset of [-4.5, 0, 4.5]) {
        ctx.beginPath();
        ctx.moveTo(offset, 0);
        ctx.lineTo(offset + 1, 21);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      break;
    }

    case 'sword': {
      const bladeGrad = ctx.createLinearGradient(-4, 0, 4, 42);
      bladeGrad.addColorStop(0, '#F8FAFC');
      bladeGrad.addColorStop(0.6, '#94A3B8');
      bladeGrad.addColorStop(1, v.glow);
      ctx.fillStyle = bladeGrad;
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-3.5, 2);
      ctx.lineTo(3.5, 2);
      ctx.lineTo(1.5, 42);
      ctx.lineTo(0, 47);
      ctx.lineTo(-1.5, 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Crossguard
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-7, 0, 14, 4);
      break;
    }

    case 'spear': {
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-2.5, -20, 5, 66);
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6, 44);
      ctx.lineTo(6, 44);
      ctx.lineTo(0, 62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'blasters': {
      ctx.fillStyle = make3DGradient(ctx, -5, 0, 18, 12, '#475569');
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-4, -1, 19, 10, 3);
      ctx.fill();
      ctx.stroke();
      if (action === 'attack' || action === 'skill') {
        ctx.fillStyle = v.glow;
        ctx.shadowColor = v.glow;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(17, 4, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      break;
    }

    case 'club': {
      ctx.fillStyle = '#92400E';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.fillRect(-3.5, 0, 7, 34);
      ctx.beginPath();
      ctx.arc(0, 35, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'batons': {
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-2.5, 0, 5, 24);
      ctx.fillStyle = v.glow;
      ctx.shadowColor = v.glow;
      ctx.shadowBlur = 10;
      ctx.fillRect(-2.5, 17, 5, 9);
      ctx.shadowBlur = 0;
      break;
    }

    case 'gauntlets': {
      ctx.fillStyle = v.accent;
      ctx.shadowColor = v.glow;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(2, 3, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      break;
    }

    case 'ring_blades': {
      ctx.strokeStyle = v.accent;
      ctx.shadowColor = v.glow;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.arc(3, 8, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      break;
    }
  }

  ctx.restore();
}

function drawStatusOverlays(
  ctx: CanvasRenderingContext2D,
  f: FighterRenderState,
  glow: string,
  t: number
) {
  if (f.statuses.has('rage')) {
    ctx.save();
    ctx.strokeStyle = '#EF4444';
    ctx.shadowColor = '#EF4444';
    ctx.shadowBlur = 18;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, -62, 52 + Math.sin(t * 15) * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (f.statuses.has('shield')) {
    ctx.save();
    ctx.strokeStyle = glow;
    ctx.fillStyle = `${glow}24`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -62, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  if (f.statuses.has('burn')) {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const fx = Math.sin(t * 14 + i * 1.8) * 18;
      const fy = -30 - ((t * 58 + i * 24) % 68);
      ctx.fillStyle = i % 2 === 0 ? '#F97316' : '#FEF08A';
      ctx.beginPath();
      ctx.arc(fx, fy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  if (f.statuses.has('slow')) {
    ctx.save();
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-26, -104, 52, 102);
    ctx.restore();
  }
  if (f.statuses.has('stun')) {
    ctx.save();
    ctx.fillStyle = '#FACC15';
    for (let i = 0; i < 3; i++) {
      const ang = t * 7 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * 24, -122 + Math.sin(ang) * 6, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  if (f.statuses.has('regen')) {
    ctx.save();
    ctx.fillStyle = '#4ADE80';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('+', Math.sin(t * 6) * 22, -50 - ((t * 42) % 55));
    ctx.restore();
  }
}
