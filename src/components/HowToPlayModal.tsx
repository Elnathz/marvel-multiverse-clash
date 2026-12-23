import React from 'react';
import {
  X,
  Gamepad2,
  Shield,
  Flame,
  Zap,
  Globe,
  Swords,
  GraduationCap,
} from 'lucide-react';

interface Props {
  onClose: () => void;
  onStartTrial?: () => void;
}

export const HowToPlayModal: React.FC<Props> = ({ onClose, onStartTrial }) => {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(2, 6, 23, 0.88)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 14,
        zIndex: 60,
        overflowY: 'auto',
      }}
      onClick={onClose}
    >
      <div
        className="comic-card"
        style={{
          width: '100%',
          maxWidth: 640,
          maxHeight: '90dvh',
          overflowY: 'auto',
          borderRadius: 14,
          padding: 20,
          borderColor: '#FACC15',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 14,
          }}
        >
          <div className="font-display" style={{ fontSize: '1.65rem', color: '#FACC15' }}>
            CARA BERMAIN MARVEL MULTIVERSE CLASH
          </div>
          <button
            type="button"
            className="comic-btn btn-secondary"
            style={{ width: 34, height: 34, borderRadius: 8, padding: 0 }}
            onClick={onClose}
            aria-label="Tutup panduan"
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'grid', gap: 10, fontSize: '0.84rem', color: '#CBD5E1' }}>
          {/* 1. Tujuan Permainan */}
          <div className="skill-box">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#F8FAFC', marginBottom: 4 }}>
              <Swords size={16} color="#EF4444" /> 1. TUJUAN PERTARUNGAN (BEST OF 3)
            </div>
            <p style={{ margin: 0, lineHeight: 1.5 }}>
              Habiskan <strong>HP Bar</strong> lawan hingga 0 untuk memenangkan 1 ronde. Siapa yang lebih dulu
              memenangkan <strong>2 ronde</strong> adalah pemenangnya! Jika waktu 99 detik habis, petarung dengan
              persentase HP lebih tinggi yang menang.
            </p>
          </div>

          {/* 2. Fungsi Tombol di HP & PC */}
          <div className="skill-box">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#00D2FF', marginBottom: 6 }}>
              <Gamepad2 size={16} /> 2. FUNGSI SETIAP TOMBOL
            </div>
            <div style={{ display: 'grid', gap: 5, fontSize: '0.8rem', lineHeight: 1.45 }}>
              <div>
                <strong>Kiri / Kanan (← → / A D):</strong> Berjalan mendekati atau menjauhi lawan.
              </div>
              <div>
                <strong>JUMP (↑ / W):</strong> Lompat &amp; Double Jump. <em>Tips:</em> Hero terbang
                (Iron Man, Thor, Human Torch, Storm, Sentry, Doctor Strange, dll.) bisa <strong>tahan tombol JUMP di udara</strong> untuk melayang!
              </div>
              <div>
                <strong style={{ color: '#60A5FA' }}>BLK / Tameng (S / ↓):</strong> Tahan untuk{' '}
                <strong>Block</strong> — mengurangi 75%-88% damage lawan &amp; mengisi Ultimate Meter.
              </div>
              <div>
                <strong style={{ color: '#EF4444' }}>ATK (F / J):</strong> Pukulan/tebasan cepat.
                Pukul beruntun untuk menghasilkan <strong>Combo</strong>!
              </div>
              <div>
                <strong style={{ color: '#38BDF8' }}>S1 &amp; S2 (G, H / K, L):</strong> Dua{' '}
                <strong>Superpower unik</strong> sesuai karakter Marvel pilihanmu (punya waktu cooldown singkat).
              </div>
              <div>
                <strong style={{ color: '#FACC15' }}>ULT (R / U):</strong> Saat bar ungu di bawah HP
                penuh <strong>100%</strong>, tekan ULT untuk melepaskan jurus pamungkas paling kuat!
              </div>
            </div>
          </div>

          {/* 3. Cara Mabar 2 Device */}
          <div className="skill-box" style={{ borderColor: '#22C55E66' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#4ADE80', marginBottom: 4 }}>
              <Globe size={16} /> 3. CARA MABAR 2 HP / 2 DEVICE BERBEDA
            </div>
            <ol style={{ margin: 0, paddingLeft: 18, lineHeight: 1.55, fontSize: '0.8rem' }}>
              <li>
                <strong>Player 1 (Host):</strong> Pilih mode <strong>MABAR ONLINE</strong> → klik{' '}
                <strong>BUAT ROOM</strong> → salin Kode Room atau Link Undangan lalu kirim ke teman.
              </li>
              <li>
                <strong>Player 2 (Guest):</strong> Buka website di HP/PC-nya → klik link undangan atau
                masukkan <strong>Kode Room</strong> → klik <strong>GABUNG ROOM</strong>.
              </li>
              <li>
                Setelah terhubung, P1 memilih karakter + arena Earth, P2 memilih karakter di HP-nya sendiri.
                Keduanya klik <strong>SIAP</strong> lalu duel dimulai dengan gamepad penuh di masing-masing HP!
              </li>
            </ol>
          </div>

          {/* 4. Efek Status & Arena */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
            <div className="skill-box">
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 800, color: '#F97316', marginBottom: 4 }}>
                <Flame size={15} /> STATUS EFFECT
              </div>
              <div style={{ fontSize: '0.76rem', lineHeight: 1.45 }}>
                <strong>Burn:</strong> HP berkurang berkala.<br />
                <strong>Stun:</strong> Tidak bisa bergerak sebentar.<br />
                <strong>Slow:</strong> Gerak melambat.<br />
                <strong>Shield / Phase:</strong> Menahan atau menembus serangan.
              </div>
            </div>

            <div className="skill-box">
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 800, color: '#A855F7', marginBottom: 4 }}>
                <Zap size={15} /> MEKANIK 4 EARTH
              </div>
              <div style={{ fontSize: '0.76rem', lineHeight: 1.45 }}>
                <strong>Earth-616:</strong> Ambil Arc Core di tengah (+30% Ult &amp; HP).<br />
                <strong>Earth-828 &amp; 96283:</strong> Platform kuning melontarkanmu tinggi.<br />
                <strong>Earth-10005:</strong> Lompat ke platform saat Sentinel menembak laser lantai!
              </div>
            </div>
          </div>

          {/* 5. Tips Pemula */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem', color: '#94A3B8' }}>
            <Shield size={15} color="#FACC15" />
            <span>
              Baru pertama kali main? Coba dulu <strong>Sesi Trial / Percobaan</strong> selama 1 menit agar
              terbiasa dengan kontrol sentuh sebelum bertarung!
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
          {onStartTrial && (
            <button
              type="button"
              className="comic-btn btn-gold"
              style={{ flex: 1, padding: '12px 16px', borderRadius: 9, fontSize: '0.9rem' }}
              onClick={() => {
                onClose();
                onStartTrial();
              }}
            >
              <GraduationCap size={18} /> COBA SESI TRIAL DULU
            </button>
          )}
          <button
            type="button"
            className="comic-btn btn-primary"
            style={{ flex: 1, padding: '12px 16px', borderRadius: 9, fontSize: '0.9rem' }}
            onClick={onClose}
          >
            PAHAM, TUTUP PANDUAN
          </button>
        </div>
      </div>
    </div>
  );
};
