import type { MutableRefObject } from 'react';
import {
  Camera,
  Droplets,
  Fuel,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Sprout,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  DriveCamMode,
  FarmHudSnapshot,
  GamePhase,
  PedalControlsInput,
  TelemetryRefs,
} from './GameCanvas';
import { FARM_FIELDS, type GearMode, type ImplementId } from '../game/farmingEngine';
import {
  CANAL_HALF_WIDTH,
  CANAL_X,
  WORLD_BUILDINGS,
} from '../game/worldData';
import { LIVERY_PRESETS, type LiveryId } from '../rig/rigConfig';

export interface GameHudProps {
  phase: GamePhase;
  livery: LiveryId;
  onSelectLivery: (id: LiveryId) => void;
  onStartGame: () => void;
  onOpenShowcase: () => void;
  onPauseToggle: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onCycleCamera: () => void;
  camMode: DriveCamMode;
  muted: boolean;
  onToggleMute: () => void;
  lightsOn: boolean;
  onToggleLights: () => void;
  onHonkHorn: () => void;
  onTriggerStationAction: () => void;
  onEquipImplement: (id: ImplementId) => void;
  onToggleLowerImplement: () => void;
  onHitchNearestOrDetach: () => void;
  onToggleGearMode: () => void;
  onSetGearMode: (mode: GearMode) => void;
  farm: FarmHudSnapshot;
  telemetryRefs: MutableRefObject<TelemetryRefs>;
  pedalsInputRef: MutableRefObject<PedalControlsInput>;
}

const mapCoord = (v: number) => 60 + (v / 75) * 54;

const IMPLEMENT_SLOTS: { id: Exclude<ImplementId, 'none'>; key: string; label: string }[] = [
  { id: 'plow', key: '1', label: 'Plow' },
  { id: 'seeder', key: '2', label: 'Seeder' },
  { id: 'harvester', key: '3', label: 'Cutter' },
  { id: 'trolley', key: '4', label: 'Trolley' },
];

const GEAR_SLOTS: { id: GearMode; code: string; title: string }[] = [
  { id: 'reverse', code: 'R', title: 'Reverse Gear' },
  { id: 'neutral', code: 'N', title: 'Neutral (Free Coast)' },
  { id: 'low', code: 'L', title: 'Low 4WD Field Torque' },
  { id: 'high', code: 'H', title: 'High Road Cruise' },
];

export function GameHud(props: GameHudProps) {
  // =========================================================================
  // 1. TITLE SCREEN (Live World Camera Tour + Negative-Space Lockup)
  // =========================================================================
  if (props.phase === 'title') {
    return (
      <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 sm:p-10">
        <div className="max-w-lg pointer-events-auto">
          <svg
            viewBox="0 0 360 88"
            className="w-72 sm:w-88 h-auto drop-shadow-[0_4px_14px_rgba(0,0,0,0.65)]"
            aria-label="Punjab Haulage Farming Simulator"
          >
            <path
              d="M8 14 L34 4 L326 4 L352 14 L352 74 L326 84 L34 84 L8 74 Z"
              fill="rgba(22, 19, 16, 0.9)"
              stroke="#f59e0b"
              strokeWidth="2.5"
            />
            <path
              d="M16 20 L36 12 L324 12 L344 20 L344 68 L324 76 L36 76 L16 68 Z"
              fill="none"
              stroke="#059669"
              strokeWidth="1.2"
              strokeDasharray="6 4"
            />
            <circle cx="44" cy="44" r="16" fill="#065f46" stroke="#fbbf24" strokeWidth="1.5" />
            <circle cx="43" cy="44" r="9.5" fill="#fef08a" />
            <circle cx="46.5" cy="42.5" r="7.8" fill="#065f46" />
            <polygon
              points="50,38 51.5,42 55.5,42 52.3,44.5 53.5,48.5 50,46 46.5,48.5 47.7,44.5 44.5,42 48.5,42"
              fill="#fef08a"
            />
            <text
              x="76"
              y="42"
              fill="#fef3c7"
              fontSize="30"
              fontWeight="700"
              fontFamily="Barlow Condensed, sans-serif"
              letterSpacing="1.2"
            >
              PUNJAB KISAN SIM
            </text>
            <text
              x="76"
              y="63"
              fill="#fbbf24"
              fontSize="11"
              fontWeight="600"
              fontFamily="Plus Jakarta Sans, sans-serif"
              letterSpacing="1.3"
            >
              TRACTOR FARMING &amp; MANDI HAULAGE
            </text>
          </svg>

          <div className="mt-5 bg-[#161310]/88 border border-amber-500/35 rounded-lg p-3.5 shadow-2xl">
            <div className="text-xs font-medium text-amber-200/90 mb-2">
              Select Tractor Rig Finish
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(LIVERY_PRESETS) as LiveryId[]).map((id) => {
                const p = LIVERY_PRESETS[id];
                const active = props.livery === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => props.onSelectLivery(id)}
                    aria-pressed={active}
                    className={`px-2.5 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                      active
                        ? 'bg-amber-500/25 border-amber-400 text-white font-semibold'
                        : 'bg-black/40 border-white/15 text-stone-300 hover:border-white/35'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-sm border border-white/40"
                      style={{ backgroundColor: p.swatchHex }}
                    />
                    <span>{p.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={props.onStartGame}
                className="px-6 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-lg font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap flex items-center gap-2 shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Drive Tractor</span>
              </button>

              <button
                type="button"
                onClick={props.onOpenShowcase}
                className="px-4 py-2.5 rounded-md bg-black/50 hover:bg-black/70 border border-white/20 text-stone-200 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Inspect 3D Model
              </button>
            </div>
          </div>
        </div>

        <p className="w-fit px-3 py-1.5 rounded bg-[#161310]/85 border border-amber-500/25 text-xs sm:text-sm text-stone-100 tracking-wide shadow-lg">
          WASD / Steering &amp; Pedals · Q Clutch · Space Brake · 1-4 Tool · T PTO · G Hitch · Shift Gear · E Station · C Cab Cam
        </p>
      </div>
    );
  }

  // =========================================================================
  // 2. PLAYING FARMING HUD (Perimeter Clusters, >= 85% Unobstructed Viewport)
  // =========================================================================
  if (props.phase === 'playing') {
    const farm = props.farm;
    const readyHarvestKg = farm.harvestedWheatKg + farm.harvestedCaneKg;
    const isPtoImplement =
      farm.attachedImplement === 'plow' ||
      farm.attachedImplement === 'seeder' ||
      farm.attachedImplement === 'harvester';

    return (
      <div className="fixed inset-0 z-10 pointer-events-none">
        {/* Top-Left Cluster: Guided Farm Objective, Wallet & Station Prompt */}
        <div className="fixed top-3.5 left-3.5 max-w-xs sm:max-w-sm pointer-events-auto">
          <div className="bg-[#171411]/90 border border-amber-500/40 rounded-lg px-3.5 py-2.5 shadow-xl">
            <div className="flex items-center justify-between gap-3 text-[11px] uppercase tracking-wider font-semibold">
              <span className="text-amber-300/95">Kisan Farm Ledger</span>
              <span className="font-mono-tabular text-emerald-300">
                PKR {farm.walletPkr.toLocaleString()}
              </span>
            </div>

            <div className="mt-1 font-display text-lg font-bold text-stone-100 leading-snug">
              {farm.objectiveText}
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-300">
              <span>
                Trolley:{' '}
                <strong className="font-mono-tabular text-amber-200">
                  {farm.trolleyLoadKg} kg
                </strong>
                {farm.trolleyCargoKind ? ` (${farm.trolleyCargoKind})` : ''}
              </span>
              {readyHarvestKg > 0 && (
                <span className="text-emerald-300 font-mono-tabular">
                  Sacks: {readyHarvestKg} kg
                </span>
              )}
              <span className={farm.irrigated ? 'text-cyan-300 font-semibold' : 'text-stone-400'}>
                <Droplets className="inline w-3 h-3 mr-0.5 -mt-0.5" />
                {farm.irrigated ? 'Tubewell ON' : 'Tubewell OFF'}
              </span>
            </div>

            <div className="mt-1 flex items-center gap-3 text-[11px] text-stone-400 font-mono-tabular">
              <span>Ripe: {farm.ripePlotCount}</span>
              <span>Plowed: {farm.plowedPlotCount}</span>
              <span>Growing: {farm.seededPlotCount}</span>
            </div>

            {farm.nearbyStationName && !farm.dumping && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  props.onTriggerStationAction();
                }}
                className="mt-2 w-full py-1.5 px-3 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-xs transition-colors cursor-pointer text-left"
              >
                {farm.nearbyStationName}: {farm.nearbyStationHint}
              </button>
            )}

            {farm.toastText && !farm.nearbyStationName && (
              <div className="mt-2 py-1 px-2.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-medium">
                {farm.toastText}
              </div>
            )}
          </div>
        </div>

        {/* Top-Right Cluster: World Minimap + Compact Icon Strip */}
        <div className="fixed top-3.5 right-3.5 flex flex-col items-end gap-2 pointer-events-auto">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                props.onToggleMute();
              }}
              aria-label={props.muted ? 'Unmute Audio [M]' : 'Mute Audio [M]'}
              title="Mute [M]"
              className="w-9 h-9 rounded-md bg-[#171411]/90 border border-amber-500/35 text-stone-200 hover:border-amber-400 flex items-center justify-center cursor-pointer"
            >
              {props.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                props.onCycleCamera();
              }}
              aria-label={`Camera View: ${props.camMode} [C]`}
              title={`Camera: ${props.camMode} [C]`}
              className="w-9 h-9 rounded-md bg-[#171411]/90 border border-amber-500/35 text-stone-200 hover:border-amber-400 flex items-center justify-center cursor-pointer"
            >
              <Camera className="w-4 h-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                props.onPauseToggle();
              }}
              aria-label="Pause Game [P]"
              title="Pause [P]"
              className="w-9 h-9 rounded-md bg-[#171411]/90 border border-amber-500/35 text-stone-200 hover:border-amber-400 flex items-center justify-center cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          <div
            className="w-28 h-28 sm:w-32 sm:h-32 rounded-lg bg-[#171411]/90 border border-amber-500/40 p-1 shadow-xl"
            aria-label="Village and Farm Map"
          >
            <svg viewBox="0 0 120 120" className="w-full h-full rounded bg-[#2c251e]">
              {/* Farm Fields */}
              {FARM_FIELDS.map((f) => (
                <rect
                  key={f.id}
                  x={mapCoord(f.originX)}
                  y={mapCoord(f.originZ)}
                  width={(f.cols * f.cellW * 54) / 75}
                  height={(f.rows * f.cellD * 54) / 75}
                  fill="#4d7c0f"
                  opacity={0.75}
                />
              ))}
              {/* Canal */}
              <rect
                x={mapCoord(CANAL_X - CANAL_HALF_WIDTH)}
                y={0}
                width={mapCoord(CANAL_HALF_WIDTH) - mapCoord(-CANAL_HALF_WIDTH)}
                height={120}
                fill="#0f766e"
              />
              {/* Roads */}
              <rect x={8} y={56} width={104} height={8} fill="#44403c" />
              <rect x={76} y={40} width={22} height={40} fill="none" stroke="#57534e" strokeWidth="5" />
              <rect x={26} y={42} width={22} height={36} fill="none" stroke="#856546" strokeWidth="4" />

              {WORLD_BUILDINGS.map((b) => (
                <rect
                  key={b.id}
                  x={mapCoord(b.x - b.halfW)}
                  y={mapCoord(b.z - b.halfD)}
                  width={Math.max(3, (b.halfW * 2 * 54) / 75)}
                  height={Math.max(3, (b.halfD * 2 * 54) / 75)}
                  fill="#a8a29e"
                />
              ))}

              <circle
                ref={(el) => {
                  props.telemetryRefs.current.minimapTargetEl = el;
                }}
                cx={60}
                cy={60}
                r={5}
                fill="#34d399"
                stroke="#111827"
                strokeWidth={1.5}
              />

              <g
                ref={(el) => {
                  props.telemetryRefs.current.minimapPlayerEl = el;
                }}
                transform="translate(47, 60)"
              >
                <polygon points="6,0 -4,-4 -2,0 -4,4" fill="#f59e0b" stroke="#111827" strokeWidth="1" />
              </g>
            </svg>
          </div>
        </div>

        {/* Bottom-Left Cluster: Interactive Rotary Tractor Steering Wheel */}
        <div className="fixed bottom-3.5 left-3.5 flex flex-col items-center gap-1 pointer-events-auto select-none">
          <div
            role="slider"
            aria-label="Tractor Steering Wheel"
            aria-valuemin={-100}
            aria-valuemax={100}
            aria-valuenow={0}
            data-testid="hud-steering-wheel"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const rect = e.currentTarget.getBoundingClientRect();
              const dx = e.clientX - (rect.left + rect.width / 2);
              const val = Math.max(-1, Math.min(1, -dx / (rect.width * 0.32)));
              props.pedalsInputRef.current.steerOverride = val;
            }}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const dx = e.clientX - (rect.left + rect.width / 2);
              const val = Math.max(-1, Math.min(1, -dx / (rect.width * 0.32)));
              props.pedalsInputRef.current.steerOverride = val;
            }}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              props.pedalsInputRef.current.steerOverride = null;
            }}
            onPointerCancel={() => {
              props.pedalsInputRef.current.steerOverride = null;
            }}
            onLostPointerCapture={() => {
              props.pedalsInputRef.current.steerOverride = null;
            }}
            className="w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-[#171411]/88 border-2 border-amber-500/50 shadow-2xl flex items-center justify-center cursor-grab active:cursor-grabbing touch-none"
          >
            <svg viewBox="0 0 112 112" className="w-full h-full pointer-events-none">
              <g
                ref={(el) => {
                  props.telemetryRefs.current.steeringWheelEl = el;
                }}
              >
                {/* Heavy Metallic Spokes */}
                <line x1="56" y1="56" x2="20" y2="35" stroke="#57534e" strokeWidth="8" strokeLinecap="round" />
                <line x1="56" y1="56" x2="92" y2="35" stroke="#57534e" strokeWidth="8" strokeLinecap="round" />
                <line x1="56" y1="56" x2="56" y2="97" stroke="#57534e" strokeWidth="9" strokeLinecap="round" />
                <line x1="56" y1="56" x2="20" y2="35" stroke="#a8a29e" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
                <line x1="56" y1="56" x2="92" y2="35" stroke="#a8a29e" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
                <line x1="56" y1="56" x2="56" y2="97" stroke="#a8a29e" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
                {/* Outer Heavy Rubber Grip Rim */}
                <circle cx="56" cy="56" r="42" fill="none" stroke="#181512" strokeWidth="11" />
                <circle cx="56" cy="56" r="42" fill="none" stroke="#44403c" strokeWidth="8.5" />
                <circle cx="56" cy="56" r="42" fill="none" stroke="#d6d3d1" strokeWidth="1.2" strokeDasharray="7 14" opacity="0.38" />
                {/* Top Center Marker & Brass Spinner Knob */}
                <rect x="53" y="9" width="6" height="9" rx="1.5" fill="#f59e0b" />
                <circle cx="86" cy="27" r="7.5" fill="#d97706" stroke="#fde68a" strokeWidth="1.5" />
                <circle cx="86" cy="27" r="2.6" fill="#fef3c7" />
                {/* Center Horn Crest */}
                <circle cx="56" cy="56" r="14" fill="#292524" stroke="#f59e0b" strokeWidth="2.2" />
                <circle cx="56" cy="56" r="6" fill="#dc2626" stroke="#fde68a" strokeWidth="1.2" />
              </g>
            </svg>
          </div>
          <span className="px-2.5 py-0.5 rounded bg-[#171411]/90 border border-amber-500/35 text-[10px] font-semibold tracking-wider text-amber-200/95 shadow">
            STEER [A / D] · DRAG WHEEL
          </span>
        </div>

        {/* Bottom-Center Compact Implement & PTO Control Bar */}
        <div className="fixed bottom-3.5 left-1/2 -translate-x-1/2 hidden sm:block pointer-events-auto">
          <div className="bg-[#171411]/90 border border-amber-500/40 rounded-lg px-2 py-1.5 shadow-xl flex items-center gap-1">
            {IMPLEMENT_SLOTS.map((slot) => {
              const active = farm.attachedImplement === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    props.onEquipImplement(slot.id);
                  }}
                  aria-pressed={active}
                  className={`px-2.5 py-1.5 rounded border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-amber-500 border-amber-300 text-stone-950 font-bold'
                      : 'bg-white/5 border-white/15 text-stone-200 hover:border-amber-400/60'
                  }`}
                >
                  <span className="opacity-70 mr-1">[{slot.key}]</span>
                  <span>{slot.label}</span>
                </button>
              );
            })}

            <div className="w-px h-5 bg-white/15 mx-0.5 hidden sm:block" />

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                props.onToggleLowerImplement();
              }}
              aria-pressed={farm.implementLowered}
              disabled={!isPtoImplement}
              className={`px-2.5 py-1.5 rounded border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                !isPtoImplement
                  ? 'bg-white/5 border-white/10 text-stone-500 cursor-not-allowed'
                  : farm.implementLowered
                    ? 'bg-emerald-500 border-emerald-300 text-stone-950'
                    : 'bg-white/10 border-amber-400/50 text-amber-200 hover:bg-amber-500/20'
              }`}
            >
              [T] {farm.implementLowered ? 'PTO Working' : 'Lower Tool'}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                props.onHitchNearestOrDetach();
              }}
              className="px-2 py-1.5 rounded border border-white/15 bg-white/5 hover:bg-white/10 text-xs text-stone-300 cursor-pointer whitespace-nowrap"
            >
              [G] {farm.attachedImplement === 'none' ? 'Hitch' : 'Drop'}
            </button>
          </div>
        </div>

        {/* Bottom-Right Cluster: Speed, R/N/L/H Gears, Fuel/Seeds, Durability & Clutch/Brake/Accel Pedals */}
        <div className="fixed bottom-3.5 right-3.5 pointer-events-auto select-none">
          <div className="bg-[#171411]/92 border border-amber-500/40 rounded-lg px-3.5 py-2.5 shadow-xl w-[256px]">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <span
                  ref={(el) => {
                    props.telemetryRefs.current.speedEl = el;
                  }}
                  className="font-display text-4xl font-bold font-mono-tabular text-stone-100 leading-none"
                >
                  0
                </span>
                <span className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">
                  KM/H
                </span>
              </div>

              <div className="flex flex-col items-end">
                <span
                  ref={(el) => {
                    props.telemetryRefs.current.surfaceEl = el;
                  }}
                  className="text-xs font-medium text-stone-300"
                >
                  GT Asphalt
                </span>
                <div className="mt-1 flex items-center gap-1" role="group" aria-label="Gearbox Selector">
                  {GEAR_SLOTS.map((g) => {
                    const active = farm.gearMode === g.id;
                    const activeClass =
                      g.id === 'reverse'
                        ? 'bg-rose-500 border-rose-300 text-white'
                        : g.id === 'neutral'
                          ? 'bg-sky-500 border-sky-300 text-stone-950'
                          : g.id === 'low'
                            ? 'bg-amber-500 border-amber-300 text-stone-950'
                            : 'bg-emerald-500 border-emerald-300 text-stone-950';
                    return (
                      <button
                        key={g.id}
                        type="button"
                        tabIndex={-1}
                        title={`${g.title} [Shift]`}
                        aria-pressed={active}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          props.onSetGearMode(g.id);
                        }}
                        className={`w-6 h-5 rounded text-[11px] font-bold font-mono-tabular border cursor-pointer transition-colors ${
                          active
                            ? activeClass
                            : 'bg-black/45 border-white/15 text-stone-300 hover:border-amber-400/60'
                        }`}
                      >
                        {g.code}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Diesel Fuel, Seed Hopper & Durability Compact Meters */}
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              <div>
                <div className="flex items-center justify-between text-[10px] text-stone-400 mb-0.5">
                  <span className="flex items-center gap-0.5">
                    <Fuel className="w-2.5 h-2.5 text-amber-400" />
                    Fuel
                  </span>
                  <span
                    ref={(el) => {
                      props.telemetryRefs.current.fuelTextEl = el;
                    }}
                    className="font-mono-tabular text-stone-200"
                  >
                    100%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded bg-black/60 overflow-hidden border border-white/10">
                  <div
                    ref={(el) => {
                      props.telemetryRefs.current.fuelBarEl = el;
                    }}
                    className="h-full bg-amber-400"
                    style={{ width: '100%' }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[10px] text-stone-400 mb-0.5">
                  <span className="flex items-center gap-0.5">
                    <Sprout className="w-2.5 h-2.5 text-emerald-400" />
                    Seed
                  </span>
                  <span
                    ref={(el) => {
                      props.telemetryRefs.current.seedTextEl = el;
                    }}
                    className="font-mono-tabular text-stone-200"
                  >
                    100%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded bg-black/60 overflow-hidden border border-white/10">
                  <div
                    ref={(el) => {
                      props.telemetryRefs.current.seedBarEl = el;
                    }}
                    className="h-full bg-emerald-400"
                    style={{ width: '100%' }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[10px] text-stone-400 mb-0.5">
                  <span>Rig</span>
                  <span
                    ref={(el) => {
                      props.telemetryRefs.current.durabilityTextEl = el;
                    }}
                    className="font-mono-tabular text-stone-200"
                  >
                    100%
                  </span>
                </div>
                <div className="relative h-1.5 w-full rounded bg-black/60 overflow-hidden border border-white/10">
                  <div
                    ref={(el) => {
                      props.telemetryRefs.current.durabilityGhostEl = el;
                    }}
                    className="absolute inset-y-0 left-0 bg-amber-300/60"
                    style={{ width: '100%' }}
                  />
                  <div
                    ref={(el) => {
                      props.telemetryRefs.current.durabilityBarEl = el;
                    }}
                    className="absolute inset-y-0 left-0 bg-emerald-500"
                    style={{ width: '100%' }}
                  />
                </div>
              </div>
            </div>

            {/* Sculpted Heavy-Duty Tractor Foot Pedals: Clutch [Q], Brake [Space], Accelerator [W] */}
            <div className="mt-2.5 pt-2 border-t border-white/10 grid grid-cols-3 gap-2 items-end">
              <button
                ref={(el) => {
                  props.telemetryRefs.current.clutchPedalEl = el;
                }}
                type="button"
                tabIndex={-1}
                data-pedal="clutch"
                data-pressed="false"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  props.pedalsInputRef.current.clutch = true;
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  props.pedalsInputRef.current.clutch = false;
                  e.currentTarget.blur();
                }}
                onPointerCancel={() => {
                  props.pedalsInputRef.current.clutch = false;
                }}
                onLostPointerCapture={() => {
                  props.pedalsInputRef.current.clutch = false;
                }}
                className="relative h-[68px] rounded-t-md rounded-b-xl bg-gradient-to-b from-[#33302c] to-[#1b1917] border-2 border-stone-500/75 shadow-[0_5px_0_#0c0a09] data-[pressed=true]:from-sky-900/80 data-[pressed=true]:to-sky-950/90 data-[pressed=true]:border-sky-300 data-[pressed=true]:shadow-[0_1px_0_#0c0a09] flex flex-col items-center justify-between py-1.5 px-1 cursor-pointer touch-none transition-colors"
              >
                <span className="text-[10px] font-bold tracking-wider text-stone-100">CLUTCH</span>
                <span className="w-4/5 flex flex-col gap-1" aria-hidden="true">
                  <span className="h-1 w-full bg-stone-500/75 rounded-sm" />
                  <span className="h-1 w-full bg-stone-500/75 rounded-sm" />
                  <span className="h-1 w-full bg-stone-500/75 rounded-sm" />
                </span>
                <span className="text-[9px] font-mono-tabular text-sky-200/85">[Q]</span>
              </button>

              <button
                ref={(el) => {
                  props.telemetryRefs.current.brakePedalEl = el;
                }}
                type="button"
                tabIndex={-1}
                data-pedal="brake"
                data-pressed="false"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  props.pedalsInputRef.current.brake = true;
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  props.pedalsInputRef.current.brake = false;
                  e.currentTarget.blur();
                }}
                onPointerCancel={() => {
                  props.pedalsInputRef.current.brake = false;
                }}
                onLostPointerCapture={() => {
                  props.pedalsInputRef.current.brake = false;
                }}
                className="relative h-[68px] rounded-t-md rounded-b-xl bg-gradient-to-b from-[#3c2424] to-[#1e1212] border-2 border-rose-500/70 shadow-[0_5px_0_#0c0a09] data-[pressed=true]:from-rose-700/85 data-[pressed=true]:to-rose-950/95 data-[pressed=true]:border-rose-300 data-[pressed=true]:shadow-[0_1px_0_#0c0a09] flex flex-col items-center justify-between py-1.5 px-1 cursor-pointer touch-none transition-colors"
              >
                <span className="text-[10px] font-bold tracking-wider text-rose-100">BRAKE</span>
                <span className="w-4/5 flex flex-col gap-1" aria-hidden="true">
                  <span className="h-1 w-full bg-rose-400/65 rounded-sm" />
                  <span className="h-1 w-full bg-rose-400/65 rounded-sm" />
                  <span className="h-1 w-full bg-rose-400/65 rounded-sm" />
                </span>
                <span className="text-[9px] font-mono-tabular text-rose-200/90">[Space]</span>
              </button>

              <button
                ref={(el) => {
                  props.telemetryRefs.current.accelPedalEl = el;
                }}
                type="button"
                tabIndex={-1}
                data-pedal="accel"
                data-pressed="false"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  props.pedalsInputRef.current.accel = true;
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  props.pedalsInputRef.current.accel = false;
                  e.currentTarget.blur();
                }}
                onPointerCancel={() => {
                  props.pedalsInputRef.current.accel = false;
                }}
                onLostPointerCapture={() => {
                  props.pedalsInputRef.current.accel = false;
                }}
                className="relative h-[78px] rounded-t-lg rounded-b-md bg-gradient-to-b from-[#3b301c] to-[#1c160d] border-2 border-amber-500/75 shadow-[0_5px_0_#0c0a09] data-[pressed=true]:from-amber-600/85 data-[pressed=true]:to-amber-950/95 data-[pressed=true]:border-amber-200 data-[pressed=true]:shadow-[0_1px_0_#0c0a09] flex flex-col items-center justify-between py-1.5 px-1 cursor-pointer touch-none transition-colors"
              >
                <span className="text-[10px] font-bold tracking-wider text-amber-100">ACCEL</span>
                <span className="w-4/5 flex flex-col gap-1" aria-hidden="true">
                  <span className="h-1 w-full bg-amber-400/75 rounded-sm" />
                  <span className="h-1 w-full bg-amber-400/75 rounded-sm" />
                  <span className="h-1 w-full bg-amber-400/75 rounded-sm" />
                  <span className="h-1 w-full bg-amber-400/75 rounded-sm" />
                </span>
                <span className="text-[9px] font-mono-tabular text-amber-200/90">[W]</span>
              </button>
            </div>

            <div className="mt-2 flex items-center gap-1.5">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  props.onHonkHorn();
                }}
                className="flex-1 py-1 px-2 rounded bg-white/5 hover:bg-amber-500/20 border border-white/15 text-[11px] text-stone-200 cursor-pointer whitespace-nowrap"
              >
                Horn [H]
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  props.onToggleLights();
                }}
                className={`flex-1 py-1 px-2 rounded border text-[11px] cursor-pointer whitespace-nowrap flex items-center justify-center gap-1 ${
                  props.lightsOn
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                    : 'bg-white/5 border-white/15 text-stone-300'
                }`}
              >
                <Lightbulb className="w-3 h-3" />
                <span>Lights</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. PAUSED / GAMEOVER SINGLE FOCUSED MODAL
  // =========================================================================
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-xl bg-[#181512] border border-amber-500/45 p-6 shadow-2xl"
      >
        <div className="text-xs uppercase tracking-widest text-amber-400 font-semibold">
          {props.phase === 'paused' ? 'Farm Shift Paused' : 'Tractor Wrecked'}
        </div>

        <h2 className="mt-1 font-display text-3xl font-bold text-stone-100">
          {props.phase === 'paused' ? 'Tractor Parked' : 'Visit Workshop or Restart'}
        </h2>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="rounded-lg bg-black/45 border border-white/10 p-3">
            <div className="text-[11px] uppercase tracking-wider text-stone-400">Wallet</div>
            <div className="mt-1 font-display text-2xl font-bold font-mono-tabular text-emerald-300">
              {Math.round(props.farm.walletPkr / 1000)}k
            </div>
          </div>

          <div className="rounded-lg bg-black/45 border border-white/10 p-3">
            <div className="text-[11px] uppercase tracking-wider text-stone-400">Sold</div>
            <div className="mt-1 font-display text-2xl font-bold font-mono-tabular text-stone-100">
              {props.farm.totalSoldKg}kg
            </div>
          </div>

          <div className="rounded-lg bg-black/45 border border-white/10 p-3">
            <div className="text-[11px] uppercase tracking-wider text-stone-400">Distance</div>
            <div className="mt-1 font-display text-2xl font-bold font-mono-tabular text-amber-300">
              {props.farm.distanceMeters}m
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          {props.phase === 'paused' ? (
            <button
              type="button"
              onClick={props.onPauseToggle}
              className="flex-1 py-2.5 px-4 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              Resume Driving
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={props.onRestart}
              className="flex-1 py-2.5 px-4 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restart Farm</span>
            </button>
          )}

          {props.phase === 'paused' && (
            <button
              type="button"
              onClick={props.onRestart}
              className="py-2.5 px-4 rounded-md bg-white/10 hover:bg-white/15 border border-white/15 text-stone-100 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              Restart
            </button>
          )}

          <button
            type="button"
            onClick={props.onReturnTitle}
            className="py-2.5 px-4 rounded-md bg-black/40 hover:bg-black/60 border border-white/15 text-stone-300 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
}
