import { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  type CameraPresetId,
  CARGO_LABELS,
  type CargoId,
  LIVERY_PRESETS,
  type LiveryId,
} from '../rig/rigConfig';

type DockTab = 'livery' | 'articulation' | 'camera';

export interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  livery: LiveryId;
  onSelectLivery: (id: LiveryId) => void;
  cargo: CargoId;
  onSelectCargo: (id: CargoId) => void;
  trolleyAttached: boolean;
  onToggleTrolley: () => void;
  dumpPct: number;
  onChangeDumpPct: (val: number) => void;
  steerDeg: number;
  onChangeSteerDeg: (val: number) => void;
  explodePct: number;
  onChangeExplodePct: (val: number) => void;
  onResetPose: () => void;
  cameraPreset: CameraPresetId;
  onSelectCameraPreset: (id: CameraPresetId) => void;
  lightsOn: boolean;
  onToggleLights: () => void;
  engineRunning: boolean;
  onToggleEngine: () => void;
  driveActive: boolean;
  onToggleDrive: () => void;
  turntable: boolean;
  onToggleTurntable: () => void;
  onHonkHorn: () => void;
}

export function ControlDock(props: ControlDockProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('livery');

  const tabClass = (tab: DockTab) =>
    `px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
      activeTab === tab
        ? 'bg-amber-500 text-stone-950 font-semibold'
        : 'text-stone-300 hover:text-white hover:bg-white/10'
    }`;

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none"
      style={{ width: 'min(1040px, 95vw)' }}
    >
      {/* Collapse / Expand Toggle Handle */}
      <button
        type="button"
        onClick={props.onToggleCollapse}
        aria-expanded={!props.collapsed}
        aria-label={props.collapsed ? 'Show Controls' : 'Hide Controls'}
        className="pointer-events-auto mb-1.5 px-3.5 py-1.5 rounded-t-lg rounded-b-sm bg-[#16181d]/95 border border-white/15 text-xs font-medium text-stone-200 hover:text-white hover:border-amber-400/50 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
      >
        {props.collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
            <span>Show Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5 text-amber-400" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      {/* Main Solid Obsidian Control Dock (no backdrop-blur over WebGL) */}
      {!props.collapsed && (
        <section
          aria-label="Rig Controls"
          className="pointer-events-auto w-full rounded-xl bg-[#15171c]/95 border border-white/12 shadow-2xl p-3 sm:p-3.5"
        >
          {/* Dock Header Row: Tabs + Quick Rig Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-white/10">
            <div className="flex items-center gap-1 bg-black/40 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setActiveTab('livery')}
                className={tabClass('livery')}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Livery &amp; Load</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('articulation')}
                className={tabClass('articulation')}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Articulation</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('camera')}
                className={tabClass('camera')}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Camera &amp; Drive</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={props.onToggleLights}
                aria-pressed={props.lightsOn}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                  props.lightsOn
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                    : 'bg-white/5 border-white/10 text-stone-300 hover:text-white'
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>Lights</span>
              </button>

              <button
                type="button"
                onClick={props.onToggleEngine}
                aria-pressed={props.engineRunning}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                  props.engineRunning
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    : 'bg-white/5 border-white/10 text-stone-300 hover:text-white'
                }`}
              >
                {props.engineRunning ? (
                  <Square className="w-3 h-3 fill-current" />
                ) : (
                  <Play className="w-3 h-3 fill-current" />
                )}
                <span>{props.engineRunning ? 'Stop Engine' : 'Start Engine'}</span>
              </button>

              <button
                type="button"
                onClick={props.onHonkHorn}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-white/10 bg-white/5 text-stone-200 hover:bg-amber-500/20 hover:border-amber-400/50 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Horn</span>
              </button>
            </div>
          </div>

          {/* Tab 1: Livery & Load */}
          {activeTab === 'livery' && (
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
              {/* Livery Finishes */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-stone-400 mr-0.5 whitespace-nowrap">Finish</span>
                {(Object.keys(LIVERY_PRESETS) as LiveryId[]).map((id) => {
                  const p = LIVERY_PRESETS[id];
                  const active = props.livery === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => props.onSelectLivery(id)}
                      aria-pressed={active}
                      className={`px-2.5 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                        active
                          ? 'bg-white/15 border-amber-400 text-white font-semibold'
                          : 'bg-black/30 border-white/10 text-stone-300 hover:border-white/30'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-3 h-3 rounded-sm border border-white/30 shrink-0"
                        style={{ backgroundColor: p.swatchHex }}
                      />
                      <span>{p.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Hitch & Cargo */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={props.onToggleTrolley}
                  aria-pressed={props.trolleyAttached}
                  className={`px-2.5 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    props.trolleyAttached
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200 font-medium'
                      : 'bg-black/30 border-white/10 text-stone-300 hover:border-white/30'
                  }`}
                >
                  {props.trolleyAttached ? 'Full Rig' : 'Tractor Solo'}
                </button>

                {props.trolleyAttached &&
                  (Object.keys(CARGO_LABELS) as CargoId[]).map((cid) => {
                    const active = props.cargo === cid;
                    const shortLabel =
                      cid === 'wheat'
                        ? 'Wheat'
                        : cid === 'sugarcane'
                          ? 'Sugarcane'
                          : cid === 'bricks'
                            ? 'Bricks'
                            : 'Empty';
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => props.onSelectCargo(cid)}
                        aria-pressed={active}
                        className={`px-2.5 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-white/15 border-amber-400 text-white font-semibold'
                            : 'bg-black/30 border-white/10 text-stone-300 hover:border-white/30'
                        }`}
                      >
                        {shortLabel}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Tab 2: Articulation Sliders */}
          {activeTab === 'articulation' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              <div className="md:col-span-3 flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="dump-slider" className="text-stone-300">
                    Dump Bed Lift
                  </label>
                  <span className="font-mono-tabular text-amber-300">{props.dumpPct}%</span>
                </div>
                <input
                  id="dump-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={props.dumpPct}
                  disabled={!props.trolleyAttached}
                  onChange={(e) => props.onChangeDumpPct(Number(e.target.value))}
                  className="rig-slider w-full disabled:opacity-40"
                />
              </div>

              <div className="md:col-span-4 flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="steer-slider" className="text-stone-300">
                    Front Axle Steer
                  </label>
                  <span className="font-mono-tabular text-amber-300">
                    {props.steerDeg > 0 ? `+${props.steerDeg}°` : `${props.steerDeg}°`}
                  </span>
                </div>
                <input
                  id="steer-slider"
                  type="range"
                  min={-30}
                  max={30}
                  value={props.steerDeg}
                  onChange={(e) => props.onChangeSteerDeg(Number(e.target.value))}
                  className="rig-slider w-full"
                />
              </div>

              <div className="md:col-span-3 flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="explode-slider" className="text-stone-300">
                    Exploded View
                  </label>
                  <span className="font-mono-tabular text-amber-300">{props.explodePct}%</span>
                </div>
                <input
                  id="explode-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={props.explodePct}
                  onChange={(e) => props.onChangeExplodePct(Number(e.target.value))}
                  className="rig-slider w-full"
                />
              </div>

              <div className="md:col-span-2 flex md:justify-end">
                <button
                  type="button"
                  onClick={props.onResetPose}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-white/15 bg-white/5 text-stone-200 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Pose</span>
                </button>
              </div>
            </div>
          )}

          {/* Tab 3: Camera & Drive */}
          {activeTab === 'camera' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-stone-400 mr-1 whitespace-nowrap">Camera</span>
                {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((cid) => {
                  const active = props.cameraPreset === cid;
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => props.onSelectCameraPreset(cid)}
                      aria-pressed={active}
                      className={`px-3 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-white/15 border-amber-400 text-white font-semibold'
                          : 'bg-black/30 border-white/10 text-stone-300 hover:border-white/30'
                      }`}
                    >
                      {CAMERA_PRESETS[cid].label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={props.onToggleDrive}
                  aria-pressed={props.driveActive}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    props.driveActive
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                      : 'bg-black/30 border-white/10 text-stone-300 hover:border-white/30'
                  }`}
                >
                  {props.driveActive ? 'Wheel Roll: On' : 'Wheel Roll: Off'}
                </button>

                <button
                  type="button"
                  onClick={props.onToggleTurntable}
                  aria-pressed={props.turntable}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    props.turntable
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                      : 'bg-black/30 border-white/10 text-stone-300 hover:border-white/30'
                  }`}
                >
                  {props.turntable ? 'Turntable: On' : 'Turntable: Off'}
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
