import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { ActiveEffectState, GraphicsQuality, RoundSummary, SceneTheme, VisualEvent } from '@shared/types';

interface WeddingEffectsProps {
  quality: GraphicsQuality;
  theme: SceneTheme;
  effects: ActiveEffectState;
  cozkuFeverUntil: number;
  bonusRoundEndsAt: number;
  lastRoundSummary: RoundSummary | null;
  latestEvent: VisualEvent | null;
  confettiBurstKey: number;
  fireworkBurstKey: number;
  shatterBurstKey: number;
}

export function WeddingEffects({
  quality,
  theme,
  effects,
  cozkuFeverUntil,
  bonusRoundEndsAt,
  lastRoundSummary,
  latestEvent,
  confettiBurstKey,
  fireworkBurstKey,
  shatterBurstKey,
}: WeddingEffectsProps) {
  const sparksRef = useRef<THREE.Points>(null);
  const confettiRef = useRef<THREE.InstancedMesh>(null);
  const giftRainRef = useRef<THREE.InstancedMesh>(null);
  const carRef = useRef<THREE.Group>(null);
  const shieldRef = useRef<THREE.Mesh>(null);
  const hornWaveRef = useRef<THREE.Mesh>(null);
  const takiGroupRef = useRef<THREE.Group>(null);
  const giftRainUntilRef = useRef(0);
  const takiUntilRef = useRef(0);
  const giftRainColorRef = useRef(new THREE.Color('#fbbf24'));
  const lastGiftEventIdRef = useRef<string | null>(null);

  const now = Date.now();
  const hasShield = effects.shieldUntil > now;
  const hasConvoy = effects.weddingConvoyUntil > now;
  const isSpeedBoost = effects.speedBoostUntil > now;
  const isCozkuFever = cozkuFeverUntil > now;
  const isBonusRound = bonusRoundEndsAt > now;

  useEffect(() => {
    if (!latestEvent || latestEvent.id === lastGiftEventIdRef.current) return;
    if (latestEvent.type === 'gift' || latestEvent.giftAction) {
      lastGiftEventIdRef.current = latestEvent.id;
      giftRainUntilRef.current = Date.now() + 3800;
      if ((latestEvent.diamonds ?? 0) >= 20) {
        takiUntilRef.current = Date.now() + 3200;
      }
      const colorMap: Record<string, string> = {
        rose: '#fb7185',
        finger_heart: '#f97316',
        perfume: '#f472b6',
        donut: '#38bdf8',
        cap_mustache: '#fbbf24',
        hand_hearts: '#34d399',
        sunglasses: '#22d3ee',
        galaxy: '#e879f9',
        other: '#fde047',
      };
      giftRainColorRef.current.set(colorMap[latestEvent.giftAction ?? 'other'] ?? '#fde047');
    }
  }, [latestEvent]);

  // Ambient rising golden sparks
  const sparkCount = quality === 'pc_pro' ? 180 : 60;
  const sparkPositions = useMemo(() => {
    const arr = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 18;
      arr[i * 3 + 1] = Math.random() * 8 + 0.3;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 18;
    }
    return arr;
  }, [sparkCount]);

  // Confetti instances
  const confettiCount = quality === 'pc_pro' ? 160 : 55;
  const confettiMeta = useMemo(() => {
    const dummy = new THREE.Object3D();
    const colors = ['#fbbf24', '#f43f5e', '#ec4899', '#38bdf8', '#22c55e', '#a855f7'];
    return Array.from({ length: confettiCount }, (_, i) => ({
      x: (Math.random() - 0.5) * 13,
      y: Math.random() * 9 + 1,
      z: (Math.random() - 0.5) * 13,
      speed: 1.4 + Math.random() * 1.8,
      rotSpeed: (Math.random() - 0.5) * 6,
      color: new THREE.Color(colors[i % colors.length]),
      dummy,
    }));
  }, [confettiCount]);

  const burstBoostRef = useRef(0);
  const lastBurstKeys = useRef({ c: 0, f: 0, s: 0 });
  if (
    confettiBurstKey !== lastBurstKeys.current.c ||
    fireworkBurstKey !== lastBurstKeys.current.f ||
    shatterBurstKey !== lastBurstKeys.current.s
  ) {
    lastBurstKeys.current = { c: confettiBurstKey, f: fireworkBurstKey, s: shatterBurstKey };
    burstBoostRef.current = 1.0;
  }

  // 3D Falling Gift Rain (kept centered over podium so it never blocks outer camera)
  const giftRainCount = quality === 'pc_pro' ? 38 : 18;
  const giftRainMeta = useMemo(() => {
    const dummy = new THREE.Object3D();
    return Array.from({ length: giftRainCount }, () => ({
      x: (Math.random() - 0.5) * 5.2,
      y: Math.random() * 7 + 2.5,
      z: (Math.random() - 0.5) * 5.2,
      speed: 2.2 + Math.random() * 2.0,
      rot: Math.random() * Math.PI,
      dummy,
    }));
  }, [giftRainCount]);

  useFrame((state, delta) => {
    const tNow = Date.now();
    // Rising sparks (or falling snow in yayla_kisi)
    if (sparksRef.current) {
      const posAttr = sparksRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const isSnow = theme === 'yayla_kisi';
      for (let i = 0; i < sparkCount; i++) {
        let y = posAttr.getY(i);
        if (isSnow) {
          y -= delta * 1.1;
          if (y < 0.1) y = 9.5;
        } else {
          y += delta * (isSpeedBoost || isCozkuFever ? 1.8 : 0.75);
          if (y > 9.5) y = 0.2;
        }
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }

    // 3D Gift Rain (also active during Altın Yağmuru Bonus Round)
    if (giftRainRef.current) {
      const showGiftRain = tNow < giftRainUntilRef.current || hasConvoy || isBonusRound;
      giftRainRef.current.visible = showGiftRain;
      if (isBonusRound && tNow >= giftRainUntilRef.current) {
        giftRainColorRef.current.set('#fbbf24');
      }
      if (showGiftRain) {
        for (let i = 0; i < giftRainCount; i++) {
          const item = giftRainMeta[i];
          item.y -= delta * item.speed;
          if (item.y < 0.2) item.y = 8.8;
          item.dummy.position.set(
            item.x + Math.sin(state.clock.elapsedTime * 2.5 + i) * 0.2,
            item.y,
            item.z
          );
          item.dummy.rotation.set(
            state.clock.elapsedTime * 3 + item.rot,
            state.clock.elapsedTime * 2,
            0
          );
          item.dummy.scale.setScalar(1);
          item.dummy.updateMatrix();
          giftRainRef.current.setMatrixAt(i, item.dummy.matrix);
          giftRainRef.current.setColorAt(i, giftRainColorRef.current);
        }
        giftRainRef.current.instanceMatrix.needsUpdate = true;
        if (giftRainRef.current.instanceColor) giftRainRef.current.instanceColor.needsUpdate = true;
      }
    }

    // Falling confetti (accelerated on bursts or galaxy convoy)
    burstBoostRef.current = Math.max(0, burstBoostRef.current - delta * 0.25);
    const showConfetti = hasConvoy || burstBoostRef.current > 0.05;

    if (confettiRef.current) {
      confettiRef.current.visible = showConfetti;
      if (showConfetti) {
        for (let i = 0; i < confettiCount; i++) {
          const item = confettiMeta[i];
          item.y -= delta * item.speed * (hasConvoy ? 1.4 : 1.0);
          if (item.y < 0.1) item.y = 9.5;
          item.dummy.position.set(
            item.x + Math.sin(state.clock.elapsedTime * 2 + i) * 0.25,
            item.y,
            item.z
          );
          item.dummy.rotation.set(
            state.clock.elapsedTime * item.rotSpeed,
            state.clock.elapsedTime * item.rotSpeed * 0.7,
            0
          );
          item.dummy.scale.setScalar(1);
          item.dummy.updateMatrix();
          confettiRef.current.setMatrixAt(i, item.dummy.matrix);
          confettiRef.current.setColorAt(i, item.color);
        }
        confettiRef.current.instanceMatrix.needsUpdate = true;
        if (confettiRef.current.instanceColor) confettiRef.current.instanceColor.needsUpdate = true;
      }
    }

    // Decorated 3D Gelin Arabası orbiting outside the halay ring during Galaxy event
    if (carRef.current) {
      carRef.current.visible = hasConvoy;
      if (hasConvoy) {
        const a = state.clock.elapsedTime * 0.78;
        const r = 8.4;
        carRef.current.position.set(
          Math.cos(a) * r,
          0.28 + Math.sin(state.clock.elapsedTime * 16) * 0.015,
          Math.sin(a) * r
        );
        carRef.current.rotation.y = -a;
      }
    }

    if (hornWaveRef.current) {
      hornWaveRef.current.visible = hasConvoy;
      if (hasConvoy) {
        const pulse = (state.clock.elapsedTime * 1.8) % 1;
        hornWaveRef.current.scale.setScalar(0.5 + pulse * 1.9);
        const mat = hornWaveRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - pulse) * 0.65;
      }
    }

    // Takı Merasimi 3D Golden Arc to Podium
    if (takiGroupRef.current) {
      const showTaki = tNow < takiUntilRef.current;
      takiGroupRef.current.visible = showTaki;
      if (showTaki) {
        takiGroupRef.current.rotation.y = state.clock.elapsedTime * 2.2;
        takiGroupRef.current.position.y = 1.4 + Math.sin(state.clock.elapsedTime * 5) * 0.35;
      }
    }

    // Shield pulse
    if (shieldRef.current) {
      shieldRef.current.visible = hasShield;
      if (hasShield) {
        const s = 1 + Math.sin(state.clock.elapsedTime * 5) * 0.03;
        shieldRef.current.scale.set(s, s, s);
        shieldRef.current.rotation.y += delta * 0.6;
      }
    }
  });

  const shieldColor =
    effects.shieldOwnerSide === 'kiz'
      ? '#f472b6'
      : effects.shieldOwnerSide === 'oglan'
        ? '#38bdf8'
        : '#fbbf24';

  return (
    <group>
      {/* Floating warm sparks */}
      <points ref={sparksRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[sparkPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={quality === 'pc_pro' ? 0.11 : 0.09}
          color={
            theme === 'yayla_kisi'
              ? '#e0f2fe'
              : isCozkuFever
                ? '#fb7185'
                : isSpeedBoost
                  ? '#f43f5e'
                  : '#fde047'
          }
          transparent
          opacity={0.85}
          sizeAttenuation
        />
      </points>

      {/* 3D Falling Gift Rain */}
      <instancedMesh ref={giftRainRef} args={[undefined, undefined, giftRainCount]} visible={false}>
        <octahedronGeometry args={[0.09, 0]} />
        <meshStandardMaterial emissive="#fbbf24" emissiveIntensity={0.6} metalness={0.5} roughness={0.25} transparent opacity={0.85} />
      </instancedMesh>

      {/* Confetti rain */}
      <instancedMesh ref={confettiRef} args={[undefined, undefined, confettiCount]} visible={false}>
        <planeGeometry args={[0.11, 0.07]} />
        <meshBasicMaterial side={THREE.DoubleSide} transparent opacity={0.85} />
      </instancedMesh>

      {/* Kapı Tut Shield Barrier */}
      <mesh ref={shieldRef} position={[0, 1.3, 0]} visible={false}>
        <cylinderGeometry args={[2.75, 2.75, 2.5, 24, 1, true]} />
        <meshStandardMaterial
          color={shieldColor}
          emissive={shieldColor}
          emissiveIntensity={1.2}
          transparent
          opacity={0.22}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Takı Merasimi Orbiting Gold Bracelets above Podium */}
      <group ref={takiGroupRef} position={[0, 1.4, 0]} visible={false}>
        {[0, 1, 2].map((idx) => {
          const a = (idx / 3) * Math.PI * 2;
          return (
            <mesh key={idx} position={[Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.18, 0.045, 8, 18]} />
              <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={1.6} metalness={0.8} roughness={0.2} />
            </mesh>
          );
        })}
      </group>

      {/* Fireworks Sky Glows during Galaxy / Round End (tinted with winnerColor) */}
      {(hasConvoy || burstBoostRef.current > 0.1) && (
        <group position={[0, 7.2, -5]}>
          {[
            [-3.5, 0.8, 0, lastRoundSummary?.winnerColor || '#f43f5e'],
            [0, 1.8, -1.5, '#fbbf24'],
            [3.6, 0.9, 0.5, lastRoundSummary?.winnerColor || '#38bdf8'],
          ].map(([x, y, z, col], i) => (
            <mesh key={i} position={[x as number, y as number, z as number]}>
              <icosahedronGeometry args={[0.65, 1]} />
              <meshStandardMaterial
                color={col as string}
                emissive={col as string}
                emissiveIntensity={3}
                wireframe
              />
            </mesh>
          ))}
          {lastRoundSummary && burstBoostRef.current > 0.15 && (
            <Html position={[0, 2.8, 0]} center distanceFactor={14} zIndexRange={[8, 0]}>
              <div className="pointer-events-none whitespace-nowrap rounded-full border-2 border-amber-300 bg-slate-950/90 px-4 py-1 text-xs font-black text-amber-300 shadow-2xl">
                🎆 {lastRoundSummary.winnerTitle} 🎆
              </div>
            </Html>
          )}
        </group>
      )}

      {/* 3D Süslü Gelin Arabası (Galaxy Wedding Convoy) */}
      <group ref={carRef} visible={false}>
        {/* Car body */}
        <mesh position={[0, 0.35, 0]}>
          <boxGeometry args={[1.4, 0.55, 2.7]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.35} roughness={0.25} />
        </mesh>
        {/* Cabin */}
        <mesh position={[0, 0.78, -0.15]}>
          <boxGeometry args={[1.22, 0.42, 1.35]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.3} roughness={0.25} />
        </mesh>
        {/* Hood flower heart */}
        <mesh position={[0, 0.67, 0.85]}>
          <sphereGeometry args={[0.24, 10, 10]} />
          <meshStandardMaterial color="#f43f5e" emissive="#e11d48" emissiveIntensity={0.8} />
        </mesh>
        {/* Ribbons */}
        <mesh position={[0, 0.65, 0.35]} rotation={[0, 0.4, 0]}>
          <boxGeometry args={[1.44, 0.05, 0.08]} />
          <meshStandardMaterial color="#ec4899" />
        </mesh>
        {/* Headlights */}
        <mesh position={[-0.45, 0.38, 1.37]}>
          <sphereGeometry args={[0.1, 8, 8]} />
          <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={3} />
        </mesh>
        <mesh position={[0.45, 0.38, 1.37]}>
          <sphereGeometry args={[0.1, 8, 8]} />
          <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={3} />
        </mesh>
        {/* Horn sound-wave pulse */}
        <mesh ref={hornWaveRef} position={[0, 0.65, 1.5]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
          <ringGeometry args={[0.3, 0.42, 20]} />
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.6} side={THREE.DoubleSide} />
        </mesh>
        {/* Wheels */}
        {[
          [-0.72, 0.08, 0.8],
          [0.72, 0.08, 0.8],
          [-0.72, 0.08, -0.8],
          [0.72, 0.08, -0.8],
        ].map(([wx, wy, wz], idx) => (
          <mesh key={idx} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.25, 0.25, 0.16, 12]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
        ))}
      </group>
    </group>
  );
}
