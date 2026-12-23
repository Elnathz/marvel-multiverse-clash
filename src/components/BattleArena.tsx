import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Pause,
  Play,
  RotateCcw,
  Users,
  Map,
  Gamepad2,
  HelpCircle,
  Shield,
  ArrowUp,
  ArrowLeft,
  ArrowRight,
  Flame,
  Swords,
} from 'lucide-react';
import type { BattleHudState, CharacterDef, GameMode, StageDef } from '../types/game';
import { FightingEngine, type ControlAction } from '../game/engine';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../game/stageRenderer';
import { sound } from '../game/sound';
import { CharacterPortrait } from './CharacterPortrait';

interface Props {
  mode: GameMode;
  p1: CharacterDef;
  p2: CharacterDef;
  stage: StageDef;
  onChangeStage: () => void;
  onChangeFighters: () => void;
}

function detectTouchDefault(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    window.innerWidth <= 900
  );
}

export const BattleArena: React.FC<Props> = ({
  mode,
  p1,
  p2,
  stage,
  onChangeStage,
  onChangeFighters,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FightingEngine | null>(null);

  const [muted, setMuted] = useState(sound.muted);
  const [paused, setPaused] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(detectTouchDefault);

  const [hud, setHud] = useState<BattleHudState>({
    p1: {
      hp: p1.stats.hp,
      maxHp: p1.stats.hp,
      energy: 20,
      skill1Cd: 0,
      skill1MaxCd: p1.skill1.cooldown,
      skill2Cd: 0,
      skill2MaxCd: p1.skill2.cooldown,
      combo: 0,
      blocking: false,
      statuses: [],
      roundsWon: 0,
    },
    p2: {
      hp: p2.stats.hp,
      maxHp: p2.stats.hp,
      energy: 20,
      skill1Cd: 0,
      skill1MaxCd: p2.skill1.cooldown,
      skill2Cd: 0,
      skill2MaxCd: p2.skill2.cooldown,
      combo: 0,
      blocking: false,
      statuses: [],
      roundsWon: 0,
    },
    timer: 99,
    round: 1,
    bannerText: 'ROUND 1',
    bannerSubtext: `${stage.code} — ${stage.name.toUpperCase()}`,
    ultCutIn: null,
    matchWinner: null,
    stageAlert: null,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new FightingEngine(canvas, p1, p2, stage, mode, (nextHud) => {
      setHud(nextHud);
    });
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [p1, p2, stage, mode]);

  useEffect(() => {
    engineRef.current?.setPaused(paused || showHelp);
  }, [paused, showHelp]);

  const toggleMute = () => {
    sound.muted = !sound.muted;
    setMuted(sound.muted);
  };

  const handleRematch = () => {
    sound.play('bell');
    setPaused(false);
    engineRef.current?.initMatch();
  };

  const bindTouch = (player: 1 | 2, action: ControlAction) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      engineRef.current?.setVirtualInput(player, action, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      engineRef.current?.setVirtualInput(player, action, false);
    },
    onPointerCancel: (e: React.PointerEvent) => {
      e.preventDefault();
      engineRef.current?.setVirtualInput(player, action, false);
    },
  });

  const p1HpPct = Math.max(0, Math.min(100, (hud.p1.hp / hud.p1.maxHp) * 100));
  const p2HpPct = Math.max(0, Math.min(100, (hud.p2.hp / hud.p2.maxHp) * 100));

  return (
    <div className="battle-root">
      {/* Main Canvas & Overlay Area */}
      <div className="battle-stage-wrap">
        <canvas
          ref={canvasRef}
          width={ARENA_WIDTH}
          height={ARENA_HEIGHT}
          className="battle-canvas"
        />

        {/* Arcade Top HUD */}
        <div className="hud-overlay">
          {/* Player 1 HUD */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    background: '#00D2FF',
                    color: '#020617',
                    fontWeight: 900,
                    fontSize: '0.68rem',
                    padding: '1px 5px',
                    borderRadius: 4,
                  }}
                >
                  P1
                </span>
                <span
                  className="font-display"
                  style={{
                    fontSize: 'clamp(0.85rem, 2.2vw, 1.25rem)',
                    textShadow: '2px 2px 0 #020617',
                  }}
                >
                  {p1.name}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                {[0, 1].map((i) => (
                  <span
                    key={i}
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: '50%',
                      border: '2px solid #020617',
                      background: hud.p1.roundsWon > i ? '#FACC15' : '#1E293B',
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="hud-bar-shell">
              <div
                className="hud-bar-fill"
                style={{
                  width: `${p1HpPct}%`,
                  background:
                    p1HpPct > 35
                      ? 'linear-gradient(90deg, #0284C7, #00D2FF)'
                      : 'linear-gradient(90deg, #991B1B, #EF4444)',
                }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div
                className={`ult-bar-shell ${hud.p1.energy >= 100 ? 'ult-ready-pulse' : ''}`}
              >
                <div
                  className="hud-bar-fill"
                  style={{
                    width: `${hud.p1.energy}%`,
                    background:
                      hud.p1.energy >= 100
                        ? 'linear-gradient(90deg, #F59E0B, #FEF08A)'
                        : 'linear-gradient(90deg, #7E22CE, #A855F7)',
                  }}
                />
              </div>
              <span
                className="font-tech"
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  color: hud.p1.energy >= 100 ? '#FACC15' : '#CBD5E1',
                  textShadow: '1px 1px 0 #020617',
                }}
              >
                {hud.p1.energy >= 100 ? 'ULT READY [R]' : `${hud.p1.energy}%`}
              </span>
            </div>

            {/* Skill cooldown chips */}
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 2 }}>
              <CooldownChip label="G" name={p1.skill1.name} cd={hud.p1.skill1Cd} color="#38BDF8" />
              <CooldownChip label="H" name={p1.skill2.name} cd={hud.p1.skill2Cd} color="#A855F7" />
              {hud.p1.combo >= 2 && (
                <span
                  className="font-comic"
                  style={{
                    color: '#FACC15',
                    fontSize: '0.95rem',
                    textShadow: '2px 2px 0 #020617',
                  }}
                >
                  {hud.p1.combo} HIT COMBO!
                </span>
              )}
            </div>
          </div>

          {/* Center Timer + Utility Buttons */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <div
              style={{
                background: '#090D18E8',
                border: '2px solid #FACC15',
                borderRadius: 8,
                padding: '2px 12px',
                textAlign: 'center',
                boxShadow: '0 3px 0 #020617',
              }}
            >
              <div
                className="font-display"
                style={{
                  fontSize: 'clamp(1.25rem, 3vw, 1.85rem)',
                  lineHeight: 1.05,
                  color: hud.timer <= 15 ? '#EF4444' : '#F8FAFC',
                }}
              >
                {hud.timer}
              </div>
              <div style={{ fontSize: '0.58rem', color: '#94A3B8', fontWeight: 800 }}>
                R{hud.round} &bull; {stage.code}
              </div>
            </div>

            {/* Interactive toolbar (pointer-events auto) */}
            <div style={{ display: 'flex', gap: 4, pointerEvents: 'auto' }}>
              <IconMiniBtn
                title="Touch Gamepad"
                active={showTouchControls}
                onClick={() => setShowTouchControls((v) => !v)}
              >
                <Gamepad2 size={14} />
              </IconMiniBtn>
              <IconMiniBtn title="Audio" onClick={toggleMute}>
                {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </IconMiniBtn>
              <IconMiniBtn title="Kontrol" onClick={() => setShowHelp(true)}>
                <HelpCircle size={14} />
              </IconMiniBtn>
              <IconMiniBtn title="Pause" onClick={() => setPaused((p) => !p)}>
                {paused ? <Play size={14} /> : <Pause size={14} />}
              </IconMiniBtn>
            </div>
          </div>

          {/* Player 2 HUD */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3 }}>
            <div
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                {[0, 1].map((i) => (
                  <span
                    key={i}
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: '50%',
                      border: '2px solid #020617',
                      background: hud.p2.roundsWon > i ? '#FACC15' : '#1E293B',
                    }}
                  />
                ))}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  className="font-display"
                  style={{
                    fontSize: 'clamp(0.85rem, 2.2vw, 1.25rem)',
                    textShadow: '2px 2px 0 #020617',
                  }}
                >
                  {p2.name}
                </span>
                <span
                  style={{
                    background: '#FF9F1C',
                    color: '#020617',
                    fontWeight: 900,
                    fontSize: '0.68rem',
                    padding: '1px 5px',
                    borderRadius: 4,
                  }}
                >
                  {mode === 'ai' ? 'AI' : 'P2'}
                </span>
              </div>
            </div>

            <div className="hud-bar-shell" style={{ transform: 'skewX(12deg)' }}>
              <div
                className="hud-bar-fill"
                style={{
                  width: `${p2HpPct}%`,
                  marginLeft: 'auto',
                  background:
                    p2HpPct > 35
                      ? 'linear-gradient(270deg, #EA580C, #FF9F1C)'
                      : 'linear-gradient(270deg, #991B1B, #EF4444)',
                }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, width: '100%' }}>
              <span
                className="font-tech"
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  color: hud.p2.energy >= 100 ? '#FACC15' : '#CBD5E1',
                  textShadow: '1px 1px 0 #020617',
                }}
              >
                {hud.p2.energy >= 100 ? 'ULT READY [U]' : `${hud.p2.energy}%`}
              </span>
              <div
                className={`ult-bar-shell ${hud.p2.energy >= 100 ? 'ult-ready-pulse' : ''}`}
                style={{ transform: 'skewX(12deg)' }}
              >
                <div
                  className="hud-bar-fill"
                  style={{
                    width: `${hud.p2.energy}%`,
                    marginLeft: 'auto',
                    background:
                      hud.p2.energy >= 100
                        ? 'linear-gradient(270deg, #F59E0B, #FEF08A)'
                        : 'linear-gradient(270deg, #7E22CE, #A855F7)',
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', justifyContent: 'flex-end', marginTop: 2 }}>
              {hud.p2.combo >= 2 && (
                <span
                  className="font-comic"
                  style={{
                    color: '#FACC15',
                    fontSize: '0.95rem',
                    textShadow: '2px 2px 0 #020617',
                  }}
                >
                  {hud.p2.combo} HIT COMBO!
                </span>
              )}
              <CooldownChip label="K" name={p2.skill1.name} cd={hud.p2.skill1Cd} color="#38BDF8" />
              <CooldownChip label="L" name={p2.skill2.name} cd={hud.p2.skill2Cd} color="#A855F7" />
            </div>
          </div>
        </div>

        {/* Stage Gimmick Alert */}
        {hud.stageAlert && (
          <div
            style={{
              position: 'absolute',
              top: 96,
              left: '50%',
              transform: 'translateX(-50%)',
              background: '#090D18EB',
              border: '2px solid #FACC15',
              color: '#FEF08A',
              padding: '5px 14px',
              borderRadius: 999,
              fontFamily: 'var(--font-tech)',
              fontWeight: 700,
              fontSize: '0.76rem',
              zIndex: 12,
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            {hud.stageAlert}
          </div>
        )}

        {/* Ultimate Cut-In Comic Splash */}
        {hud.ultCutIn && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(2, 6, 23, 0.72)',
              zIndex: 18,
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                width: '100%',
                padding: '18px 24px',
                background: `linear-gradient(90deg, #020617, ${hud.ultCutIn.color}CC, #020617)`,
                borderTop: '4px solid #FACC15',
                borderBottom: '4px solid #FACC15',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 18,
              }}
            >
              <CharacterPortrait
                character={hud.ultCutIn.player === 1 ? p1 : p2}
                size={84}
              />
              <div>
                <div
                  className="font-tech"
                  style={{ fontSize: '0.85rem', fontWeight: 800, color: '#FEF08A' }}
                >
                  PLAYER {hud.ultCutIn.player} ULTIMATE UNLEASHED!
                </div>
                <div
                  className="font-comic"
                  style={{
                    fontSize: 'clamp(2rem, 5vw, 3.4rem)',
                    lineHeight: 1,
                    color: '#FFFFFF',
                    textShadow: '3px 3px 0 #020617',
                  }}
                >
                  {hud.ultCutIn.ultName.toUpperCase()}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Round / KO Banner */}
        {hud.bannerText && !hud.matchWinner && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
              zIndex: 15,
            }}
          >
            <div
              className="font-comic"
              style={{
                fontSize: 'clamp(3rem, 9vw, 5.8rem)',
                color: '#FACC15',
                textShadow: '4px 4px 0 #E62429, 8px 8px 0 #020617',
                lineHeight: 1,
              }}
            >
              {hud.bannerText}
            </div>
            {hud.bannerSubtext && (
              <div
                className="font-tech"
                style={{
                  marginTop: 8,
                  background: '#020617D9',
                  border: '1.5px solid #FACC15',
                  padding: '4px 16px',
                  borderRadius: 6,
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  color: '#F8FAFC',
                }}
              >
                {hud.bannerSubtext}
              </div>
            )}
          </div>
        )}

        {/* Match Winner Modal */}
        {hud.matchWinner && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(2, 6, 23, 0.82)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
              zIndex: 25,
            }}
          >
            <div
              className="comic-card"
              style={{
                maxWidth: 460,
                width: '100%',
                borderRadius: 14,
                padding: 24,
                textAlign: 'center',
                borderColor: '#FACC15',
              }}
            >
              <div
                style={{
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  color: hud.matchWinner === 1 ? '#00D2FF' : '#FF9F1C',
                  letterSpacing: '0.1em',
                }}
              >
                {hud.matchWinner === 1
                  ? 'PLAYER 1 CHAMPION'
                  : mode === 'ai'
                    ? 'AI OPPONENT WINS'
                    : 'PLAYER 2 CHAMPION'}
              </div>
              <div
                className="font-comic"
                style={{
                  fontSize: '2.8rem',
                  color: '#FACC15',
                  textShadow: '3px 3px 0 #E62429',
                  margin: '4px 0 12px',
                }}
              >
                {(hud.matchWinner === 1 ? p1.name : p2.name).toUpperCase()} WINS!
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}>
                <CharacterPortrait
                  character={hud.matchWinner === 1 ? p1 : p2}
                  size={104}
                />
              </div>

              <div style={{ display: 'grid', gap: 10 }}>
                <button
                  type="button"
                  className="comic-btn btn-primary"
                  style={{ padding: '12px 18px', borderRadius: 8 }}
                  onClick={handleRematch}
                >
                  <RotateCcw size={17} /> REMATCH
                </button>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button
                    type="button"
                    className="comic-btn btn-secondary"
                    style={{ padding: '10px 12px', borderRadius: 8, fontSize: '0.82rem' }}
                    onClick={onChangeStage}
                  >
                    <Map size={15} /> GANTI EARTH
                  </button>
                  <button
                    type="button"
                    className="comic-btn btn-secondary"
                    style={{ padding: '10px 12px', borderRadius: 8, fontSize: '0.82rem' }}
                    onClick={onChangeFighters}
                  >
                    <Users size={15} /> KARAKTER
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Pause / Help Modal */}
        {(paused || showHelp) && !hud.matchWinner && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(2, 6, 23, 0.84)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
              zIndex: 25,
            }}
          >
            <div
              className="comic-card"
              style={{ maxWidth: 500, width: '100%', borderRadius: 12, padding: 20 }}
            >
              <div className="font-display" style={{ fontSize: '1.6rem', marginBottom: 10 }}>
                {showHelp ? 'PANDUAN KONTROL' : 'GAME DIJEDA'}
              </div>

              <div style={{ display: 'grid', gap: 8, fontSize: '0.8rem', color: '#CBD5E1', marginBottom: 16 }}>
                <div className="skill-box">
                  <strong style={{ color: '#00D2FF' }}>PLAYER 1 ({p1.name}):</strong>{' '}
                  <code>W A S D</code> Gerak / Lompat / Block &bull; <code>F</code> Attack &bull;{' '}
                  <code>G</code> {p1.skill1.name} &bull; <code>H</code> {p1.skill2.name} &bull;{' '}
                  <code>R</code> {p1.ultimate.name}
                </div>
                <div className="skill-box">
                  <strong style={{ color: '#FF9F1C' }}>PLAYER 2 ({p2.name}):</strong>{' '}
                  <code>Panah</code> Gerak / Lompat / Block &bull; <code>J / Num1</code> Attack &bull;{' '}
                  <code>K / Num2</code> {p2.skill1.name} &bull; <code>L / Num3</code> {p2.skill2.name}{' '}
                  &bull; <code>U / Num0</code> {p2.ultimate.name}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#94A3B8' }}>
                  Tips: Karakter terbang (Iron Man, Thor, Human Torch, Storm, Sentry, dll) bisa tahan
                  tombol Lompat di udara untuk melayang! Tekan ikon Gamepad di atas untuk mengaktifkan
                  kontrol sentuh HP.
                </div>
              </div>

              <div style={{ display: 'grid', gap: 8 }}>
                <button
                  type="button"
                  className="comic-btn btn-gold"
                  style={{ padding: '11px 16px', borderRadius: 8 }}
                  onClick={() => {
                    setPaused(false);
                    setShowHelp(false);
                  }}
                >
                  <Play size={16} /> LANJUTKAN PERTARUNGAN
                </button>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <button
                    type="button"
                    className="comic-btn btn-secondary"
                    style={{ padding: '9px 8px', borderRadius: 8, fontSize: '0.75rem' }}
                    onClick={handleRematch}
                  >
                    ULANG
                  </button>
                  <button
                    type="button"
                    className="comic-btn btn-secondary"
                    style={{ padding: '9px 8px', borderRadius: 8, fontSize: '0.75rem' }}
                    onClick={onChangeStage}
                  >
                    EARTH
                  </button>
                  <button
                    type="button"
                    className="comic-btn btn-secondary"
                    style={{ padding: '9px 8px', borderRadius: 8, fontSize: '0.75rem' }}
                    onClick={onChangeFighters}
                  >
                    KARAKTER
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Multi-Touch Virtual Gamepad Dock (Mobile / Tablet / Toggleable) */}
      {showTouchControls && (
        <div className={`touch-dock ${mode === '2p' ? 'dual' : ''}`}>
          {mode === 'ai' ? (
            /* Single-Player Ergonomic Mobile Gamepad */
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button type="button" className="touch-btn" {...bindTouch(1, 'left')}>
                  <ArrowLeft size={20} />
                </button>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <button type="button" className="touch-btn" {...bindTouch(1, 'jump')}>
                    <ArrowUp size={18} />
                    <span>JUMP</span>
                  </button>
                  <button type="button" className="touch-btn" {...bindTouch(1, 'block')}>
                    <Shield size={16} />
                    <span>BLK</span>
                  </button>
                </div>
                <button type="button" className="touch-btn" {...bindTouch(1, 'right')}>
                  <ArrowRight size={20} />
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, auto)', gap: 6 }}>
                <button
                  type="button"
                  className="touch-btn"
                  style={{ borderColor: '#38BDF8', opacity: hud.p1.skill1Cd > 0 ? 0.55 : 1 }}
                  {...bindTouch(1, 'skill1')}
                >
                  <span>S1</span>
                  <span style={{ fontSize: '0.62rem', color: '#38BDF8' }}>
                    {hud.p1.skill1Cd > 0 ? `${hud.p1.skill1Cd}s` : 'READY'}
                  </span>
                </button>
                <button
                  type="button"
                  className="touch-btn"
                  style={{ borderColor: '#A855F7', opacity: hud.p1.skill2Cd > 0 ? 0.55 : 1 }}
                  {...bindTouch(1, 'skill2')}
                >
                  <span>S2</span>
                  <span style={{ fontSize: '0.62rem', color: '#C084FC' }}>
                    {hud.p1.skill2Cd > 0 ? `${hud.p1.skill2Cd}s` : 'READY'}
                  </span>
                </button>
                <button
                  type="button"
                  className="touch-btn"
                  style={{ background: '#B91C1C', borderColor: '#FCA5A5' }}
                  {...bindTouch(1, 'attack')}
                >
                  <Swords size={18} />
                  <span>ATK</span>
                </button>
                <button
                  type="button"
                  className={`touch-btn ${hud.p1.energy >= 100 ? 'ult-ready-pulse' : ''}`}
                  style={{
                    background: hud.p1.energy >= 100 ? '#D97706' : '#1E293B',
                    borderColor: '#FACC15',
                    opacity: hud.p1.energy >= 100 ? 1 : 0.5,
                  }}
                  {...bindTouch(1, 'ult')}
                >
                  <Flame size={18} />
                  <span>ULT</span>
                </button>
              </div>
            </>
          ) : (
            /* Dual-Player Split Touch Pad (P1 Left + P2 Right on one phone/tablet) */
            <>
              <CompactPlayerTouchPad
                player={1}
                color="#00D2FF"
                energy={hud.p1.energy}
                s1Cd={hud.p1.skill1Cd}
                s2Cd={hud.p1.skill2Cd}
                bindTouch={bindTouch}
              />
              <div style={{ width: 2, alignSelf: 'stretch', background: '#26324D' }} />
              <CompactPlayerTouchPad
                player={2}
                color="#FF9F1C"
                energy={hud.p2.energy}
                s1Cd={hud.p2.skill1Cd}
                s2Cd={hud.p2.skill2Cd}
                bindTouch={bindTouch}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
};

const CompactPlayerTouchPad: React.FC<{
  player: 1 | 2;
  color: string;
  energy: number;
  s1Cd: number;
  s2Cd: number;
  bindTouch: (
    player: 1 | 2,
    action: ControlAction
  ) => {
    onPointerDown: (e: React.PointerEvent) => void;
    onPointerUp: (e: React.PointerEvent) => void;
    onPointerCancel: (e: React.PointerEvent) => void;
  };
}> = ({ player, color, energy, s1Cd, s2Cd, bindTouch }) => (
  <div className="dual-pad-col">
    <div style={{ fontSize: '0.64rem', fontWeight: 800, color, textAlign: 'center' }}>
      PLAYER {player}
    </div>
    <div className="dual-pad-row">
      <button type="button" className="touch-btn" style={{ borderColor: color }} {...bindTouch(player, 'left')}>
        <ArrowLeft size={15} />
      </button>
      <button type="button" className="touch-btn" style={{ borderColor: color }} {...bindTouch(player, 'jump')}>
        <ArrowUp size={15} />
      </button>
      <button type="button" className="touch-btn" style={{ borderColor: color }} {...bindTouch(player, 'block')}>
        <Shield size={14} />
      </button>
      <button type="button" className="touch-btn" style={{ borderColor: color }} {...bindTouch(player, 'right')}>
        <ArrowRight size={15} />
      </button>
    </div>
    <div className="dual-pad-row">
      <button
        type="button"
        className="touch-btn"
        style={{ background: '#991B1B', borderColor: '#FCA5A5' }}
        {...bindTouch(player, 'attack')}
      >
        ATK
      </button>
      <button
        type="button"
        className="touch-btn"
        style={{ borderColor: '#38BDF8', opacity: s1Cd > 0 ? 0.5 : 1 }}
        {...bindTouch(player, 'skill1')}
      >
        {s1Cd > 0 ? `${s1Cd}s` : 'S1'}
      </button>
      <button
        type="button"
        className="touch-btn"
        style={{ borderColor: '#A855F7', opacity: s2Cd > 0 ? 0.5 : 1 }}
        {...bindTouch(player, 'skill2')}
      >
        {s2Cd > 0 ? `${s2Cd}s` : 'S2'}
      </button>
      <button
        type="button"
        className={`touch-btn ${energy >= 100 ? 'ult-ready-pulse' : ''}`}
        style={{
          background: energy >= 100 ? '#D97706' : '#1E293B',
          borderColor: '#FACC15',
          opacity: energy >= 100 ? 1 : 0.5,
        }}
        {...bindTouch(player, 'ult')}
      >
        ULT
      </button>
    </div>
  </div>
);

const CooldownChip: React.FC<{ label: string; name: string; cd: number; color: string }> = ({
  label,
  name,
  cd,
  color,
}) => (
  <span
    style={{
      fontSize: '0.62rem',
      fontWeight: 700,
      padding: '2px 6px',
      borderRadius: 4,
      background: '#090D18D9',
      border: `1px solid ${cd > 0 ? '#334155' : color}`,
      color: cd > 0 ? '#64748B' : '#F8FAFC',
    }}
  >
    [{label}] {name.split(' ')[0]} {cd > 0 ? `${cd}s` : ''}
  </span>
);

const IconMiniBtn: React.FC<{
  title: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ title, active, onClick, children }) => (
  <button
    type="button"
    title={title}
    onClick={onClick}
    style={{
      width: 28,
      height: 28,
      borderRadius: 6,
      border: `1.5px solid ${active ? '#FACC15' : '#334155'}`,
      background: active ? '#FACC1522' : '#090D18E6',
      color: active ? '#FACC15' : '#E2E8F0',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      cursor: 'pointer',
    }}
  >
    {children}
  </button>
);
