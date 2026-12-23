import type { CharacterDef, StatusType } from '../types/game';
import { getHeroAssetUrl, getLoadedImage } from './assets';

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

// Helper for safe rounded rectangle path (works on ALL Safari/iOS WebView versions!)
function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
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
  const breatheY = f.onGround ? Math.sin(t * 4.5) * 3 : 0;
  const runBounce = isMoving && f.onGround ? Math.abs(Math.sin(t * 14)) * 7 : 0;

  const spriteW = 104 * scale;
  const spriteH = 140 * scale;

  ctx.save();
  try {
    ctx.translate(f.x, f.y);

    // 1. Realistic soft ground shadow
    const shadowGrad = ctx.createRadialGradient(0, 2, 4, 0, 2, spriteW * 0.56);
    shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
    shadowGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.35)');
    shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(0, 3, spriteW * 0.56, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Floor aura bounce light
    const floorGlow = ctx.createRadialGradient(0, 0, 4, 0, 0, spriteW * 0.72);
    floorGlow.addColorStop(
      0,
      f.action === 'skill' || f.action === 'ult' || f.statuses.has('rage')
        ? `${v.glow}AA`
        : `${v.glow}44`
    );
    floorGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = floorGlow;
    ctx.beginPath();
    ctx.ellipse(0, 2, spriteW * 0.72, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Clean Player Tag overhead (P1 / P2)
    const pColor = f.playerNum === 1 ? '#38BDF8' : '#FB923C';
    ctx.save();
    ctx.translate(0, -spriteH - 18 - runBounce + breatheY);
    ctx.fillStyle = pColor;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-7, -2);
    ctx.lineTo(7, -2);
    ctx.closePath();
    ctx.fill();
    ctx.font = '700 12px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
    ctx.lineWidth = 3;
    const tag = f.playerNum === 1 ? 'P1' : 'P2';
    ctx.strokeText(tag, 0, -6);
    ctx.fillText(tag, 0, -6);
    ctx.restore();

    // Phase transparency
    if (f.statuses.has('phase')) {
      ctx.globalAlpha = 0.42 + Math.sin(t * 22) * 0.14;
    }

    // 3. Dynamic Combat Motion Transform (Lunge, Tilt, Jump, Recoil, KO)
    ctx.save();
    let tilt = 0;
    let lungeX = 0;
    let stretchX = 1;
    let stretchY = 1;

    if (f.action === 'ko') {
      ctx.translate(0, -24);
      ctx.rotate(-f.facing * (Math.PI / 2.15));
    } else {
      if (f.action === 'hit') {
        tilt = -f.facing * 0.22;
        lungeX = -f.facing * 10;
      } else if (f.action === 'attack') {
        tilt = f.facing * 0.16;
        lungeX = f.facing * 18;
        stretchX = 1.07;
        stretchY = 0.96;
      } else if (f.action === 'skill' || f.action === 'ult') {
        tilt = f.facing * 0.1;
        lungeX = f.facing * 12;
        stretchX = 1.06;
        stretchY = 1.05;
      } else if (isMoving) {
        tilt = f.facing * 0.12;
      } else if (!f.onGround) {
        tilt = f.facing * (f.vy < 0 ? -0.06 : 0.08);
      }

      ctx.translate(lungeX, -runBounce + breatheY);
      ctx.rotate(tilt);
      ctx.scale(stretchX, stretchY);
    }

    // Flying propulsion energy beneath hero
    if (!f.onGround && char.canFly) {
      const plume = ctx.createRadialGradient(0, -4, 4, 0, 8, 48);
      plume.addColorStop(0, '#FFFFFF');
      plume.addColorStop(0.4, v.glow);
      plume.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = plume;
      ctx.beginPath();
      ctx.arc(0, 2, 48, 0, Math.PI * 2);
      ctx.fill();
    }

    // Energy back-glow halo during skill / ult / rage
    if (f.action === 'skill' || f.action === 'ult' || f.statuses.has('rage')) {
      const aura = ctx.createRadialGradient(0, -spriteH * 0.5, 10, 0, -spriteH * 0.5, spriteH * 0.72);
      aura.addColorStop(0, f.statuses.has('rage') ? '#EF4444AA' : `${v.glow}AA`);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -spriteH * 0.5, spriteH * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. HD Realistic Hero Artwork Framed as Sleek Rim-Lit Combat Figure
    const x0 = -spriteW / 2;
    const y0 = -spriteH;
    const heroImg = getLoadedImage(getHeroAssetUrl(char.id));

    ctx.save();
    // Outer dramatic rim shadow
    ctx.shadowColor = f.hitFlash > 0 ? '#FFFFFF' : v.glow;
    ctx.shadowBlur = f.action === 'ult' || f.action === 'skill' ? 28 : 14;
    traceRoundedRect(ctx, x0, y0, spriteW, spriteH, 16);
    ctx.fillStyle = '#090D16';
    ctx.fill();
    ctx.shadowBlur = 0;

    // Clip to heroic rounded combat silhouette
    traceRoundedRect(ctx, x0, y0, spriteW, spriteH, 16);
    ctx.clip();

    if (heroImg) {
      ctx.save();
      // Flip horizontally when facing left so hero always looks toward opponent!
      if (f.facing === -1) {
        ctx.scale(-1, 1);
      }
      ctx.drawImage(heroImg, -spriteW / 2, y0, spriteW, spriteH);
      ctx.restore();
    } else {
      // High-contrast dark metallic fallback while WebP streams in (<150ms)
      const fb = ctx.createLinearGradient(x0, y0, x0 + spriteW, y0 + spriteH);
      fb.addColorStop(0, v.suitPrimary);
      fb.addColorStop(1, '#090D16');
      ctx.fillStyle = fb;
      ctx.fillRect(x0, y0, spriteW, spriteH);
    }

    // Bottom-up grounding vignette so fighter blends naturally into arena floor lighting
    const groundFade = ctx.createLinearGradient(0, y0 + spriteH * 0.65, 0, y0 + spriteH);
    groundFade.addColorStop(0, 'rgba(0,0,0,0)');
    groundFade.addColorStop(1, 'rgba(2, 6, 23, 0.55)');
    ctx.fillStyle = groundFade;
    ctx.fillRect(x0, y0 + spriteH * 0.65, spriteW, spriteH * 0.35);

    // Hit-flash white impact overlay
    if (f.hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.75, f.hitFlash * 4.5)})`;
      ctx.fillRect(x0, y0, spriteW, spriteH);
    }
    ctx.restore();

    // Sharp glowing metallic rim border (player color + hero power color)
    const rimGrad = ctx.createLinearGradient(x0, y0, x0 + spriteW, y0 + spriteH);
    rimGrad.addColorStop(0, pColor);
    rimGrad.addColorStop(0.5, v.glow);
    rimGrad.addColorStop(1, '#F8FAFC');
    traceRoundedRect(ctx, x0, y0, spriteW, spriteH, 16);
    ctx.strokeStyle = f.hitFlash > 0 ? '#FFFFFF' : rimGrad;
    ctx.lineWidth = f.action === 'ult' ? 4 : 2.6;
    ctx.stroke();

    // 5. Dynamic Attack Slash Arc VFX in front of hero
    if (f.action === 'attack') {
      ctx.save();
      ctx.strokeStyle = char.meleeStyle.color;
      ctx.shadowColor = char.meleeStyle.color;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(
        f.facing * (spriteW * 0.42),
        -spriteH * 0.52,
        spriteW * 0.52,
        f.facing === 1 ? -0.9 : Math.PI - 0.9,
        f.facing === 1 ? 0.9 : Math.PI + 0.9
      );
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore(); // end dynamic combat motion transform

    // 6. Blocking Energy Shield Arc
    if (f.blocking) {
      ctx.save();
      ctx.strokeStyle = '#38BDF8';
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(
        f.facing * (spriteW * 0.32),
        -spriteH * 0.52,
        spriteH * 0.44,
        f.facing === 1 ? -Math.PI * 0.42 : Math.PI * 0.58,
        f.facing === 1 ? Math.PI * 0.42 : Math.PI * 1.42
      );
      ctx.stroke();
      ctx.restore();
    }

    // 7. Active Status VFX (Shield, Burn, Slow, Stun, Regen)
    if (f.statuses.has('shield')) {
      ctx.save();
      ctx.strokeStyle = v.glow;
      ctx.fillStyle = `${v.glow}22`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -spriteH * 0.5, spriteH * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    if (f.statuses.has('burn')) {
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const fx = Math.sin(t * 14 + i * 1.7) * (spriteW * 0.38);
        const fy = -24 - ((t * 72 + i * 28) % (spriteH * 0.85));
        ctx.fillStyle = i % 2 === 0 ? '#F97316' : '#FEF08A';
        ctx.beginPath();
        ctx.arc(fx, fy, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (f.statuses.has('slow')) {
      ctx.save();
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 3;
      traceRoundedRect(ctx, -spriteW / 2 - 4, -spriteH - 4, spriteW + 8, spriteH + 8, 18);
      ctx.stroke();
      ctx.restore();
    }
    if (f.statuses.has('stun')) {
      ctx.save();
      ctx.fillStyle = '#FACC15';
      for (let i = 0; i < 3; i++) {
        const ang = t * 7 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 28, -spriteH - 10 + Math.sin(ang) * 7, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (f.statuses.has('regen')) {
      ctx.save();
      ctx.fillStyle = '#4ADE80';
      ctx.font = '800 18px "Outfit", sans-serif';
      ctx.fillText('+', Math.sin(t * 6) * 28, -45 - ((t * 48) % 75));
      ctx.restore();
    }
  } finally {
    ctx.restore(); // GUARANTEED balanced save/restore — transform leak is impossible!
  }
}
