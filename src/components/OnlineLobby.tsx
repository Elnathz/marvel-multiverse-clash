import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Check,
  Wifi,
  WifiOff,
  Users,
  Swords,
  Share2,
  Loader2,
  MapPin,
} from 'lucide-react';
import { CHARACTER_MAP, CHARACTERS, getCharactersByFaction } from '../data/characters';
import { FACTIONS, STAGES } from '../data/stages';
import { onlineRoom, type RoomStatus } from '../game/onlineRoom';
import type { CharacterDef, FactionId, StageDef } from '../types/game';
import { CharacterPortrait } from './CharacterPortrait';
import { sound } from '../game/sound';

interface Props {
  initialJoinCode?: string;
  p1: CharacterDef;
  p2: CharacterDef;
  stage: StageDef;
  onSelectP1: (c: CharacterDef) => void;
  onSelectP2: (c: CharacterDef) => void;
  onSelectStage: (s: StageDef) => void;
  onBack: () => void;
  onMatchStart: (role: 'host' | 'guest') => void;
}

export const OnlineLobby: React.FC<Props> = ({
  initialJoinCode = '',
  p1,
  p2,
  stage,
  onSelectP1,
  onSelectP2,
  onSelectStage,
  onBack,
  onMatchStart,
}) => {
  const [status, setStatus] = useState<RoomStatus>(onlineRoom.status);
  const [statusMsg, setStatusMsg] = useState<string>(
    'Pilih Buat Room (Player 1) atau Gabung Room (Player 2) untuk mabar dari 2 HP/PC berbeda.'
  );
  const [roomCode, setRoomCode] = useState<string>(onlineRoom.roomCode);
  const [joinInput, setJoinInput] = useState<string>(initialJoinCode);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [pingMs, setPingMs] = useState<number | null>(onlineRoom.latencyMs);

  const [hostReady, setHostReady] = useState(false);
  const [guestReady, setGuestReady] = useState(false);
  const [factionFilter, setFactionFilter] = useState<FactionId | 'all'>('all');

  const role = onlineRoom.role;

  // Sync listeners with OnlineRoomClient
  useEffect(() => {
    const offStatus = onlineRoom.onStatus((next, detail) => {
      setStatus(next);
      if (detail) setStatusMsg(detail);
      if (next === 'connected') {
        setRoomCode(onlineRoom.roomCode);
        sound.play('pickup');
      }
    });
    const offPing = onlineRoom.onPing((ms) => setPingMs(ms));
    const offMsg = onlineRoom.onMessage((msg) => {
      if (msg.type === 'lobby_sync') {
        const c1 = CHARACTER_MAP[msg.payload.p1CharId];
        const c2 = CHARACTER_MAP[msg.payload.p2CharId];
        const st = STAGES.find((s) => s.id === msg.payload.stageId);
        if (c1) onSelectP1(c1);
        if (c2) onSelectP2(c2);
        if (st) onSelectStage(st);
        setHostReady(msg.payload.hostReady);
        setGuestReady(msg.payload.guestReady);
      } else if (msg.type === 'guest_pick') {
        const c2 = CHARACTER_MAP[msg.charId];
        if (c2) onSelectP2(c2);
        setGuestReady(msg.ready);
      } else if (msg.type === 'start_match') {
        const c1 = CHARACTER_MAP[msg.p1CharId];
        const c2 = CHARACTER_MAP[msg.p2CharId];
        const st = STAGES.find((s) => s.id === msg.stageId);
        if (c1) onSelectP1(c1);
        if (c2) onSelectP2(c2);
        if (st) onSelectStage(st);
        sound.play('ult');
        onMatchStart('guest');
      }
    });

    return () => {
      offStatus();
      offPing();
      offMsg();
    };
  }, [onMatchStart, onSelectP1, onSelectP2, onSelectStage]);

  // Host pushes lobby state whenever anything changes while connected
  useEffect(() => {
    if (status === 'connected' && role === 'host') {
      onlineRoom.send({
        type: 'lobby_sync',
        payload: {
          p1CharId: p1.id,
          p2CharId: p2.id,
          stageId: stage.id,
          hostReady,
          guestReady,
        },
      });
    }
  }, [status, role, p1.id, p2.id, stage.id, hostReady, guestReady]);

  const handleCreateRoom = async () => {
    sound.unlock();
    sound.play('ui');
    setHostReady(false);
    setGuestReady(false);
    try {
      const code = await onlineRoom.createRoom();
      setRoomCode(code);
    } catch {
      // handled by status listener
    }
  };

  const handleJoinRoom = async () => {
    sound.unlock();
    sound.play('ui');
    setHostReady(false);
    setGuestReady(false);
    try {
      await onlineRoom.joinRoom(joinInput);
    } catch {
      // handled by status listener
    }
  };

  const handleCopy = (kind: 'code' | 'link') => {
    const text =
      kind === 'code'
        ? roomCode
        : `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(kind);
    sound.play('ui');
    window.setTimeout(() => setCopied(null), 1800);
  };

  const handleLeave = () => {
    onlineRoom.disconnect();
    onBack();
  };

  const handlePickChar = (c: CharacterDef) => {
    sound.play('ui');
    if (role === 'host') {
      onSelectP1(c);
      setHostReady(false);
    } else if (role === 'guest') {
      onSelectP2(c);
      setGuestReady(false);
      onlineRoom.send({ type: 'guest_pick', charId: c.id, ready: false });
    }
  };

  const handleToggleReady = () => {
    sound.play('pickup');
    if (role === 'host') {
      setHostReady((r) => !r);
    } else if (role === 'guest') {
      const next = !guestReady;
      setGuestReady(next);
      onlineRoom.send({ type: 'guest_pick', charId: p2.id, ready: next });
    }
  };

  const handleStartOnlineBattle = () => {
    if (role !== 'host') return;
    sound.play('ult');
    onlineRoom.send({
      type: 'start_match',
      p1CharId: p1.id,
      p2CharId: p2.id,
      stageId: stage.id,
    });
    onMatchStart('host');
  };

  const visibleChars = getCharactersByFaction(factionFilter);
  const myChar = role === 'guest' ? p2 : p1;
  const myReady = role === 'guest' ? guestReady : hostReady;

  return (
    <div className="comic-bg" style={{ minHeight: '100dvh' }}>
      <div className="select-shell">
        {/* Topbar */}
        <div className="topbar">
          <button
            type="button"
            className="comic-btn btn-secondary"
            style={{ padding: '8px 14px', borderRadius: 8, fontSize: '0.84rem' }}
            onClick={handleLeave}
          >
            <ArrowLeft size={16} /> KELUAR ROOM
          </button>

          <div style={{ textAlign: 'center' }}>
            <div className="font-display" style={{ fontSize: 'clamp(1.25rem, 3vw, 1.95rem)' }}>
              MABAR ONLINE (2 DEVICE)
            </div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: '0.76rem',
                color: status === 'connected' ? '#4ADE80' : '#94A3B8',
              }}
            >
              {status === 'connected' ? <Wifi size={14} /> : <WifiOff size={14} />}
              <span>{statusMsg}</span>
              {pingMs !== null && status === 'connected' && (
                <span style={{ color: '#FACC15', fontWeight: 700 }}>&bull; {pingMs}ms</span>
              )}
            </div>
          </div>

          <div style={{ minWidth: 90, textAlign: 'right' }}>
            {roomCode && (
              <span
                className="font-tech"
                style={{
                  background: '#0F172A',
                  border: '1.5px solid #FACC15',
                  color: '#FACC15',
                  padding: '4px 10px',
                  borderRadius: 6,
                  fontWeight: 800,
                  fontSize: '0.82rem',
                }}
              >
                ROOM: {roomCode}
              </span>
            )}
          </div>
        </div>

        {/* PHASE 1: Not yet connected — Create or Join Room */}
        {status !== 'connected' ? (
          <div
            style={{
              maxWidth: 760,
              width: '100%',
              margin: '12px auto',
              display: 'grid',
              gap: 16,
            }}
          >
            <div className="mode-grid" style={{ maxWidth: '100%', margin: 0 }}>
              {/* Create Room Card */}
              <div className="comic-card" style={{ padding: 18, borderRadius: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <Users size={20} color="#00D2FF" />
                  <span className="font-display" style={{ fontSize: '1.25rem' }}>
                    1. BUAT ROOM (PLAYER 1)
                  </span>
                </div>
                <p style={{ fontSize: '0.8rem', color: '#94A3B8', margin: '0 0 14px', lineHeight: 1.45 }}>
                  Kamu menjadi Host (Player 1) yang membuat room dan memilih arena Earth. Bagikan
                  kode room ke HP temanmu.
                </p>

                {status === 'waiting_guest' && roomCode ? (
                  <div style={{ display: 'grid', gap: 10 }}>
                    <div
                      style={{
                        background: '#090D18',
                        border: '2px dashed #FACC15',
                        borderRadius: 10,
                        padding: '12px 10px',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: '0.72rem', color: '#94A3B8', marginBottom: 4 }}>
                        KODE ROOM KAMU (KIRIM KE PLAYER 2)
                      </div>
                      <div
                        className="font-display"
                        style={{
                          fontSize: '2.3rem',
                          letterSpacing: '0.18em',
                          color: '#FACC15',
                        }}
                      >
                        {roomCode}
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <button
                        type="button"
                        className="comic-btn btn-secondary"
                        style={{ padding: '10px 8px', borderRadius: 8, fontSize: '0.78rem' }}
                        onClick={() => handleCopy('code')}
                      >
                        {copied === 'code' ? <Check size={15} /> : <Copy size={15} />}
                        {copied === 'code' ? 'TERSALIN!' : 'SALIN KODE'}
                      </button>
                      <button
                        type="button"
                        className="comic-btn btn-gold"
                        style={{ padding: '10px 8px', borderRadius: 8, fontSize: '0.78rem' }}
                        onClick={() => handleCopy('link')}
                      >
                        {copied === 'link' ? <Check size={15} /> : <Share2 size={15} />}
                        {copied === 'link' ? 'LINK DISALIN!' : 'SALIN LINK WA'}
                      </button>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        fontSize: '0.78rem',
                        color: '#38BDF8',
                        marginTop: 4,
                      }}
                    >
                      <Loader2 size={15} className="spin" /> Menunggu Player 2 bergabung...
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="comic-btn btn-primary"
                    style={{ width: '100%', padding: '13px 16px', borderRadius: 9 }}
                    disabled={status === 'creating' || status === 'connecting'}
                    onClick={handleCreateRoom}
                  >
                    {status === 'creating' ? 'MEMBUAT ROOM...' : 'BUAT ROOM BARU'}
                  </button>
                )}
              </div>

              {/* Join Room Card */}
              <div className="comic-card" style={{ padding: 18, borderRadius: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <Wifi size={20} color="#FF9F1C" />
                  <span className="font-display" style={{ fontSize: '1.25rem' }}>
                    2. GABUNG ROOM (PLAYER 2)
                  </span>
                </div>
                <p style={{ fontSize: '0.8rem', color: '#94A3B8', margin: '0 0 14px', lineHeight: 1.45 }}>
                  Masukkan 5 karakter kode room dari Player 1 untuk langsung masuk dan memilih
                  karaktermu sendiri.
                </p>

                <input
                  type="text"
                  maxLength={8}
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                  placeholder="CONTOH: K7X9P"
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    borderRadius: 8,
                    border: '2px solid #334155',
                    background: '#090D18',
                    color: '#F8FAFC',
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.4rem',
                    letterSpacing: '0.16em',
                    textAlign: 'center',
                    textTransform: 'uppercase',
                    marginBottom: 10,
                  }}
                />

                <button
                  type="button"
                  className="comic-btn btn-gold"
                  style={{ width: '100%', padding: '13px 16px', borderRadius: 9 }}
                  disabled={status === 'connecting' || status === 'creating' || joinInput.trim().length < 4}
                  onClick={handleJoinRoom}
                >
                  {status === 'connecting' ? 'MENGHUBUNGKAN...' : 'GABUNG ROOM SEKARANG'}
                </button>
              </div>
            </div>

            {status === 'error' && (
              <div
                style={{
                  background: '#7F1D1D66',
                  border: '1.5px solid #EF4444',
                  color: '#FECACA',
                  padding: '10px 14px',
                  borderRadius: 8,
                  fontSize: '0.82rem',
                  textAlign: 'center',
                }}
              >
                {statusMsg}
              </div>
            )}

            <div className="skill-box" style={{ fontSize: '0.78rem', color: '#94A3B8', lineHeight: 1.5 }}>
              <strong style={{ color: '#FACC15' }}>Info Koneksi Mabar P2P:</strong> Mabar menggunakan
              koneksi peer-to-peer langsung antar HP agar respons cepat tanpa delay server jauh. Jika
              kedua HP memakai jaringan seluler yang memblokir P2P, gunakan WiFi yang stabil atau
              salah satu HP menyalakan Hotspot.
            </div>
          </div>
        ) : (
          /* PHASE 2: Connected Online Lobby — Synchronized Character + Stage Selection */
          <div style={{ display: 'grid', gap: 12 }}>
            {/* Synced VS Header */}
            <div
              className="comic-card"
              style={{
                borderRadius: 12,
                padding: '12px 14px',
                display: 'grid',
                gridTemplateColumns: '1fr auto 1fr',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <CharacterPortrait character={p1} size={62} />
                <div>
                  <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#00D2FF' }}>
                    PLAYER 1 {role === 'host' ? '(KAMU)' : '(HOST)'}
                  </div>
                  <div className="font-display" style={{ fontSize: '1.15rem' }}>
                    {p1.name}
                  </div>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      color: hostReady ? '#4ADE80' : '#94A3B8',
                    }}
                  >
                    {hostReady ? '● SIAP BERTARUNG' : '○ MEMILIH...'}
                  </span>
                </div>
              </div>

              <div className="font-comic" style={{ fontSize: '1.9rem', color: '#FACC15' }}>
                VS
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10 }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#FF9F1C' }}>
                    PLAYER 2 {role === 'guest' ? '(KAMU)' : '(GUEST)'}
                  </div>
                  <div className="font-display" style={{ fontSize: '1.15rem' }}>
                    {p2.name}
                  </div>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      color: guestReady ? '#4ADE80' : '#94A3B8',
                    }}
                  >
                    {guestReady ? '● SIAP BERTARUNG' : '○ MEMILIH...'}
                  </span>
                </div>
                <CharacterPortrait character={p2} size={62} />
              </div>
            </div>

            {/* Stage Selector (Host controls, Guest sees live selection) */}
            <div className="comic-card" style={{ borderRadius: 10, padding: '10px 12px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 8,
                  flexWrap: 'wrap',
                  gap: 6,
                }}
              >
                <span className="font-tech" style={{ fontSize: '0.8rem', fontWeight: 800, color: '#FACC15' }}>
                  <MapPin size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  ARENA EARTH ({role === 'host' ? 'PILIH ARENA' : 'DIPILIH OLEH HOST'})
                </span>
                <span style={{ fontSize: '0.74rem', color: '#94A3B8' }}>
                  {stage.code} — {stage.name}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 6 }}>
                {STAGES.map((st) => {
                  const active = stage.id === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      disabled={role !== 'host'}
                      className="comic-btn"
                      style={{
                        padding: '8px 10px',
                        borderRadius: 7,
                        fontSize: '0.74rem',
                        background: active ? st.accentColor : '#111827',
                        color: active ? '#020617' : '#E2E8F0',
                        borderColor: active ? '#FFFFFF' : '#26324D',
                        opacity: role !== 'host' && !active ? 0.55 : 1,
                      }}
                      onClick={() => {
                        sound.play('ui');
                        onSelectStage(st);
                      }}
                    >
                      {st.code}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Faction filter + Character picker for YOUR side */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                type="button"
                className="comic-btn"
                style={{
                  padding: '6px 10px',
                  borderRadius: 7,
                  fontSize: '0.74rem',
                  background: factionFilter === 'all' ? '#E62429' : '#111827',
                  color: '#FFFFFF',
                }}
                onClick={() => setFactionFilter('all')}
              >
                SEMUA ({CHARACTERS.length})
              </button>
              {FACTIONS.map((fac) => (
                <button
                  key={fac.id}
                  type="button"
                  className="comic-btn"
                  style={{
                    padding: '6px 10px',
                    borderRadius: 7,
                    fontSize: '0.74rem',
                    background: factionFilter === fac.id ? fac.color : '#111827',
                    color: factionFilter === fac.id && fac.id === 'xmen' ? '#020617' : '#FFFFFF',
                    borderColor: factionFilter === fac.id ? '#FFFFFF' : fac.color,
                  }}
                  onClick={() => setFactionFilter(fac.id)}
                >
                  {fac.shortName}
                </button>
              ))}
            </div>

            <div className="comic-card" style={{ borderRadius: 10, padding: 10 }}>
              <div
                style={{
                  fontSize: '0.76rem',
                  color: '#CBD5E1',
                  marginBottom: 8,
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 6,
                }}
              >
                <span>
                  Pilih karakter untuk{' '}
                  <strong style={{ color: role === 'host' ? '#00D2FF' : '#FF9F1C' }}>
                    {role === 'host' ? 'PLAYER 1 (KAMU)' : 'PLAYER 2 (KAMU)'}
                  </strong>
                </span>
                <span style={{ color: '#94A3B8' }}>
                  Skill: {myChar.skill1.name} &bull; {myChar.skill2.name} &bull; Ult:{' '}
                  {myChar.ultimate.name}
                </span>
              </div>

              <div className="roster-grid" style={{ maxHeight: 280 }}>
                {visibleChars.map((c) => {
                  const selectedByMe = myChar.id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`char-tile ${
                        selectedByMe ? (role === 'host' ? 'p1-selected' : 'p2-selected') : ''
                      }`}
                      onClick={() => handlePickChar(c)}
                    >
                      <CharacterPortrait character={c} size={58} />
                      <div className="font-tech" style={{ fontSize: '0.72rem', fontWeight: 700, textAlign: 'center' }}>
                        {c.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ready / Launch Battle Action Bar */}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`comic-btn ${myReady ? 'btn-secondary' : 'btn-gold'}`}
                style={{ padding: '13px 28px', borderRadius: 10, fontSize: '0.96rem' }}
                onClick={handleToggleReady}
              >
                <Check size={18} />
                {myReady ? 'BATALKAN SIAP' : 'SAYA SIAP (READY)'}
              </button>

              {role === 'host' && (
                <button
                  type="button"
                  className="comic-btn btn-primary"
                  style={{ padding: '13px 32px', borderRadius: 10, fontSize: '1rem' }}
                  disabled={!hostReady || !guestReady}
                  onClick={handleStartOnlineBattle}
                >
                  <Swords size={19} />
                  {hostReady && guestReady
                    ? 'MULAI MABAR SEKARANG!'
                    : 'TUNGGU KEDUA PLAYER SIAP'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
