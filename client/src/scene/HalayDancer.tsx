import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { soundEngine } from '../audio/soundEngine';
import type { CrowdReactionKind, GameMode, PlayerState, SpecialRole, TurkeyRegion } from '@shared/types';

export interface StageReaction {
  kind: CrowdReactionKind;
  username: string;
  startedAt: number;
}

interface HalayDancerProps {
  player: PlayerState;
  targetPosition: [number, number, number];
  facingAngle: number;
  isOnPodium: boolean;
  isAga?: boolean;
  speedMultiplier: number;
  indexOffset: number;
  mode: GameMode;
  showSpeechBubbles: boolean;
  reaction: StageReaction | null;
}

const REGION_COSTUMES: Record<TurkeyRegion, { torso: string; pants: string; belt: string }> = {
  karadeniz: { torso: '#172554', pants: '#0f172a', belt: '#dc2626' },
  ege: { torso: '#0369a1', pants: '#1e293b', belt: '#f59e0b' },
  dogu: { torso: '#7f1d1d', pants: '#1c1917', belt: '#fbbf24' },
  guneydogu: { torso: '#881337', pants: '#18181b', belt: '#eab308' },
  akdeniz: { torso: '#047857', pants: '#1e293b', belt: '#fb7185' },
  marmara: { torso: '#4338ca', pants: '#0f172a', belt: '#38bdf8' },
  ic_anadolu: { torso: '#6d28d9', pants: '#1e293b', belt: '#fbbf24' },
};

const ROLE_LABELS: Record<SpecialRole, { label: string; bg: string }> = {
  halaybasi: { label: '👑 Halaybaşı', bg: 'bg-amber-500 text-slate-950' },
  sagdic: { label: '🎖️ Sağdıç', bg: 'bg-rose-500 text-white' },
  gelin: { label: '👰 Gelin', bg: 'bg-pink-400 text-slate-950' },
  damat: { label: '🤵 Damat', bg: 'bg-sky-500 text-white' },
  davulcu: { label: '🥁 Davulcu', bg: 'bg-orange-500 text-white' },
  zurnaci: { label: '🎶 Zurnacı', bg: 'bg-emerald-500 text-slate-950' },
};

export function HalayDancer({
  player,
  targetPosition,
  facingAngle,
  isOnPodium,
  isAga = false,
  speedMultiplier,
  indexOffset,
  mode,
  showSpeechBubbles,
  reaction,
}: HalayDancerProps) {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const mendilRef = useRef<THREE.Mesh>(null);
  const drumstickRef = useRef<THREE.Mesh>(null);
  const zurnaRef = useRef<THREE.Group>(null);

  const isHalaybasi = player.roles.includes('halaybasi');
  const isSagdic = player.roles.includes('sagdic');
  const isGelin = player.roles.includes('gelin');
  const isDamat = player.roles.includes('damat');
  const isDavulcu = player.roles.includes('davulcu');
  const isZurnaci = player.roles.includes('zurnaci');

  const now = Date.now();
  const hasActiveComment =
    showSpeechBubbles && player.lastComment && player.lastCommentAt && now - player.lastCommentAt < 5500;
  const hasSocialAura = Boolean(player.auraUntil && player.auraUntil > now);
  const hasActiveStreak = Boolean(player.activeStreak && now - player.activeStreak.updatedAt < 5000);

  const playsDrum = isDavulcu && !isGelin && !isDamat;
  const playsZurna = isZurnaci && !isGelin && !isDamat && !playsDrum;
  const holdsMendil = isHalaybasi && !playsDrum && !playsZurna;

  useFrame((_state, delta) => {
    const g = groupRef.current;
    if (!g) return;

    const nowMs = performance.now();
    const phase = soundEngine.getHalayPhase(nowMs) + (isOnPodium ? indexOffset * 0.4 : 0);
    const drumAccent = soundEngine.getDrumAccent(nowMs);
    const age = reaction ? (nowMs - reaction.startedAt) / 1000 : Infinity;
    const duration = reaction?.kind === 'applause' || reaction?.kind === 'celebrate' ? 2.6 : 1.65;
    const kind = age < duration ? reaction?.kind : undefined;
    const actor = reaction?.username === player.username;
    const clap = 0.5 + 0.5 * Math.cos(age * 18 + indexOffset * 0.45);
    const cheering = kind === 'celebrate' || (kind === 'mendil' && !actor);
    const clapping = kind === 'applause' && !actor && !isGelin && !isDamat;

    // Smoothly run toward assigned target slot on halay ring or podium
    const lerpSpeed = Math.min(1, delta * 5.2);
    g.position.x = THREE.MathUtils.lerp(g.position.x, targetPosition[0], lerpSpeed);
    g.position.z = THREE.MathUtils.lerp(g.position.z, targetPosition[2], lerpSpeed);
    g.position.y = THREE.MathUtils.lerp(g.position.y, targetPosition[1], lerpSpeed);

    // Shortest angular lerp for facing
    let diff = facingAngle - g.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    g.rotation.y += diff * Math.min(1, delta * 7);

    // Halay bounce & knee-step kinematics
    const normalHop = Math.abs(Math.sin(phase)) * (isOnPodium ? 0.055 : 0.14);
    const hop = cheering ? Math.abs(Math.sin(age * 9)) * 0.25 : normalHop;
    if (bodyRef.current) {
      bodyRef.current.position.y = hop;
      bodyRef.current.rotation.z = Math.sin(phase) * 0.08;
      bodyRef.current.rotation.x = kind === 'shatter'
        ? -Math.sin(Math.min(age / 0.7, 1) * Math.PI) * 0.22
        : kind === 'applause' && actor ? Math.sin(Math.min(age / 1.5, 1) * Math.PI) * 0.2 : 0;
    }

    if (leftLegRef.current && rightLegRef.current) {
      leftLegRef.current.rotation.x = Math.sin(phase) * 0.42 * Math.min(speedMultiplier, 1.25);
      rightLegRef.current.rotation.x = -Math.sin(phase) * 0.42 * Math.min(speedMultiplier, 1.25);
    }

    const left = leftArmRef.current;
    const right = rightArmRef.current;
    if (left && right) {
      const sway = isOnPodium ? 0.32 : 1.05;
      let leftX = 0;
      let rightX = 0;
      let leftZ = -sway + Math.sin(phase) * 0.1;
      let rightZ = sway + Math.sin(phase) * 0.1;
      if (clapping) {
        leftX = rightX = -0.96;
        leftZ = 0.23 + clap * 0.88;
        rightZ = -leftZ;
      } else if (playsDrum) {
        leftX = -0.46 - drumAccent * 0.18;
        rightX = -0.46 - drumAccent * 0.75;
        leftZ = 0.4;
        rightZ = -0.55;
      } else if (playsZurna) {
        const playing = soundEngine.isZurnaPlaying(nowMs);
        leftX = rightX = playing ? -1.43 : -0.87;
        leftZ = 0.66 + (playing ? Math.sin(nowMs / 58) * 0.05 : 0);
        rightZ = -0.66;
      } else if (holdsMendil && (!kind || actor || kind === 'mendil')) {
        rightZ = (kind === 'mendil' ? 2.55 : 2.2) + Math.sin(phase * 2) * 0.35;
        rightX = -0.22;
      } else if (kind === 'shield' || kind === 'shatter') {
        leftX = rightX = kind === 'shield' ? -1.08 : -0.36;
        leftZ = kind === 'shield' ? 0.55 : -1.95;
        rightZ = -leftZ;
      } else if (cheering) {
        leftZ = -2.35 + Math.sin(age * 11) * 0.23;
        rightZ = 2.35 + Math.sin(age * 11) * 0.23;
      } else if (isGelin || isDamat) {
        rightZ = 1.7 + Math.sin(phase * 1.6) * 0.2;
        rightX = -0.35;
      }
      const easing = 1 - Math.exp(-delta * 19);
      left.rotation.x = THREE.MathUtils.lerp(left.rotation.x, leftX, easing);
      right.rotation.x = THREE.MathUtils.lerp(right.rotation.x, rightX, easing);
      left.rotation.z = THREE.MathUtils.lerp(left.rotation.z, leftZ, easing);
      right.rotation.z = THREE.MathUtils.lerp(right.rotation.z, rightZ, easing);
    }

    if (mendilRef.current) {
      mendilRef.current.rotation.z = Math.sin(phase * 2) * 0.5;
      mendilRef.current.rotation.x = Math.cos(phase * 1.6) * 0.3;
    }
    if (drumstickRef.current) drumstickRef.current.rotation.x = 0.45 - drumAccent * 0.9;
    if (zurnaRef.current) {
      const playing = soundEngine.isZurnaPlaying(nowMs);
      zurnaRef.current.rotation.x = THREE.MathUtils.lerp(zurnaRef.current.rotation.x, playing ? 1.4 : 0.8, Math.min(delta * 12, 1));
    }
  });

  // Choose outfit colors based on role / team / region / player palette
  let torsoColor = player.outfitColor;
  let skirtOrPantsColor = '#1e293b';
  let beltColor: string | null = null;
  if (isGelin) {
    torsoColor = '#ffffff';
    skirtOrPantsColor = '#f8fafc';
  } else if (isDamat) {
    torsoColor = '#0f172a';
    skirtOrPantsColor = '#020617';
  } else if (mode === 'kiz_oglan' && player.team === 'kiz') {
    torsoColor = '#db2777';
    skirtOrPantsColor = '#831843';
  } else if (mode === 'kiz_oglan' && player.team === 'oglan') {
    torsoColor = '#2563eb';
    skirtOrPantsColor = '#1e3a8a';
  } else if (mode === 'memleket' && player.region) {
    const reg = REGION_COSTUMES[player.region];
    torsoColor = reg.torso;
    skirtOrPantsColor = reg.pants;
    beltColor = reg.belt;
  }

  const primaryRole = player.roles[0];
  const showNameplate = isOnPodium || isAga || indexOffset < 4 || hasActiveComment || hasActiveStreak;

  return (
    <group ref={groupRef} position={[targetPosition[0], targetPosition[1], targetPosition[2]]}>
      <group ref={bodyRef}>
        {/* Ground ring glow for team, Halaybaşı, Ağa, or Follow/Share Aura */}
        {(isHalaybasi || isAga || hasSocialAura || mode === 'kiz_oglan') && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
            <ringGeometry args={[0.32, isAga || hasSocialAura ? 0.48 : 0.44, 20]} />
            <meshStandardMaterial
              color={
                isHalaybasi || isAga
                  ? '#fbbf24'
                  : hasSocialAura
                    ? '#22d3ee'
                    : player.team === 'kiz'
                      ? '#f472b6'
                      : '#38bdf8'
              }
              emissive={
                isHalaybasi || isAga
                  ? '#f59e0b'
                  : hasSocialAura
                    ? '#06b6d4'
                    : player.team === 'kiz'
                      ? '#ec4899'
                      : '#0284c7'
              }
              emissiveIntensity={hasSocialAura || isAga ? 2.1 : 1.6}
            />
          </mesh>
        )}

        {/* Legs */}
        <mesh ref={leftLegRef} position={[-0.12, 0.34, 0]}>
          <boxGeometry args={[0.14, 0.56, 0.16]} />
          <meshStandardMaterial color={skirtOrPantsColor} />
        </mesh>
        <mesh ref={rightLegRef} position={[0.12, 0.34, 0]}>
          <boxGeometry args={[0.14, 0.56, 0.16]} />
          <meshStandardMaterial color={skirtOrPantsColor} />
        </mesh>

        {/* Gelin flowing wedding gown skirt */}
        {isGelin && (
          <mesh position={[0, 0.48, 0]}>
            <coneGeometry args={[0.42, 0.85, 14]} />
            <meshStandardMaterial color="#ffffff" roughness={0.4} />
          </mesh>
        )}

        {/* Torso */}
        <mesh position={[0, 0.88, 0]}>
          <boxGeometry args={[0.42, 0.56, 0.24]} />
          <meshStandardMaterial color={torsoColor} roughness={0.6} />
        </mesh>

        {/* Regional Traditional Belt (Kuşak) */}
        {beltColor && !isGelin && !isDamat && (
          <mesh position={[0, 0.68, 0]}>
            <boxGeometry args={[0.44, 0.1, 0.26]} />
            <meshStandardMaterial color={beltColor} roughness={0.5} />
          </mesh>
        )}

        {/* Düğün Ağası Golden Cape */}
        {isAga && (
          <mesh position={[0, 0.82, -0.16]} rotation={[0.14, 0, 0]}>
            <boxGeometry args={[0.46, 0.7, 0.04]} />
            <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.45} metalness={0.5} />
          </mesh>
        )}

        {/* Damat white shirt + bowtie */}
        {isDamat && (
          <group position={[0, 0.94, 0.125]}>
            <mesh>
              <planeGeometry args={[0.16, 0.38]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
            <mesh position={[0, 0.14, 0.01]}>
              <boxGeometry args={[0.12, 0.05, 0.02]} />
              <meshStandardMaterial color="#e11d48" />
            </mesh>
          </group>
        )}

        {/* Sağdıç diagonal crimson/gold sash */}
        {isSagdic && (
          <mesh position={[0, 0.9, 0.13]} rotation={[0, 0, 0.65]}>
            <boxGeometry args={[0.1, 0.62, 0.03]} />
            <meshStandardMaterial color="#fbbf24" emissive="#d97706" emissiveIntensity={0.6} />
          </mesh>
        )}

        {/* Head */}
        <mesh position={[0, 1.36, 0]}>
          <sphereGeometry args={[0.21, 14, 14]} />
          <meshStandardMaterial color="#f3c6a5" roughness={0.7} />
        </mesh>

        {/* Hair / Fez / Veil / Crown */}
        {isHalaybasi && (
          <mesh position={[0, 1.59, 0]}>
            <cylinderGeometry args={[0.18, 0.14, 0.14, 6]} />
            <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={1.2} metalness={0.7} />
          </mesh>
        )}

        {isGelin && (
          <group>
            {/* Veil (Duvak) */}
            <mesh position={[0, 1.32, -0.18]} rotation={[0.2, 0, 0]}>
              <boxGeometry args={[0.46, 0.72, 0.04]} />
              <meshStandardMaterial color="#ffffff" transparent opacity={0.72} />
            </mesh>
            {/* Bridal tiara */}
            <mesh position={[0, 1.56, 0.06]}>
              <torusGeometry args={[0.14, 0.025, 6, 12, Math.PI]} />
              <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={0.9} />
            </mesh>
          </group>
        )}

        {!isGelin && !isHalaybasi && (
          <mesh position={[0, 1.49, -0.02]}>
            <sphereGeometry args={[0.19, 10, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color={player.avatarColor} />
          </mesh>
        )}

        {/* Left Arm */}
        <group ref={leftArmRef} position={[-0.27, 1.06, 0]}>
          <mesh position={[0, -0.18, 0]}>
            <boxGeometry args={[0.11, 0.42, 0.11]} />
            <meshStandardMaterial color={torsoColor} />
          </mesh>
          <mesh position={[0, -0.41, 0]}>
            <sphereGeometry args={[0.07, 8, 6]} />
            <meshStandardMaterial color="#f3c6a5" />
          </mesh>
        </group>

        {/* Right Arm + Role Prop (Mendil / Drumstick / Zurna) */}
        <group ref={rightArmRef} position={[0.27, 1.06, 0]}>
          <mesh position={[0, -0.18, 0]}>
            <boxGeometry args={[0.11, 0.42, 0.11]} />
            <meshStandardMaterial color={torsoColor} />
          </mesh>

          <mesh position={[0, -0.41, 0]}>
            <sphereGeometry args={[0.07, 8, 6]} />
            <meshStandardMaterial color="#f3c6a5" />
          </mesh>

          {holdsMendil && (
            <mesh ref={mendilRef} position={[0.04, -0.44, 0.06]}>
              <planeGeometry args={[0.32, 0.32]} />
              <meshStandardMaterial
                color="#ffffff"
                emissive="#fef08a"
                emissiveIntensity={0.5}
                side={THREE.DoubleSide}
              />
            </mesh>
          )}

          {playsDrum && (
            <mesh ref={drumstickRef} position={[0, -0.35, 0.16]} rotation={[0.6, 0, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 0.36, 6]} />
              <meshStandardMaterial color="#f59e0b" />
            </mesh>
          )}

        </group>

        {playsZurna && (
          <group ref={zurnaRef} position={[0, 1.29, 0.31]} rotation={[1.4, 0, 0]}>
            <mesh position={[0, 0.12, 0]}>
              <cylinderGeometry args={[0.045, 0.023, 0.44, 10]} />
              <meshStandardMaterial color="#a25627" />
            </mesh>
            <mesh position={[0, 0.35, 0]}>
              <cylinderGeometry args={[0.093, 0.041, 0.11, 12]} />
              <meshStandardMaterial color="#d9a34b" metalness={0.35} />
            </mesh>
          </group>
        )}

        {/* Davul strapped across chest */}
        {playsDrum && (
          <group position={[0, 0.82, 0.32]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh>
              <cylinderGeometry args={[0.24, 0.24, 0.29, 18]} />
              <meshStandardMaterial color="#8f421d" />
            </mesh>
            <mesh position={[0, 0.15, 0]}>
              <cylinderGeometry args={[0.225, 0.225, 0.018, 18]} />
              <meshStandardMaterial color="#fde5be" />
            </mesh>
          </group>
        )}
      </group>

      {/* Overhead Floating Nameplate + Level + City/Team + White Speech Bubble */}
      {showNameplate && <Html
        position={[0, isHalaybasi || isGelin ? 2.15 : 1.95, 0]}
        center
        distanceFactor={isOnPodium ? 7 : 5}
        zIndexRange={[10, 0]}
      >
        <div className="pointer-events-none flex flex-col items-center select-none whitespace-nowrap">
          {hasActiveStreak && player.activeStreak && (
            <div className="mb-1 animate-bounce rounded-full bg-gradient-to-r from-amber-400 to-rose-500 px-2 py-0.5 text-[10px] font-black text-slate-950 shadow-lg ring-1 ring-white">
              🔥 {player.activeStreak.giftName} x{player.activeStreak.repeatCount}!
            </div>
          )}

          {hasActiveComment && (
            <div className="mb-1 max-w-[140px] truncate rounded-xl bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-900 shadow-lg ring-1 ring-slate-200">
              {player.lastComment}
            </div>
          )}

          <div className="mb-0.5 flex items-center gap-1">
            {isAga && (
              <span className="rounded-full bg-gradient-to-r from-yellow-300 to-amber-500 px-1.5 py-0.5 text-[9px] font-black text-slate-950 shadow">
                💎 AĞA
              </span>
            )}
            {primaryRole && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold shadow ${ROLE_LABELS[primaryRole].bg}`}
              >
                {ROLE_LABELS[primaryRole].label}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 rounded-full bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow ring-1 ring-white/20 backdrop-blur-sm">
            {player.avatarUrl ? (
              <img
                src={player.avatarUrl}
                alt={player.username}
                className="h-3.5 w-3.5 rounded-full object-cover ring-1 ring-amber-400/70"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span
                className="flex h-3.5 w-3.5 items-center justify-center rounded-full text-[7px] font-black text-white"
                style={{ backgroundColor: player.avatarColor }}
              >
                {player.username.slice(0, 1).toUpperCase()}
              </span>
            )}
            <span className="rounded bg-amber-500/90 px-1 text-[8px] font-black text-slate-950">
              {player.level}
            </span>
            <span className="max-w-[82px] truncate">@{player.username}</span>
            {mode === 'memleket' && player.plate && (
              <span className="rounded bg-indigo-500/80 px-1 text-[8px] font-bold">
                {player.plate} {player.cityName}
              </span>
            )}
            {mode === 'kiz_oglan' && player.team && (
              <span
                className={`h-2 w-2 rounded-full ${
                  player.team === 'kiz' ? 'bg-pink-400' : 'bg-sky-400'
                }`}
              />
            )}
          </div>
        </div>
      </Html>}
    </group>
  );
}
