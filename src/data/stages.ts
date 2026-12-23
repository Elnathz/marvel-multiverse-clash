import type { FactionInfo, StageDef } from '../types/game';

export const FACTIONS: FactionInfo[] = [
  {
    id: 'avengers',
    name: 'Avengers',
    shortName: 'AVENGERS',
    color: '#E62429',
    accent: '#FFD166',
    motto: "Earth's Mightiest Heroes",
  },
  {
    id: 'thunderbolts',
    name: 'Thunderbolts*',
    shortName: 'THUNDERBOLTS',
    color: '#F59E0B',
    accent: '#E2E8F0',
    motto: 'Assembled From The Shadows',
  },
  {
    id: 'xmen',
    name: 'X-Men',
    shortName: 'X-MEN',
    color: '#FACC15',
    accent: '#2563EB',
    motto: 'Mutant & Proud',
  },
  {
    id: 'fantastic4',
    name: 'Fantastic Four',
    shortName: 'FANTASTIC 4',
    color: '#0EA5E9',
    accent: '#F8FAFC',
    motto: 'First Family of the Multiverse',
  },
  {
    id: 'guardians',
    name: 'Guardians of the Galaxy',
    shortName: 'GUARDIANS',
    color: '#A855F7',
    accent: '#FB923C',
    motto: 'Cosmic Outlaws & Saviors',
  },
  {
    id: 'wakanda',
    name: 'Wakanda',
    shortName: 'WAKANDA',
    color: '#8B5CF6',
    accent: '#F59E0B',
    motto: 'Wakanda Forever',
  },
];

export const STAGES: StageDef[] = [
  {
    id: 'earth-616',
    code: 'EARTH-616',
    name: 'Avengers Tower Rooftop',
    universeTitle: 'The Sacred Timeline',
    location: 'Midtown Manhattan, New York',
    description:
      'Helipad legendaris di puncak Avengers Tower dengan latar langit malam Manhattan dan patroli Quinjet.',
    gimmickName: 'Stark Arc Core Drop',
    gimmickDesc:
      'Setiap 14 detik, Arc Energy Core muncul di tengah arena — ambil untuk +30% Ult Meter & +70 HP.',
    skyTop: '#081126',
    skyBottom: '#1B365D',
    accentColor: '#38BDF8',
    floorColor: '#1E293B',
    floorTopColor: '#38BDF8',
    platforms: [
      { x: 210, y: 470, w: 230, h: 18 },
      { x: 840, y: 470, w: 230, h: 18 },
      { x: 515, y: 360, w: 250, h: 18 },
    ],
  },
  {
    id: 'earth-828',
    code: 'EARTH-828',
    name: 'Baxter Building Launchpad',
    universeTitle: 'Retro-Future First Steps',
    location: '1960s Futuristic Manhattan',
    description:
      'Landasan roket retro-futuristik milik Fantastic Four dengan menara krom dan monorel langit biru-oranye.',
    gimmickName: 'Cosmic Boost Thrusters',
    gimmickDesc:
      'Platform kiri & kanan dilengkapi thruster peluncur yang melontarkan petarung tinggi ke udara untuk kombo aerial.',
    skyTop: '#0C4A6E',
    skyBottom: '#FB923C',
    accentColor: '#38BDF8',
    floorColor: '#1E3A5F',
    floorTopColor: '#F8FAFC',
    platforms: [
      { x: 165, y: 485, w: 210, h: 18, bouncy: true },
      { x: 905, y: 485, w: 210, h: 18, bouncy: true },
      { x: 470, y: 350, w: 340, h: 18 },
    ],
  },
  {
    id: 'earth-10005',
    code: 'EARTH-10005',
    name: 'X-Mansion Danger Room',
    universeTitle: 'Mutant Legacy Universe',
    location: 'Westchester, New York',
    description:
      'Ruang simulasi tempur holografis Xavier dengan proyektor Cerebro dan ancaman Sentinel aktif.',
    gimmickName: 'Sentinel Laser Sweep',
    gimmickDesc:
      'Secara berkala Sentinel menembakkan laser pemindai di lantai arena — lompat ke platform untuk menghindar!',
    skyTop: '#0F172A',
    skyBottom: '#1E293B',
    accentColor: '#FACC15',
    floorColor: '#111827',
    floorTopColor: '#FACC15',
    platforms: [
      { x: 190, y: 455, w: 260, h: 18 },
      { x: 830, y: 455, w: 260, h: 18 },
      { x: 525, y: 335, w: 230, h: 18 },
    ],
  },
  {
    id: 'earth-96283',
    code: 'EARTH-96283',
    name: 'Queensboro Bridge & Daily Bugle',
    universeTitle: 'Classic Web-Slinger Skyline',
    location: 'Golden Hour New York',
    description:
      'Senja keemasan di atas Jembatan Queensboro dan atap Daily Bugle dengan kabel suspensi baja.',
    gimmickName: 'Web-Tension Bridge Cables',
    gimmickDesc:
      'Kabel suspensi tengah bertindak sebagai pegas elastis yang memantulkan fighter untuk serangan terjun.',
    skyTop: '#3B0D11',
    skyBottom: '#F59E0B',
    accentColor: '#EF4444',
    floorColor: '#292524',
    floorTopColor: '#F59E0B',
    platforms: [
      { x: 220, y: 465, w: 220, h: 18 },
      { x: 840, y: 465, w: 220, h: 18 },
      { x: 495, y: 375, w: 290, h: 16, bouncy: true },
    ],
  },
];
