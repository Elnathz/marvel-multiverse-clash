import { useState } from 'react';
import { CHARACTER_MAP, CHARACTERS } from './data/characters';
import { STAGES } from './data/stages';
import type { CharacterDef, GameMode, ScreenState, StageDef } from './types/game';
import { TitleScreen } from './components/TitleScreen';
import { CharacterSelect } from './components/CharacterSelect';
import { StageSelect } from './components/StageSelect';
import { BattleArena } from './components/BattleArena';

export function App() {
  const [screen, setScreen] = useState<ScreenState>('title');
  const [mode, setMode] = useState<GameMode>('2p');
  const [p1, setP1] = useState<CharacterDef>(CHARACTER_MAP['iron-man'] ?? CHARACTERS[0]);
  const [p2, setP2] = useState<CharacterDef>(CHARACTER_MAP['black-panther'] ?? CHARACTERS[1]);
  const [stage, setStage] = useState<StageDef>(STAGES[0]);

  if (screen === 'title') {
    return (
      <TitleScreen
        mode={mode}
        onSelectMode={setMode}
        onStart={() => setScreen('character-select')}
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
        onContinue={() => setScreen('stage-select')}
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
      p1={p1}
      p2={p2}
      stage={stage}
      onChangeStage={() => setScreen('stage-select')}
      onChangeFighters={() => setScreen('character-select')}
    />
  );
}

export default App;
