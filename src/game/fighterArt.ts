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

export function drawFighter(
  ctx: CanvasRenderingContext2D,
  char: CharacterDef,
  f: FighterRenderState
) {
  const v = char.visuals;
  const scale = v.scale ?? 1;
  const t = f.animTime;
  const isMoving = Math.abs(f.vx) > 25;
  const runCycle = isMoving && f.onGround ? Math.sin(t * 14) : 0;
  const breathe = Math.sin(t * 4) * 2;

  ctx.save();
  ctx.translate(f.x, f.y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 32 * scale, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Player indicator triangle overhead
  const pColor = f.playerNum === 1 ? '#00D2FF' : '#FF9F1C';
  ctx.save();
  ctx.translate(0, -112 * scale - breathe);
  ctx.fillStyle = pColor;
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.lineTo(-9, -4);
  ctx.lineTo(9, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.font = 'bold 12px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(f.playerNum === 1 ? 'P1' : 'P2', 0, -9);
  ctx.restore();

  // Phase / invisibility alpha
  if (f.statuses.has('phase')) {
    ctx.globalAlpha = 0.42 + Math.sin(t * 25) * 0.15;
  }

  // Flip according to facing direction
  ctx.scale(f.facing * scale, scale);

  // KO rotation
  if (f.action === 'ko') {
    ctx.translate(0, -18);
    ctx.rotate(-Math.PI / 2.2);
  } else if (f.action === 'hit') {
    ctx.rotate(-0.18);
  } else if (f.action === 'attack' || f.action === 'skill') {
    ctx.rotate(0.1);
  }

  // Flying aura / surfboard underneath
  if (!f.onGround && char.canFly) {
    ctx.save();
    const aura = ctx.createRadialGradient(0, -10, 4, 0, -10, 38);
    aura.addColorStop(0, v.glow);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -10, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Silver Surfer surfboard
  if (v.weaponStyle === 'surfboard') {
    ctx.save();
    ctx.fillStyle = '#E2E8F0';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, -4, 42, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Rage aura
  if (f.statuses.has('rage')) {
    ctx.save();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.arc(0, -48, 46 + Math.sin(t * 15) * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Cape (behind body)
  if (v.cape) {
    const capeWave = Math.sin(t * 8) * 8 + (isMoving ? 14 : 0);
    ctx.save();
    ctx.fillStyle = v.cape;
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-12, -74 + breathe);
    ctx.lineTo(-34 - capeWave, -14);
    ctx.lineTo(-8 - capeWave * 0.4, -10);
    ctx.lineTo(8, -72 + breathe);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Legs
  const leftLegRot = runCycle * 0.45;
  const rightLegRot = -runCycle * 0.45;

  drawLimb(ctx, -8, -34, leftLegRot, 12, 34, v.suitSecondary, '#020617');
  drawLimb(ctx, 8, -34, rightLegRot, 12, 34, v.suitPrimary, '#020617');

  // Back arm
  const backArmRot =
    f.action === 'attack' ? -0.9 : f.blocking ? -1.1 : -runCycle * 0.45;
  drawLimb(
    ctx,
    -13,
    -68 + breathe,
    backArmRot,
    10,
    30,
    v.weaponStyle === 'metal_arm' ? '#CBD5E1' : v.suitPrimary,
    '#020617'
  );

  // Torso
  ctx.save();
  ctx.fillStyle = f.hitFlash > 0 ? '#FFFFFF' : v.suitPrimary;
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(-18, -76 + breathe, 36, 44, 8);
  ctx.fill();
  ctx.stroke();

  // Suit secondary chest stripes / vest / belt
  ctx.fillStyle = v.suitSecondary;
  ctx.fillRect(-16, -42 + breathe, 32, 8);

  // Chest Emblem
  if (v.emblem === 'ARC') {
    ctx.fillStyle = '#38BDF8';
    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(2, -59 + breathe, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (v.emblem === 'STAR') {
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★', 2, -54 + breathe);
  } else if (v.emblem === '4') {
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(2, -58 + breathe, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0284C7';
    ctx.font = 'bold 13px "Anton", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('4', 2, -53 + breathe);
  } else if (v.emblem === 'X') {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-5, -65 + breathe);
    ctx.lineTo(9, -51 + breathe);
    ctx.moveTo(9, -65 + breathe);
    ctx.lineTo(-5, -51 + breathe);
    ctx.stroke();
  } else if (v.emblem === 'S' || v.emblem === 'EYE' || v.emblem === 'SPIDER' || v.emblem === 'PHOENIX') {
    ctx.fillStyle = v.accent;
    ctx.beginPath();
    ctx.arc(2, -58 + breathe, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Head
  drawHead(ctx, char, breathe, t, f.hitFlash > 0);

  // Front arm + Weapon
  let frontArmRot = runCycle * 0.45;
  if (f.action === 'attack') frontArmRot = -1.45;
  else if (f.action === 'skill' || f.action === 'ult') frontArmRot = -1.65;
  else if (f.blocking) frontArmRot = -1.2;

  ctx.save();
  ctx.translate(12, -68 + breathe);
  ctx.rotate(frontArmRot);
  ctx.fillStyle = f.hitFlash > 0 ? '#FFFFFF' : v.suitPrimary;
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-5, 0, 11, 30, 5);
  ctx.fill();
  ctx.stroke();

  // Draw equipped weapon at hand end (0, 28)
  drawWeapon(ctx, char, f.action);
  ctx.restore();

  // Blocking Guard Arc
  if (f.blocking) {
    ctx.save();
    ctx.strokeStyle = v.glow;
    ctx.lineWidth = 5;
    ctx.shadowColor = v.glow;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(16, -55, 36, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.restore();
  }

  // Active Status Overlays
  if (f.statuses.has('shield')) {
    ctx.save();
    ctx.strokeStyle = v.glow;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -52, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  if (f.statuses.has('burn')) {
    ctx.save();
    ctx.fillStyle = '#F97316';
    for (let i = 0; i < 3; i++) {
      const fx = Math.sin(t * 14 + i * 2) * 16;
      const fy = -35 - ((t * 50 + i * 24) % 52);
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
    ctx.strokeRect(-22, -84, 44, 84);
    ctx.restore();
  }
  if (f.statuses.has('stun')) {
    ctx.save();
    ctx.fillStyle = '#FACC15';
    for (let i = 0; i < 3; i++) {
      const ang = t * 7 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(ang) * 22;
      const sy = -104 + Math.sin(ang) * 6;
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  if (f.statuses.has('regen')) {
    ctx.save();
    ctx.fillStyle = '#4ADE80';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('+', Math.sin(t * 6) * 20, -45 - ((t * 35) % 45));
    ctx.restore();
  }

  ctx.restore();
}

function drawLimb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  w: number,
  h: number,
  fill: string,
  stroke: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-w / 2, 0, w, h, w / 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawHead(
  ctx: CanvasRenderingContext2D,
  char: CharacterDef,
  breathe: number,
  t: number,
  hitFlash: boolean
) {
  const v = char.visuals;
  const hy = -90 + breathe;

  ctx.save();
  ctx.translate(0, hy);

  // Flame head for Human Torch
  if (v.headStyle === 'torch_flame') {
    const flicker = Math.sin(t * 20) * 4;
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(-15, 0);
    ctx.lineTo(-10, -26 - flicker);
    ctx.lineTo(0, -18);
    ctx.lineTo(8, -28 + flicker);
    ctx.lineTo(15, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Base head circle
  ctx.fillStyle = hitFlash ? '#FFFFFF' : v.skin;
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Headgear / Masks / Hair details
  switch (v.headStyle) {
    case 'iron_helmet':
      ctx.fillStyle = '#B91C1C';
      ctx.beginPath();
      ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-3, -10, 15, 18);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(3, -4, 8, 3.5);
      break;
    case 'cap_helmet':
    case 'red_guardian_helm':
    case 'usagent_helm':
      ctx.fillStyle = v.suitPrimary;
      ctx.beginPath();
      ctx.arc(0, -2, 15.5, Math.PI, Math.PI * 2);
      ctx.lineTo(15, 3);
      ctx.lineTo(-15, 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(4, -3, 6, 3);
      break;
    case 'spider_mask':
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(2, -4);
      ctx.lineTo(13, -7);
      ctx.lineTo(11, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'wolverine_cowl':
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, -2, 15.5, Math.PI * 0.9, Math.PI * 2.1);
      ctx.fill();
      // Iconic black wing fins
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(2, -8);
      ctx.lineTo(16, -20);
      ctx.lineTo(10, -2);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-4, -8);
      ctx.lineTo(-16, -19);
      ctx.lineTo(-10, -2);
      ctx.closePath();
      ctx.fill();
      break;
    case 'cyclops_visor':
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.arc(0, -4, 15.5, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.shadowColor = '#EF4444';
      ctx.shadowBlur = 10;
      ctx.fillRect(0, -5, 16, 6);
      ctx.shadowBlur = 0;
      break;
    case 'magneto_helm':
      ctx.fillStyle = '#991B1B';
      ctx.beginPath();
      ctx.arc(0, -2, 16, Math.PI * 0.8, Math.PI * 2.2);
      ctx.fill();
      ctx.strokeStyle = '#6B21A8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      break;
    case 'panther_mask':
    case 'killmonger_mask':
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
      ctx.fill();
      // Panther ears
      ctx.beginPath();
      ctx.moveTo(-9, -11);
      ctx.lineTo(-11, -22);
      ctx.lineTo(-2, -14);
      ctx.moveTo(3, -14);
      ctx.lineTo(10, -22);
      ctx.lineTo(11, -10);
      ctx.fill();
      ctx.fillStyle = v.accent;
      ctx.fillRect(3, -4, 8, 3);
      break;
    case 'rocket_ears':
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.moveTo(-10, -10);
      ctx.lineTo(-13, -23);
      ctx.lineTo(-3, -13);
      ctx.moveTo(3, -13);
      ctx.lineTo(11, -23);
      ctx.lineTo(11, -10);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(1, -5, 12, 5);
      break;
    case 'groot_bark':
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.moveTo(-14, -6);
      ctx.lineTo(-10, -22);
      ctx.lineTo(-2, -15);
      ctx.lineTo(5, -24);
      ctx.lineTo(12, -14);
      ctx.lineTo(14, -4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#84CC16';
      ctx.beginPath();
      ctx.arc(5, -22, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'doom_hood':
    case 'ghost_hood':
      ctx.fillStyle = v.headStyle === 'doom_hood' ? '#166534' : '#E2E8F0';
      ctx.beginPath();
      ctx.arc(0, -1, 17, Math.PI * 0.75, Math.PI * 2.25);
      ctx.fill();
      ctx.fillStyle = v.headStyle === 'doom_hood' ? '#94A3B8' : '#1E293B';
      ctx.fillRect(0, -7, 13, 14);
      ctx.fillStyle = v.accent;
      ctx.fillRect(4, -3, 6, 3);
      break;
    case 'starlord_mask':
      ctx.fillStyle = '#64748B';
      ctx.beginPath();
      ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(7, -3, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'wanda_tiara':
      if (v.hair) {
        ctx.fillStyle = v.hair;
        ctx.beginPath();
        ctx.arc(-2, -3, 16, Math.PI * 0.7, Math.PI * 2.1);
        ctx.fill();
      }
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(-4, -10);
      ctx.lineTo(4, -22);
      ctx.lineTo(12, -10);
      ctx.closePath();
      ctx.fill();
      break;
    default:
      if (v.hair) {
        ctx.fillStyle = v.hair;
        ctx.beginPath();
        ctx.arc(-1, -4, 15.5, Math.PI * 0.9, Math.PI * 2.15);
        ctx.fill();
      }
      // Eye
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(7, -2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
  }

  ctx.restore();
}

function drawWeapon(
  ctx: CanvasRenderingContext2D,
  char: CharacterDef,
  action: FighterRenderState['action']
) {
  const v = char.visuals;
  const w = v.weaponStyle ?? 'none';
  if (w === 'none' || w === 'surfboard' || w === 'metal_arm') return;

  ctx.save();
  ctx.translate(0, 28);

  switch (w) {
    case 'shield':
      ctx.fillStyle = v.suitSecondary;
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(4, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(4, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'hammer':
      ctx.fillStyle = '#78350F';
      ctx.fillRect(-2, -6, 5, 22);
      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.fillRect(-9, 12, 20, 13);
      ctx.strokeRect(-9, 12, 20, 13);
      break;
    case 'claws':
      ctx.strokeStyle = v.glow;
      ctx.lineWidth = 2.5;
      for (const offset of [-4, 0, 4]) {
        ctx.beginPath();
        ctx.moveTo(offset, 0);
        ctx.lineTo(offset, 18);
        ctx.stroke();
      }
      break;
    case 'sword':
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = v.glow;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-3, 2);
      ctx.lineTo(3, 2);
      ctx.lineTo(1, 36);
      ctx.lineTo(-1, 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'spear':
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-2, -16, 4, 58);
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(-6, 40);
      ctx.lineTo(6, 40);
      ctx.lineTo(0, 54);
      ctx.closePath();
      ctx.fill();
      break;
    case 'blasters':
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.fillRect(-4, 0, 16, 10);
      ctx.strokeRect(-4, 0, 16, 10);
      if (action === 'attack' || action === 'skill') {
        ctx.fillStyle = v.glow;
        ctx.beginPath();
        ctx.arc(15, 5, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'club':
      ctx.fillStyle = '#92400E';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.fillRect(-3, 0, 6, 32);
      ctx.beginPath();
      ctx.arc(0, 32, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'batons':
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-2, 0, 5, 22);
      ctx.fillStyle = v.glow;
      ctx.fillRect(-2, 16, 5, 8);
      break;
    case 'gauntlets':
      ctx.fillStyle = v.accent;
      ctx.shadowColor = v.glow;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(2, 4, 8, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'ring_blades':
      ctx.strokeStyle = v.accent;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(3, 8, 11, 0, Math.PI * 2);
      ctx.stroke();
      break;
  }

  ctx.restore();
}
