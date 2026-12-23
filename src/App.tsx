import { useState } from 'react';
import { CHARACTER_MAP, CHARACTERS } from './data/characters';
import { STAGES } from './data/stages';
import type { CharacterDef, GameMode, OnlineRole, ScreenState, StageDef } from './types/game';
import { TitleScreen } from './components/TitleScreen';
import { CharacterSelect } from './components/CharacterSelect';
import { StageSelect } from './components/StageSelect';
import { BattleArena } from './components/BattleArena';
import { OnlineLobby } from './components/OnlineLobby';
import { onlineRoom } from './game/onlineRoom';

function getInitialRoomCodeFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  return (params.get('room') ?? '').trim().toUpperCase();
}

export function App() {
  const initialRoom = getInitialRoomCodeFromUrl();
  const [screen, setScreen] = useState<ScreenState>(initialRoom ? 'online-lobby' : 'title');
  const [mode, setMode] = useState<GameMode>('online');
  const [onlineRole, setOnlineRole] = useState<OnlineRole>(null);
  const [p1, setP1] = useState<CharacterDef>(CHARACTER_MAP['iron-man'] ?? CHARACTERS[0]);
  const [p2, setP2] = useState<CharacterDef>(CHARACTER_MAP['black-panther'] ?? CHARACTERS[1]);
  const [stage, setStage] = useState<StageDef>(STAGES[0]);

  if (screen === 'title') {
    return (
      <TitleScreen
        mode={mode}
        onSelectMode={setMode}
        onStart={() => setScreen('character-select')}
        onStartTrialQuick={() => {
          setMode('trial');
          setOnlineRole(null);
          setScreen('character-select');
        }}
        onOpenOnline={() => {
          setMode('online');
          setScreen('online-lobby');
        }}
      />
    );
  }

  if (screen === 'online-lobby') {
    return (
      <OnlineLobby
        initialJoinCode={initialRoom}
        p1={p1}
        p2={p2}
        stage={stage}
        onSelectP1={setP1}
        onSelectP2={setP2}
        onSelectStage={setStage}
        onBack={() => {
          onlineRoom.disconnect();
          setOnlineRole(null);
          setScreen('title');
        }}
        onMatchStart={(role) => {
          setMode('online');
          setOnlineRole(role);
          setScreen('battle');
        }}
      />
    );
  }

  if (screen === 'character-select') {
    return (
      <CharacterSelect
        mode={mode}
        p1={p1}
        p2={p2}
        onSelectP1={setP1}
        onSelectP2={setP2}
        onBack={() => setScreen('title')}
        onContinue={() => {
          if (mode === 'trial') {
            setScreen('battle');
          } else {
            setScreen('stage-select');
          }
        }}
      />
    );
  }

  if (screen === 'stage-select') {
    return (
      <StageSelect
        mode={mode}
        p1={p1}
        p2={p2}
        selectedStage={stage}
        onSelectStage={setStage}
        onBack={() => setScreen('character-select')}
        onFight={() => setScreen('battle')}
      />
    );
  }

  return (
    <BattleArena
      mode={mode}
      onlineRole={onlineRole}
      p1={p1}
      p2={p2}
      stage={stage}
      onChangeStage={() => setScreen('stage-select')}
      onChangeFighters={() => {
        if (mode === 'online') {
          setScreen('online-lobby');
        } else {
          setScreen('character-select');
        }
      }}
      onExitToMenu={() => {
        onlineRoom.disconnect();
        setOnlineRole(null);
        setScreen('title');
      }}
    />
  );
}

export default App;
