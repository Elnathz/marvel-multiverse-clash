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
  CheckCircle2,
  Circle,
  Wifi,
  Zap,
} from 'lucide-react';
import type {
  BattleHudState,
  CharacterDef,
  GameMode,
  OnlineRole,
  StageDef,
} from '../types/game';
import { FightingEngine, type ControlAction } from '../game/engine';
import { onlineRoom } from '../game/onlineRoom';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../game/stageRenderer';
import { sound } from '../game/sound';
import { CharacterPortrait } from './CharacterPortrait';
import { HowToPlayModal } from './HowToPlayModal';

interface Props {
  mode: GameMode;
  onlineRole: OnlineRole;
  p1: CharacterDef;
  p2: CharacterDef;
  stage: StageDef;
  onChangeStage: () => void;
  onChangeFighters: () => void;
  onExitToMenu: () => void;
}

function detectTouchDefault(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    window.innerWidth <= 960
  );
}

export const BattleArena: React.FC<Props> = ({
  mode,
  onlineRole,
  p1,
  p2,
  stage,
  onChangeStage,
  onChangeFighters,
  onExitToMenu,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FightingEngine | null>(null);

  const [muted, setMuted] = useState(sound.muted);
  const [paused, setPaused] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(detectTouchDefault);
  const [pingMs, setPingMs] = useState<number | null>(onlineRoom.latencyMs);
  const [peerDisconnected, setPeerDisconnected] = useState(false);

  const [hud, setHud] = useState<BattleHudState>({
    p1: {
      hp: p1.stats.hp,
      maxHp: p1.stats.hp,
      energy: mode === 'trial' ? 40 : 20,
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
    bannerText: mode === 'trial' ? null : 'ROUND 1',
    bannerSubtext: mode === 'trial' ? null : `${stage.code} — ${stage.name.toUpperCase()}`,
    ultCutIn: null,
    matchWinner: null,
    stageAlert: null,
    trial:
      mode === 'trial'
        ? {
            moved: false,
            jumped: false,
            blocked: false,
            attackHits: 0,
            usedSkill1: false,
            usedSkill2: false,
            usedUlt: false,
            completed: false,
          }
        : undefined,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new FightingEngine(canvas, p1, p2, stage, mode, onlineRole, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onHostSnapshot: (snapshot) => {
        if (mode === 'online' && onlineRole === 'host') {
          onlineRoom.send({ type: 'frame_state', snapshot });
        }
      },
      onGuestInput: (input) => {
        if (mode === 'online' && onlineRole === 'guest') {
          onlineRoom.send({ type: 'guest_input', input });
        }
      },
    });
    engineRef.current = engine;
    engine.start();

    let offMsg: (() => void) | undefined;
    let offPing: (() => void) | undefined;
    let offStatus: (() => void) | undefined;

    if (mode === 'online') {
      offPing = onlineRoom.onPing((ms) => setPingMs(ms));
      offStatus = onlineRoom.onStatus((st) => {
        if (st === 'disconnected' || st === 'error') {
          setPeerDisconnected(true);
        }
      });
      offMsg = onlineRoom.onMessage((msg) => {
        if (msg.type === 'guest_input' && onlineRole === 'host') {
          engine.applyRemoteGuestInput(msg.input);
        } else if (msg.type === 'frame_state' && onlineRole === 'guest') {
          engine.applyHostSnapshot(msg.snapshot);
        } else if (msg.type === 'rematch') {
          if (onlineRole === 'host') engine.initMatch();
          setPaused(false);
        } else if (msg.type === 'return_lobby') {
          onChangeFighters();
        }
      });
    }

    return () => {
      offMsg?.();
      offPing?.();
      offStatus?.();
      engine.destroy();
      engineRef.current = null;
    };
  }, [p1, p2, stage, mode, onlineRole, onChangeFighters]);

  useEffect(() => {
    if (mode !== 'online') {
      engineRef.current?.setPaused(paused || showHelp);
    }
  }, [paused, showHelp, mode]);

  const toggleMute = () => {
    sound.muted = !sound.muted;
    setMuted(sound.muted);
  };

  const handleRematch = () => {
    sound.play('bell');
    setPaused(false);
    if (mode === 'online') {
      onlineRoom.send({ type: 'rematch' });
      if (onlineRole === 'host') engineRef.current?.initMatch();
    } else {
      engineRef.current?.initMatch();
    }
  };

  const handleBackToLobbyOnline = () => {
    if (mode === 'online') {
      onlineRoom.send({ type: 'return_lobby' });
    }
    onChangeFighters();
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

  // On Online Mode, Guest controls Player 2 on their full ergonomic mobile pad!
  const localSinglePlayerNum: 1 | 2 = mode === 'online' && onlineRole === 'guest' ? 2 : 1;
  const localHud = localSinglePlayerNum === 1 ? hud.p1 : hud.p2;
  const localChar = localSinglePlayerNum === 1 ? p1 : p2;
  const useSingleErgonomicPad = mode !== '2p';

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
                  {mode === 'online' && onlineRole === 'host' ? 'P1 (KAMU)' : 'P1'}
                </span>
                <span
                  className="font-display"
                  style={{
                    fontSize: 'clamp(0.82rem, 2.2vw, 1.25rem)',
                    textShadow: '2px 2px 0 #020617',
                  }}
                >
                  {p1.name}
                </span>
              </div>
              {mode !== 'trial' && (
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
              )}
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
              <div className={`ult-bar-shell ${hud.p1.energy >= 100 ? 'ult-ready-pulse' : ''}`}>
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
                {hud.p1.energy >= 100 ? 'ULT READY!' : `${hud.p1.energy}%`}
              </span>
            </div>

            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 2 }}>
              <CooldownChip label="S1" name={p1.skill1.name} cd={hud.p1.skill1Cd} color="#38BDF8" />
              <CooldownChip label="S2" name={p1.skill2.name} cd={hud.p1.skill2Cd} color="#A855F7" />
              {hud.p1.combo >= 2 && (
                <span
                  className="font-comic"
                  style={{
                    color: '#FACC15',
                    fontSize: '0.95rem',
                    textShadow: '2px 2px 0 #020617',
                  }}
                >
                  {hud.p1.combo} HIT!
                </span>
              )}
            </div>
          </div>

          {/* Center Timer + Toolbar */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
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
                  fontSize: 'clamp(1.15rem, 2.8vw, 1.8rem)',
                  lineHeight: 1.05,
                  color: mode === 'trial' ? '#4ADE80' : hud.timer <= 15 ? '#EF4444' : '#F8FAFC',
                }}
              >
                {mode === 'trial' ? 'TRIAL' : hud.timer}
              </div>
              <div style={{ fontSize: '0.58rem', color: '#94A3B8', fontWeight: 800 }}>
                {mode === 'online' ? (
                  <span style={{ color: '#4ADE80' }}>
                    <Wifi size={10} style={{ verticalAlign: 'middle' }} /> {pingMs ?? '--'}ms
                  </span>
                ) : (
                  `R${hud.round} • ${stage.code}`
                )}
              </div>
            </div>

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
              <IconMiniBtn title="Cara Bermain" onClick={() => setShowHelp(true)}>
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
              {mode !== 'trial' ? (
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
              ) : (
                <span />
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  className="font-display"
                  style={{
                    fontSize: 'clamp(0.82rem, 2.2vw, 1.25rem)',
                    textShadow: '2px 2px 0 #020617',
                  }}
                >
                  {mode === 'trial' ? `${p2.name} (DUMMY)` : p2.name}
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
                  {mode === 'ai'
                    ? 'AI'
                    : mode === 'trial'
                      ? 'BOT'
                      : mode === 'online' && onlineRole === 'guest'
                        ? 'P2 (KAMU)'
                        : 'P2'}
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
                {hud.p2.energy >= 100 ? 'ULT READY!' : `${hud.p2.energy}%`}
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
                  {hud.p2.combo} HIT!
                </span>
              )}
              <CooldownChip label="S1" name={p2.skill1.name} cd={hud.p2.skill1Cd} color="#38BDF8" />
              <CooldownChip label="S2" name={p2.skill2.name} cd={hud.p2.skill2Cd} color="#A855F7" />
            </div>
          </div>
        </div>

        {/* Interactive Trial / Tutorial Checklist Overlay */}
        {mode === 'trial' && hud.trial && (
          <div
            style={{
              position: 'absolute',
              top: 88,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 'min(94%, 680px)',
              background: 'rgba(9, 13, 24, 0.9)',
              border: `2px solid ${hud.trial.completed ? '#4ADE80' : '#FACC15'}`,
              borderRadius: 10,
              padding: '8px 12px',
              zIndex: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <span className="font-tech" style={{ fontSize: '0.76rem', fontWeight: 800, color: '#FACC15' }}>
                {hud.trial.completed
                  ? 'MISI LATIHAN SELESAI! SIAP BERTARUNG!'
                  : 'MISI PERCOBAAN — COBA SEMUA KONTROL DI BAWAH:'}
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="comic-btn btn-secondary"
                  style={{ padding: '4px 8px', borderRadius: 6, fontSize: '0.68rem' }}
                  onClick={() => engineRef.current?.fillTrialUltimate()}
                >
                  <Zap size={12} /> ISI ULT 100%
                </button>
                <button
                  type="button"
                  className="comic-btn btn-primary"
                  style={{ padding: '4px 10px', borderRadius: 6, fontSize: '0.68rem' }}
                  onClick={onExitToMenu}
                >
                  {hud.trial.completed ? 'LANJUT MAIN ASLI →' : 'LEWATI TRIAL'}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: '0.7rem' }}>
              <TrialBadge done={hud.trial.moved} label="1. Gerak (←/→)" />
              <TrialBadge done={hud.trial.jumped} label="2. Lompat (JUMP)" />
              <TrialBadge done={hud.trial.blocked} label="3. Bertahan (BLK)" />
              <TrialBadge
                done={hud.trial.attackHits >= 3}
                label={`4. Serang (${Math.min(3, hud.trial.attackHits)}/3)`}
              />
              <TrialBadge done={hud.trial.usedSkill1} label="5. Skill 1 (S1)" />
              <TrialBadge done={hud.trial.usedSkill2} label="6. Skill 2 (S2)" />
              <TrialBadge done={hud.trial.usedUlt} label="7. Ultimate (ULT)" />
            </div>
          </div>
        )}

        {/* Stage Gimmick Alert */}
        {hud.stageAlert && mode !== 'trial' && (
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
              fontSize: '0.74rem',
              zIndex: 12,
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            {hud.stageAlert}
          </div>
        )}

        {/* Ultimate Cut-In Splash */}
        {hud.ultCutIn && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(2, 6, 23, 0.74)',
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
              <CharacterPortrait character={hud.ultCutIn.player === 1 ? p1 : p2} size={84} />
              <div>
                <div className="font-tech" style={{ fontSize: '0.85rem', fontWeight: 800, color: '#FEF08A' }}>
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

        {/* Peer Disconnected Modal */}
        {peerDisconnected && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(2, 6, 23, 0.88)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
              zIndex: 30,
            }}
          >
            <div className="comic-card" style={{ maxWidth: 420, width: '100%', padding: 22, borderRadius: 12, textAlign: 'center', borderColor: '#EF4444' }}>
              <div className="font-display" style={{ fontSize: '1.6rem', color: '#EF4444', marginBottom: 8 }}>
                KONEKSI LAWAN TERPUTUS
              </div>
              <p style={{ fontSize: '0.84rem', color: '#CBD5E1', marginBottom: 16 }}>
                Lawan keluar dari room atau jaringan terputus. Kamu bisa kembali ke menu utama atau
                membuat room baru.
              </p>
              <button
                type="button"
                className="comic-btn btn-primary"
                style={{ width: '100%', padding: '12px 16px', borderRadius: 8 }}
                onClick={onExitToMenu}
              >
                KEMBALI KE MENU UTAMA
              </button>
            </div>
          </div>
        )}

        {/* Match Winner Modal */}
        {hud.matchWinner && !peerDisconnected && (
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
                  fontSize: '2.7rem',
                  color: '#FACC15',
                  textShadow: '3px 3px 0 #E62429',
                  margin: '4px 0 12px',
                }}
              >
                {(hud.matchWinner === 1 ? p1.name : p2.name).toUpperCase()} WINS!
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}>
                <CharacterPortrait character={hud.matchWinner === 1 ? p1 : p2} size={108} />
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
                  {mode !== 'online' ? (
                    <button
                      type="button"
                      className="comic-btn btn-secondary"
                      style={{ padding: '10px 12px', borderRadius: 8, fontSize: '0.82rem' }}
                      onClick={onChangeStage}
                    >
                      <Map size={15} /> GANTI EARTH
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="comic-btn btn-secondary"
                      style={{ padding: '10px 12px', borderRadius: 8, fontSize: '0.82rem' }}
                      onClick={handleBackToLobbyOnline}
                    >
                      <Users size={15} /> LOBBY MABAR
                    </button>
                  )}
                  <button
                    type="button"
                    className="comic-btn btn-secondary"
                    style={{ padding: '10px 12px', borderRadius: 8, fontSize: '0.82rem' }}
                    onClick={mode === 'online' ? onExitToMenu : onChangeFighters}
                  >
                    <Users size={15} /> {mode === 'online' ? 'MENU' : 'KARAKTER'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Pause Modal */}
        {paused && !showHelp && !hud.matchWinner && !peerDisconnected && (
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
            <div className="comic-card" style={{ maxWidth: 460, width: '100%', borderRadius: 12, padding: 20 }}>
              <div className="font-display" style={{ fontSize: '1.6rem', marginBottom: 12 }}>
                {mode === 'online' ? 'MENU MABAR ONLINE' : 'GAME DIJEDA'}
              </div>

              <div style={{ display: 'grid', gap: 8 }}>
                <button
                  type="button"
                  className="comic-btn btn-gold"
                  style={{ padding: '11px 16px', borderRadius: 8 }}
                  onClick={() => setPaused(false)}
                >
                  <Play size={16} /> LANJUTKAN PERTARUNGAN
                </button>
                <button
                  type="button"
                  className="comic-btn btn-secondary"
                  style={{ padding: '10px 16px', borderRadius: 8, fontSize: '0.84rem' }}
                  onClick={() => {
                    setPaused(false);
                    setShowHelp(true);
                  }}
                >
                  <HelpCircle size={16} /> BUKA PANDUAN CARA MAIN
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
                    onClick={mode === 'online' ? handleBackToLobbyOnline : onChangeStage}
                  >
                    {mode === 'online' ? 'LOBBY' : 'EARTH'}
                  </button>
                  <button
                    type="button"
                    className="comic-btn btn-secondary"
                    style={{ padding: '9px 8px', borderRadius: 8, fontSize: '0.75rem' }}
                    onClick={onExitToMenu}
                  >
                    MENU
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Multi-Touch Virtual Gamepad Dock */}
      {showTouchControls && (
        <div className={`touch-dock ${useSingleErgonomicPad ? '' : 'dual'}`}>
          {useSingleErgonomicPad ? (
            /* Full Ergonomic Mobile Gamepad (AI, Trial, & Online Mabar on each phone!) */
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button type="button" className="touch-btn" {...bindTouch(localSinglePlayerNum, 'left')}>
                  <ArrowLeft size={20} />
                </button>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <button type="button" className="touch-btn" {...bindTouch(localSinglePlayerNum, 'jump')}>
                    <ArrowUp size={18} />
                    <span>JUMP</span>
                  </button>
                  <button type="button" className="touch-btn" {...bindTouch(localSinglePlayerNum, 'block')}>
                    <Shield size={16} />
                    <span>BLK</span>
                  </button>
                </div>
                <button type="button" className="touch-btn" {...bindTouch(localSinglePlayerNum, 'right')}>
                  <ArrowRight size={20} />
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, auto)', gap: 6 }}>
                <button
                  type="button"
                  className="touch-btn"
                  style={{ borderColor: '#38BDF8', opacity: localHud.skill1Cd > 0 ? 0.55 : 1 }}
                  {...bindTouch(localSinglePlayerNum, 'skill1')}
                >
                  <span>S1</span>
                  <span style={{ fontSize: '0.58rem', color: '#38BDF8' }}>
                    {localHud.skill1Cd > 0 ? `${localHud.skill1Cd}s` : localChar.skill1.name.split(' ')[0]}
                  </span>
                </button>
                <button
                  type="button"
                  className="touch-btn"
                  style={{ borderColor: '#A855F7', opacity: localHud.skill2Cd > 0 ? 0.55 : 1 }}
                  {...bindTouch(localSinglePlayerNum, 'skill2')}
                >
                  <span>S2</span>
                  <span style={{ fontSize: '0.58rem', color: '#C084FC' }}>
                    {localHud.skill2Cd > 0 ? `${localHud.skill2Cd}s` : localChar.skill2.name.split(' ')[0]}
                  </span>
                </button>
                <button
                  type="button"
                  className="touch-btn"
                  style={{ background: '#B91C1C', borderColor: '#FCA5A5' }}
                  {...bindTouch(localSinglePlayerNum, 'attack')}
                >
                  <Swords size={18} />
                  <span>ATK</span>
                </button>
                <button
                  type="button"
                  className={`touch-btn ${localHud.energy >= 100 ? 'ult-ready-pulse' : ''}`}
                  style={{
                    background: localHud.energy >= 100 ? '#D97706' : '#1E293B',
                    borderColor: '#FACC15',
                    opacity: localHud.energy >= 100 ? 1 : 0.5,
                  }}
                  {...bindTouch(localSinglePlayerNum, 'ult')}
                >
                  <Flame size={18} />
                  <span>ULT</span>
                </button>
              </div>
            </>
          ) : (
            /* Dual-Player Split Touch Pad for 2P Local on 1 screen */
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

      {showHelp && <HowToPlayModal onClose={() => setShowHelp(false)} />}
    </div>
  );
};

const TrialBadge: React.FC<{ done: boolean; label: string }> = ({ done, label }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      padding: '3px 8px',
      borderRadius: 999,
      background: done ? '#14532D' : '#1E293B',
      border: `1px solid ${done ? '#4ADE80' : '#334155'}`,
      color: done ? '#BBF7D0' : '#CBD5E1',
      fontWeight: 700,
    }}
  >
    {done ? <CheckCircle2 size={12} color="#4ADE80" /> : <Circle size={12} color="#64748B" />}
    {label}
  </span>
);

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
