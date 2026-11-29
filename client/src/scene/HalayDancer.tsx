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

const REGION_COSTUMES: Record<
  TurkeyRegion,
  {
    shirt: string;
    vest: string;
    pants: string;
    belt: string;
    accent: string;
    headwear: 'kesan' | 'efe' | 'posu' | 'fes';
  }
> = {
  karadeniz: {
    shirt: '#f1f5f9',
    vest: '#0f172a',
    pants: '#020617',
    belt: '#dc2626',
    accent: '#fbbf24',
    headwear: 'kesan',
  },
  ege: {
    shirt: '#f8fafc',
    vest: '#0369a1',
    pants: '#1e293b',
    belt: '#f59e0b',
    accent: '#fde047',
    headwear: 'efe',
  },
  dogu: {
    shirt: '#fef3c7',
    vest: '#7f1d1d',
    pants: '#1c1917',
    belt: '#eab308',
    accent: '#fbbf24',
    headwear: 'posu',
  },
  guneydogu: {
    shirt: '#f8fafc',
    vest: '#881337',
    pants: '#18181b',
    belt: '#d97706',
    accent: '#fde047',
    headwear: 'posu',
  },
  akdeniz: {
    shirt: '#ffffff',
    vest: '#065f46',
    pants: '#1e293b',
    belt: '#f43f5e',
    accent: '#fbbf24',
    headwear: 'efe',
  },
  marmara: {
    shirt: '#f8fafc',
    vest: '#3730a3',
    pants: '#0f172a',
    belt: '#38bdf8',
    accent: '#e2e8f0',
    headwear: 'fes',
  },
  ic_anadolu: {
    shirt: '#fefce8',
    vest: '#5b21b6',
    pants: '#1e293b',
    belt: '#f59e0b',
    accent: '#fde047',
    headwear: 'fes',
  },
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
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const mendilRef = useRef<THREE.Mesh>(null);
  const drumstickRef = useRef<THREE.Mesh>(null);
  const drumWaveRef = useRef<THREE.Mesh>(null);
  const zurnaRef = useRef<THREE.Group>(null);
  const zurnaNotesRef = useRef<THREE.Group>(null);
  const headGroupRef = useRef<THREE.Group>(null);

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
  const hasPartner = Boolean(player.partnerUsername && player.partnerUntil && player.partnerUntil > now);
  const hasActiveStreak = Boolean(player.activeStreak && now - player.activeStreak.updatedAt < 5000);
  const isFemale = !isDamat && (isGelin || player.gender === 'female');
  const stayRatio =
    player.expiresAt && player.stayDurationMs
      ? Math.max(0.02, Math.min(1, (player.expiresAt - now) / player.stayDurationMs))
      : null;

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

    // Smoothly run toward assigned target slot on halay ring or podium (+3-forward / 1-back halay step)
    const radialStep = !isOnPodium ? Math.sin(phase * 0.5) * 0.14 : 0;
    const goalX = targetPosition[0] + Math.sin(facingAngle) * radialStep;
    const goalZ = targetPosition[2] + Math.cos(facingAngle) * radialStep;
    const lerpSpeed = Math.min(1, delta * 5.2);
    g.position.x = THREE.MathUtils.lerp(g.position.x, goalX, lerpSpeed);
    g.position.z = THREE.MathUtils.lerp(g.position.z, goalZ, lerpSpeed);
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
      const sway = isOnPodium ? 0.32 : 1.24;
      let leftX = 0;
      let rightX = 0;
      let leftZ = -sway + Math.sin(phase) * 0.08;
      let rightZ = sway + Math.sin(phase) * 0.08;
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
    if (drumWaveRef.current) {
      drumWaveRef.current.visible = drumAccent > 0.05;
      if (drumWaveRef.current.visible) {
        const s = 1 + (1 - drumAccent) * 1.4;
        drumWaveRef.current.scale.set(s, s, 1);
      }
    }
    const zurnaPlaying = playsZurna && soundEngine.isZurnaPlaying(nowMs);
    if (zurnaRef.current) {
      zurnaRef.current.rotation.x = THREE.MathUtils.lerp(zurnaRef.current.rotation.x, zurnaPlaying ? 1.4 : 0.8, Math.min(delta * 12, 1));
    }
    if (headGroupRef.current && playsZurna) {
      const puff = zurnaPlaying ? 1 + Math.abs(Math.sin(nowMs / 110)) * 0.08 : 1;
      headGroupRef.current.scale.set(puff, 1, puff);
    }
    if (zurnaNotesRef.current) {
      zurnaNotesRef.current.visible = zurnaPlaying;
      if (zurnaPlaying) {
        zurnaNotesRef.current.position.y = 1.35 + ((nowMs * 0.0012) % 0.7);
        zurnaNotesRef.current.rotation.y += delta * 2.5;
      }
    }
  });

  // Choose outfit colors based on role / team / region / player palette
  const reg = REGION_COSTUMES[player.region ?? 'ic_anadolu'];
  let shirtColor = reg.shirt;
  let vestColor = reg.vest;
  let skirtOrPantsColor = reg.pants;
  let beltColor = reg.belt;
  let accentColor = reg.accent;

  if (isGelin) {
    shirtColor = '#ffffff';
    vestColor = '#ffffff';
    skirtOrPantsColor = '#f8fafc';
    beltColor = '#fef08a';
    accentColor = '#fde047';
  } else if (isDamat) {
    shirtColor = '#f8fafc';
    vestColor = '#0f172a';
    skirtOrPantsColor = '#020617';
    beltColor = '#1e293b';
    accentColor = '#e11d48';
  } else if (mode === 'kiz_oglan' && player.team === 'kiz') {
    shirtColor = '#fdf2f8';
    vestColor = '#db2777';
    skirtOrPantsColor = '#831843';
    beltColor = '#fbcfe8';
    accentColor = '#fde047';
  } else if (mode === 'kiz_oglan' && player.team === 'oglan') {
    shirtColor = '#eff6ff';
    vestColor = '#1d4ed8';
    skirtOrPantsColor = '#1e3a8a';
    beltColor = '#93c5fd';
    accentColor = '#fde047';
  }

  const primaryRole = player.roles[0];
  const showNameplate = isOnPodium || isAga || indexOffset < 6 || hasActiveComment || hasActiveStreak;

  return (
    <group ref={groupRef} position={[targetPosition[0], targetPosition[1], targetPosition[2]]}>
      <group ref={bodyRef}>
        {/* Subtle Countdown Ring (#2: never flashes or hijacks camera) */}
        {stayRatio !== null && !isOnPodium && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]}>
            <ringGeometry args={[0.35, 0.39, 24, 1, 0, Math.PI * 2 * stayRatio]} />
            <meshBasicMaterial color={hasPartner ? '#f472b6' : '#fbbf24'} transparent opacity={0.5} side={THREE.DoubleSide} />
          </mesh>
        )}

        {/* Ground ring glow for team, Halaybaşı, Ağa, Partner, or Follow/Share Aura */}
        {(isHalaybasi || isAga || hasSocialAura || hasPartner || mode === 'kiz_oglan') && (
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

        {/* Sculpted Anatolian Legs + Traditional Yemeni/Boots */}
        <group ref={leftLegRef} position={[-0.11, 0.58, 0]}>
          {/* Thigh / Şalvar */}
          <mesh position={[0, -0.14, 0]}>
            <cylinderGeometry args={[0.105, 0.08, 0.28, 10]} />
            <meshStandardMaterial color={skirtOrPantsColor} roughness={0.75} />
          </mesh>
          {/* Shin */}
          <mesh position={[0, -0.39, 0]}>
            <cylinderGeometry args={[0.074, 0.056, 0.25, 10]} />
            <meshStandardMaterial color={skirtOrPantsColor} roughness={0.75} />
          </mesh>
          {/* Traditional Boot / Yemeni */}
          <mesh position={[0, -0.53, 0.03]}>
            <boxGeometry args={[0.12, 0.09, 0.2]} />
            <meshStandardMaterial color="#1c1917" roughness={0.6} />
          </mesh>
        </group>

        <group ref={rightLegRef} position={[0.11, 0.58, 0]}>
          <mesh position={[0, -0.14, 0]}>
            <cylinderGeometry args={[0.105, 0.08, 0.28, 10]} />
            <meshStandardMaterial color={skirtOrPantsColor} roughness={0.75} />
          </mesh>
          <mesh position={[0, -0.39, 0]}>
            <cylinderGeometry args={[0.074, 0.056, 0.25, 10]} />
            <meshStandardMaterial color={skirtOrPantsColor} roughness={0.75} />
          </mesh>
          <mesh position={[0, -0.53, 0.03]}>
            <boxGeometry args={[0.12, 0.09, 0.2]} />
            <meshStandardMaterial color="#1c1917" roughness={0.6} />
          </mesh>
        </group>

        {/* Pelvis / Waist */}
        <mesh position={[0, 0.62, 0]}>
          <cylinderGeometry args={[0.185, 0.195, 0.14, 12]} />
          <meshStandardMaterial color={skirtOrPantsColor} roughness={0.7} />
        </mesh>

        {/* Gelin flowing layered wedding gown OR Female Anatolian Bindallı/Fistan */}
        {isGelin ? (
          <group>
            <mesh position={[0, 0.44, 0]}>
              <coneGeometry args={[0.44, 0.86, 18]} />
              <meshStandardMaterial color="#ffffff" roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.25, 0]}>
              <torusGeometry args={[0.36, 0.035, 8, 18]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.3} />
            </mesh>
          </group>
        ) : isFemale ? (
          <group>
            <mesh position={[0, 0.42, 0]}>
              <coneGeometry args={[0.34, 0.74, 16]} />
              <meshStandardMaterial color={vestColor} roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.32, 0.02, 6, 16]} />
              <meshStandardMaterial color={accentColor} metalness={0.4} roughness={0.4} />
            </mesh>
          </group>
        ) : null}

        {/* Inner Shirt (Gömlek) */}
        <mesh position={[0, 0.9, 0]}>
          <cylinderGeometry args={[0.195, 0.175, 0.48, 12]} />
          <meshStandardMaterial color={shirtColor} roughness={0.65} />
        </mesh>

        {/* Traditional Regional Embroidered Vest (Cepken / Yelek) */}
        {!isGelin && (
          <group>
            {/* Left & Right open vest panels */}
            <mesh position={[-0.11, 0.91, 0.04]}>
              <boxGeometry args={[0.16, 0.44, 0.22]} />
              <meshStandardMaterial color={vestColor} roughness={0.55} />
            </mesh>
            <mesh position={[0.11, 0.91, 0.04]}>
              <boxGeometry args={[0.16, 0.44, 0.22]} />
              <meshStandardMaterial color={vestColor} roughness={0.55} />
            </mesh>
            {/* Back vest panel */}
            <mesh position={[0, 0.91, -0.06]}>
              <boxGeometry args={[0.38, 0.44, 0.14]} />
              <meshStandardMaterial color={vestColor} roughness={0.55} />
            </mesh>
            {/* Gold / Sırma embroidery strips on vest */}
            <mesh position={[-0.04, 0.92, 0.155]}>
              <boxGeometry args={[0.025, 0.4, 0.015]} />
              <meshStandardMaterial color={accentColor} metalness={0.5} roughness={0.35} />
            </mesh>
            <mesh position={[0.04, 0.92, 0.155]}>
              <boxGeometry args={[0.025, 0.4, 0.015]} />
              <meshStandardMaterial color={accentColor} metalness={0.5} roughness={0.35} />
            </mesh>
          </group>
        )}

        {/* Traditional Woven Bel Kuşağı + Side Knot */}
        {!isGelin && !isDamat && (
          <group position={[0, 0.69, 0]}>
            <mesh>
              <cylinderGeometry args={[0.205, 0.205, 0.11, 14]} />
              <meshStandardMaterial color={beltColor} roughness={0.6} />
            </mesh>
            <mesh position={[0.17, -0.04, 0.1]}>
              <boxGeometry args={[0.08, 0.16, 0.06]} />
              <meshStandardMaterial color={beltColor} roughness={0.6} />
            </mesh>
          </group>
        )}

        {/* Düğün Ağası Golden Cape */}
        {isAga && (
          <mesh position={[0, 0.82, -0.18]} rotation={[0.14, 0, 0]}>
            <boxGeometry args={[0.46, 0.72, 0.04]} />
            <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.45} metalness={0.5} />
          </mesh>
        )}

        {/* Damat crisp shirt + bowtie */}
        {isDamat && (
          <group position={[0, 0.96, 0.155]}>
            <mesh>
              <planeGeometry args={[0.11, 0.34]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
            <mesh position={[0, 0.13, 0.01]}>
              <boxGeometry args={[0.12, 0.05, 0.02]} />
              <meshStandardMaterial color="#e11d48" />
            </mesh>
          </group>
        )}

        {/* Sağdıç diagonal crimson/gold sash */}
        {isSagdic && (
          <mesh position={[0, 0.91, 0.16]} rotation={[0, 0, 0.65]}>
            <boxGeometry args={[0.09, 0.56, 0.03]} />
            <meshStandardMaterial color="#fbbf24" emissive="#d97706" emissiveIntensity={0.6} />
          </mesh>
        )}

        {/* Neck */}
        <mesh position={[0, 1.18, 0]}>
          <cylinderGeometry args={[0.062, 0.072, 0.11, 10]} />
          <meshStandardMaterial color="#f3c6a5" roughness={0.7} />
        </mesh>

        {/* Sculpted Head + Facial Features */}
        <group ref={headGroupRef} position={[0, 1.38, 0]}>
          <mesh scale={[0.96, 1.06, 0.98]}>
            <sphereGeometry args={[0.205, 16, 14]} />
            <meshStandardMaterial color="#f3c6a5" roughness={0.68} />
          </mesh>
          {/* Ears */}
          <mesh position={[-0.195, -0.01, 0]}>
            <sphereGeometry args={[0.04, 8, 8]} />
            <meshStandardMaterial color="#eab693" />
          </mesh>
          <mesh position={[0.195, -0.01, 0]}>
            <sphereGeometry args={[0.04, 8, 8]} />
            <meshStandardMaterial color="#eab693" />
          </mesh>
          {/* Eyes */}
          <mesh position={[-0.068, 0.025, 0.18]}>
            <sphereGeometry args={[0.024, 8, 8]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[0.068, 0.025, 0.18]}>
            <sphereGeometry args={[0.024, 8, 8]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          {/* Eyebrows */}
          <mesh position={[-0.068, 0.065, 0.182]} rotation={[0, 0, 0.08]}>
            <boxGeometry args={[0.055, 0.015, 0.015]} />
            <meshStandardMaterial color="#292524" />
          </mesh>
          <mesh position={[0.068, 0.065, 0.182]} rotation={[0, 0, -0.08]}>
            <boxGeometry args={[0.055, 0.015, 0.015]} />
            <meshStandardMaterial color="#292524" />
          </mesh>
          {/* Nose */}
          <mesh position={[0, -0.01, 0.2]}>
            <sphereGeometry args={[0.022, 8, 8]} />
            <meshStandardMaterial color="#e5af8a" />
          </mesh>
          {/* Smile */}
          <mesh position={[0, -0.07, 0.182]}>
            <boxGeometry args={[0.065, 0.014, 0.015]} />
            <meshStandardMaterial color="#9f1239" />
          </mesh>
        </group>

        {/* Base Hair Cap for Everyone (prevents bald Gelin & Halaybaşı) */}
        <mesh position={[0, 1.48, -0.02]}>
          <sphereGeometry args={[0.198, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
          <meshStandardMaterial color={isGelin ? '#3f2318' : '#1c1917'} roughness={0.75} />
        </mesh>

        {/* Hair / Fez / Veil / Crown / Regional Headwear */}
        {isHalaybasi && (
          <mesh position={[0, 1.63, 0]}>
            <cylinderGeometry args={[0.18, 0.14, 0.14, 6]} />
            <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={1.2} metalness={0.7} />
          </mesh>
        )}

        {isGelin && (
          <group>
            {/* Bridal Hair Bun (Gelin Topuzu) + Side Locks */}
            <mesh position={[0, 1.57, -0.14]}>
              <sphereGeometry args={[0.115, 10, 10]} />
              <meshStandardMaterial color="#3f2318" roughness={0.7} />
            </mesh>
            <mesh position={[-0.17, 1.36, 0.04]} rotation={[0, 0, 0.18]}>
              <boxGeometry args={[0.06, 0.22, 0.08]} />
              <meshStandardMaterial color="#3f2318" roughness={0.7} />
            </mesh>
            <mesh position={[0.17, 1.36, 0.04]} rotation={[0, 0, -0.18]}>
              <boxGeometry args={[0.06, 0.22, 0.08]} />
              <meshStandardMaterial color="#3f2318" roughness={0.7} />
            </mesh>
            {/* Veil (Duvak) */}
            <mesh position={[0, 1.32, -0.2]} rotation={[0.2, 0, 0]}>
              <boxGeometry args={[0.48, 0.74, 0.04]} />
              <meshStandardMaterial color="#ffffff" transparent opacity={0.72} />
            </mesh>
            {/* Bridal tiara */}
            <mesh position={[0, 1.59, 0.06]}>
              <torusGeometry args={[0.14, 0.025, 6, 12, Math.PI]} />
              <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={0.9} />
            </mesh>
          </group>
        )}

        {!isGelin && !isHalaybasi && (
          <group>
            {/* Regional Headwear */}
            {reg.headwear === 'kesan' && (
              <group position={[0, 1.54, 0]}>
                <mesh>
                  <torusGeometry args={[0.175, 0.045, 8, 16]} />
                  <meshStandardMaterial color="#dc2626" />
                </mesh>
                <mesh position={[0.17, -0.08, -0.06]} rotation={[0, 0, -0.25]}>
                  <boxGeometry args={[0.06, 0.22, 0.04]} />
                  <meshStandardMaterial color="#0f172a" />
                </mesh>
              </group>
            )}
            {reg.headwear === 'efe' && (
              <group position={[0, 1.58, 0]}>
                <mesh>
                  <cylinderGeometry args={[0.13, 0.16, 0.15, 12]} />
                  <meshStandardMaterial color="#991b1b" />
                </mesh>
                <mesh position={[0.14, -0.02, 0]} rotation={[0, 0, -0.3]}>
                  <cylinderGeometry args={[0.015, 0.03, 0.18, 6]} />
                  <meshStandardMaterial color="#1d4ed8" />
                </mesh>
              </group>
            )}
            {reg.headwear === 'posu' && (
              <group position={[0, 1.53, 0]}>
                <mesh rotation={[0.15, 0, 0]}>
                  <torusGeometry args={[0.185, 0.05, 8, 16]} />
                  <meshStandardMaterial color="#7f1d1d" />
                </mesh>
                <mesh rotation={[-0.1, 0, 0]} position={[0, 0.04, 0]}>
                  <torusGeometry args={[0.17, 0.03, 6, 16]} />
                  <meshStandardMaterial color="#fbbf24" />
                </mesh>
              </group>
            )}
            {reg.headwear === 'fes' && (
              <mesh position={[0, 1.59, 0]}>
                <cylinderGeometry args={[0.13, 0.155, 0.14, 12]} />
                <meshStandardMaterial color="#b91c1c" />
              </mesh>
            )}
          </group>
        )}

        {/* Rounded Shoulders */}
        <mesh position={[-0.24, 1.09, 0]}>
          <sphereGeometry args={[0.075, 10, 8]} />
          <meshStandardMaterial color={vestColor} />
        </mesh>
        <mesh position={[0.24, 1.09, 0]}>
          <sphereGeometry args={[0.075, 10, 8]} />
          <meshStandardMaterial color={vestColor} />
        </mesh>

        {/* Left Arm */}
        <group ref={leftArmRef} position={[-0.26, 1.07, 0]}>
          <mesh position={[0, -0.18, 0]}>
            <cylinderGeometry args={[0.065, 0.052, 0.38, 10]} />
            <meshStandardMaterial color={shirtColor} />
          </mesh>
          <mesh position={[0, -0.4, 0]}>
            <sphereGeometry args={[0.062, 8, 6]} />
            <meshStandardMaterial color="#f3c6a5" />
          </mesh>
        </group>

        {/* Right Arm + Role Prop (Mendil / Drumstick / Zurna) */}
        <group ref={rightArmRef} position={[0.26, 1.07, 0]}>
          <mesh position={[0, -0.18, 0]}>
            <cylinderGeometry args={[0.065, 0.052, 0.38, 10]} />
            <meshStandardMaterial color={shirtColor} />
          </mesh>

          <mesh position={[0, -0.4, 0]}>
            <sphereGeometry args={[0.062, 8, 6]} />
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
          <>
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
            {/* Floating 3D musical notes from zurna bell */}
            <group ref={zurnaNotesRef} position={[0, 1.4, 0.65]} visible={false}>
              <mesh position={[-0.08, 0, 0]}>
                <sphereGeometry args={[0.045, 8, 8]} />
                <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={1.8} />
              </mesh>
              <mesh position={[0.08, 0.14, 0]}>
                <sphereGeometry args={[0.04, 8, 8]} />
                <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={1.8} />
              </mesh>
            </group>
          </>
        )}

        {/* Davul strapped across chest + Beat Shockwave Ring */}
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
            <mesh ref={drumWaveRef} position={[0, 0.165, 0]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
              <ringGeometry args={[0.22, 0.26, 20]} />
              <meshBasicMaterial color="#fbbf24" transparent opacity={0.75} side={THREE.DoubleSide} />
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
            {hasPartner && (
              <span className="rounded-full bg-pink-500/90 px-1.5 py-0.5 text-[8px] font-black text-white shadow">
                💞 @{player.partnerUsername}
              </span>
            )}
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
