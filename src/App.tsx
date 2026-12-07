/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import {
  type DriveCamMode,
  type FarmHudSnapshot,
  GameCanvas,
  type GamePhase,
  type PedalControlsInput,
  type TelemetryRefs,
} from './components/GameCanvas';
import { GameHud } from './components/GameHud';
import { TractorViewport } from './components/TractorViewport';
import type { GearMode, ImplementId } from './game/farmingEngine';
import { gameAudio } from './game/gameAudio';
import {
  type CameraPresetId,
  CARGO_LABELS,
  type CargoId,
  LIVERY_PRESETS,
  type LiveryId,
  RIG_PARTS,
} from './rig/rigConfig';
import { tractorAudio } from './rig/tractorAudio';

const INITIAL_FARM_HUD: FarmHudSnapshot = {
  objectiveText: 'Ripe Crops in Field A! Hitch Reaper Cutter [3 / G] at Yard',
  attachedImplement: 'trolley',
  implementLowered: false,
  gearMode: 'high',
  irrigated: false,
  walletPkr: 2500,
  trolleyLoadKg: 0,
  trolleyCargoKind: null,
  harvestedWheatKg: 0,
  harvestedCaneKg: 0,
  ripePlotCount: 10,
  plowedPlotCount: 8,
  seededPlotCount: 2,
  nearbyStationId: null,
  nearbyStationName: null,
  nearbyStationHint: null,
  dumping: false,
  toastText: null,
  outcome: null,
  distanceMeters: 0,
  totalSoldKg: 0,
};

export default function App() {
  const [appMode, setAppMode] = useState<'game' | 'showcase'>('game');
  const [phase, setPhase] = useState<GamePhase>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'playing';
    }
    return 'title';
  });

  const [livery, setLivery] = useState<LiveryId>('crimson-shaan');
  const [lightsOn, setLightsOn] = useState(true);
  const [muted, setMuted] = useState(false);
  const [camMode, setCamMode] = useState<DriveCamMode>('chase');
  const [runSeed, setRunSeed] = useState(0);
  const [farmSnap, setFarmSnap] = useState<FarmHudSnapshot>(INITIAL_FARM_HUD);

  const telemetryRefs = useRef<TelemetryRefs>({
    speedEl: null,
    surfaceEl: null,
    durabilityBarEl: null,
    durabilityGhostEl: null,
    durabilityTextEl: null,
    fuelBarEl: null,
    fuelTextEl: null,
    seedBarEl: null,
    seedTextEl: null,
    minimapPlayerEl: null,
    minimapTargetEl: null,
    steeringWheelEl: null,
    clutchPedalEl: null,
    brakePedalEl: null,
    accelPedalEl: null,
  });
  const pedalsInputRef = useRef<PedalControlsInput>({
    steerOverride: null,
    accel: false,
    brake: false,
    clutch: false,
  });
  const actionTriggerRef = useRef<(() => void) | null>(null);
  const equipTriggerRef = useRef<((id: ImplementId) => void) | null>(null);
  const toggleLowerTriggerRef = useRef<(() => void) | null>(null);
  const hitchNearestTriggerRef = useRef<(() => void) | null>(null);
  const toggleGearTriggerRef = useRef<(() => void) | null>(null);
  const setGearModeTriggerRef = useRef<((mode: GearMode) => void) | null>(null);

  // Showcase-only state
  const [cargo, setCargo] = useState<CargoId>('wheat');
  const [trolleyAttached, setTrolleyAttached] = useState(true);
  const [dumpPct, setDumpPct] = useState(0);
  const [steerDeg, setSteerDeg] = useState(0);
  const [explodePct, setExplodePct] = useState(0);
  const [engineRunning, setEngineRunning] = useState(false);
  const [driveActive, setDriveActive] = useState(false);
  const [turntable, setTurntable] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('hero');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  useEffect(() => {
    if (appMode === 'showcase') {
      document.body.dataset.state = 'showcase';
      gameAudio.stopEngine();
      return;
    }
    document.body.dataset.state = phase;
    if (phase === 'playing') {
      gameAudio.startEngine();
    } else {
      gameAudio.stopEngine();
    }
  }, [phase, appMode]);

  useEffect(() => {
    gameAudio.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    return () => {
      gameAudio.dispose();
      tractorAudio.dispose();
    };
  }, []);

  const handleStartGame = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    document.body.dataset.state = 'playing';
    setAppMode('game');
    setPhase('playing');
  }, []);

  const handleRestartGame = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    document.body.dataset.state = 'playing';
    setFarmSnap(INITIAL_FARM_HUD);
    setRunSeed((s) => s + 1);
    setPhase('playing');
  }, []);

  useEffect(() => {
    if (appMode !== 'game') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (phase === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStartGame();
        }
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (phase === 'playing') setPhase('paused');
        else if (phase === 'paused') setPhase('playing');
        return;
      }

      if (e.code === 'KeyM') {
        setMuted((m) => !m);
      } else if (phase === 'playing') {
        if (e.code === 'KeyC') {
          setCamMode((m) => (m === 'chase' ? 'cab' : m === 'cab' ? 'overhead' : 'chase'));
        } else if (e.code === 'KeyH') {
          gameAudio.playHorn();
        } else if (e.code === 'KeyL') {
          setLightsOn((l) => !l);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appMode, phase, handleStartGame]);

  useEffect(() => {
    if (appMode !== 'showcase') return;
    if (engineRunning) tractorAudio.startDiesel(driveActive);
    else tractorAudio.stopDiesel();
  }, [appMode, engineRunning, driveActive]);

  if (appMode === 'showcase') {
    const activePalette = LIVERY_PRESETS[livery];
    const activePart = selectedPartId ? RIG_PARTS[selectedPartId] : null;
    const activeCargo = CARGO_LABELS[cargo];

    return (
      <main
        className="relative w-screen h-screen overflow-hidden bg-[#18181b]"
        data-livery={livery}
        data-cargo={cargo}
        data-rig-mode={trolleyAttached ? 'full-rig' : 'tractor-solo'}
      >
        <TractorViewport
          livery={livery}
          cargo={cargo}
          trolleyAttached={trolleyAttached}
          dumpPct={dumpPct}
          steerDeg={steerDeg}
          explodePct={explodePct}
          lightsOn={lightsOn}
          engineRunning={engineRunning}
          driveActive={driveActive}
          turntable={turntable}
          cameraPreset={cameraPreset}
          cameraTrigger={cameraTrigger}
          onSelectPart={setSelectedPartId}
        />

        <div className="fixed top-4 left-4 z-10 max-w-sm pointer-events-auto">
          <div className="rounded-xl bg-[#15171c]/95 border border-white/12 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <h1 className="font-display text-2xl font-bold tracking-tight text-stone-100 leading-none">
                Pakistani Heavy Tractor Rig
              </h1>
              <button
                type="button"
                onClick={() => {
                  setEngineRunning(false);
                  setDriveActive(false);
                  setAppMode('game');
                  setPhase('title');
                }}
                className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Back to Game
              </button>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-stone-400">
              <span className="text-amber-300 font-medium">{activePalette.name}</span>
              <span aria-hidden="true">·</span>
              <span>{trolleyAttached ? 'Tandem Trolley' : 'Solo Tractor'}</span>
              {trolleyAttached && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{activeCargo.weightTons}</span>
                </>
              )}
            </div>
            {activePart ? (
              <div className="mt-2 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-stone-100">{activePart.name}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedPartId(null)}
                    className="text-xs text-stone-400 hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
                <p className="mt-0.5 text-xs text-stone-400">{activePart.spec}</p>
              </div>
            ) : (
              <p className="mt-2 text-xs text-stone-400">
                Drag to orbit · Scroll to zoom · Click any rig part to inspect
              </p>
            )}
          </div>
        </div>

        <ControlDock
          collapsed={dockCollapsed}
          onToggleCollapse={() => setDockCollapsed((p) => !p)}
          livery={livery}
          onSelectLivery={setLivery}
          cargo={cargo}
          onSelectCargo={setCargo}
          trolleyAttached={trolleyAttached}
          onToggleTrolley={() => setTrolleyAttached((p) => !p)}
          dumpPct={dumpPct}
          onChangeDumpPct={setDumpPct}
          steerDeg={steerDeg}
          onChangeSteerDeg={setSteerDeg}
          explodePct={explodePct}
          onChangeExplodePct={setExplodePct}
          onResetPose={() => {
            setDumpPct(0);
            setSteerDeg(0);
            setExplodePct(0);
          }}
          cameraPreset={cameraPreset}
          onSelectCameraPreset={(p) => {
            setCameraPreset(p);
            setCameraTrigger((n) => n + 1);
          }}
          lightsOn={lightsOn}
          onToggleLights={() => setLightsOn((p) => !p)}
          engineRunning={engineRunning}
          onToggleEngine={() =>
            setEngineRunning((prev) => {
              if (prev) setDriveActive(false);
              return !prev;
            })
          }
          driveActive={driveActive}
          onToggleDrive={() =>
            setDriveActive((prev) => {
              if (!prev) setEngineRunning(true);
              return !prev;
            })
          }
          turntable={turntable}
          onToggleTurntable={() => setTurntable((p) => !p)}
          onHonkHorn={() => tractorAudio.playHorn()}
        />
      </main>
    );
  }

  return (
    <main
      className="relative w-screen h-screen overflow-hidden bg-[#181512]"
      data-livery={livery}
      data-cam-mode={camMode}
    >
      <GameCanvas
        phase={phase}
        livery={livery}
        lightsOn={lightsOn}
        camMode={camMode}
        runSeed={runSeed}
        telemetryRefs={telemetryRefs}
        pedalsInputRef={pedalsInputRef}
        actionTriggerRef={actionTriggerRef}
        equipTriggerRef={equipTriggerRef}
        toggleLowerTriggerRef={toggleLowerTriggerRef}
        hitchNearestTriggerRef={hitchNearestTriggerRef}
        toggleGearTriggerRef={toggleGearTriggerRef}
        setGearModeTriggerRef={setGearModeTriggerRef}
        onHudUpdate={setFarmSnap}
        onGameEnd={(finalSnap) => {
          setFarmSnap(finalSnap);
          setPhase('gameover');
        }}
      />

      <GameHud
        phase={phase}
        livery={livery}
        onSelectLivery={setLivery}
        onStartGame={handleStartGame}
        onOpenShowcase={() => setAppMode('showcase')}
        onPauseToggle={() => setPhase((p) => (p === 'playing' ? 'paused' : 'playing'))}
        onRestart={handleRestartGame}
        onReturnTitle={() => {
          setFarmSnap(INITIAL_FARM_HUD);
          setRunSeed((s) => s + 1);
          setPhase('title');
        }}
        onCycleCamera={() =>
          setCamMode((m) => (m === 'chase' ? 'cab' : m === 'cab' ? 'overhead' : 'chase'))
        }
        camMode={camMode}
        muted={muted}
        onToggleMute={() => setMuted((m) => !m)}
        lightsOn={lightsOn}
        onToggleLights={() => setLightsOn((l) => !l)}
        onHonkHorn={() => gameAudio.playHorn()}
        onTriggerStationAction={() => actionTriggerRef.current?.()}
        onEquipImplement={(id) => equipTriggerRef.current?.(id)}
        onToggleLowerImplement={() => toggleLowerTriggerRef.current?.()}
        onHitchNearestOrDetach={() => hitchNearestTriggerRef.current?.()}
        onToggleGearMode={() => toggleGearTriggerRef.current?.()}
        onSetGearMode={(mode) => setGearModeTriggerRef.current?.(mode)}
        farm={farmSnap}
        telemetryRefs={telemetryRefs}
        pedalsInputRef={pedalsInputRef}
      />
    </main>
  );
}
