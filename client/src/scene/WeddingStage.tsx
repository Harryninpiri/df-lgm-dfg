import { useEffect, useMemo, useRef, type ComponentRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';
import type { GameStateSnapshot, GraphicsQuality, PlayerState, VisualEvent } from '@shared/types';
import { VillageSquare } from './VillageSquare';
import { HalayDancer, type StageReaction } from './HalayDancer';
import { WeddingEffects } from './WeddingEffects';

interface WeddingStageProps {
  gameState: GameStateSnapshot;
  quality: GraphicsQuality;
  autoCamera: boolean;
  latestEvent: VisualEvent | null;
  reaction: StageReaction | null;
  confettiBurstKey: number;
  fireworkBurstKey: number;
  shatterBurstKey: number;
}

const PODIUM_SLOTS: Record<string, { pos: [number, number, number]; angle: number }> = {
  gelin: { pos: [-0.55, 0.58, -0.35], angle: 0.15 },
  damat: { pos: [0.55, 0.58, -0.35], angle: -0.15 },
  halaybasi: { pos: [0, 0.58, 0.95], angle: 0 },
  sagdic: { pos: [-1.25, 0.58, 0.45], angle: 0.35 },
  davulcu: { pos: [1.25, 0.58, 0.55], angle: -0.45 },
  zurnaci: { pos: [0.0, 0.58, -1.2], angle: 0 },
};

type CameraDirectorMode =
  | 'idle'
  | 'join_focus'
  | 'podium_focus'
  | 'shield_focus'
  | 'galaxy_sweep'
  | 'fireworks_wide';

interface DirectorState {
  mode: CameraDirectorMode;
  expiresAt: number;
  targetUsername: string | null;
  podiumAngleOffset: number;
}

function HalayCrowd({
  gameState,
  quality,
  autoCamera,
  latestEvent,
  reaction,
  confettiBurstKey,
  fireworkBurstKey,
  shatterBurstKey,
}: WeddingStageProps) {
  const ringGroupRef = useRef<THREE.Group>(null);
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const manualOverrideUntilRef = useRef(0);
  const lastEventIdRef = useRef<string | null>(null);
  const directorRef = useRef<DirectorState>({
    mode: 'idle',
    expiresAt: 0,
    targetUsername: null,
    podiumAngleOffset: 0,
  });
  const desiredCamPosRef = useRef(new THREE.Vector3(0, 7.6, 13.4));
  const desiredTargetRef = useRef(new THREE.Vector3(0, 1.3, -1.0));
  const smoothCamPosRef = useRef(new THREE.Vector3(0, 7.6, 13.4));
  const smoothTargetRef = useRef(new THREE.Vector3(0, 1.3, -1.0));

  const now = Date.now();
  const isBoosted = gameState.effects.speedBoostUntil > now;
  const speedMultiplier = isBoosted ? 1.85 : 1.0;

  // React ONLY to gift-triggered events (free chat/join/like/follow/share never hijack camera)
  useEffect(() => {
    if (!latestEvent || latestEvent.id === lastEventIdRef.current) return;
    lastEventIdRef.current = latestEvent.id;

    if (latestEvent.type === 'fireworks') {
      directorRef.current = { mode: 'fireworks_wide', expiresAt: Date.now() + 4400, targetUsername: null, podiumAngleOffset: 0 };
      return;
    }

    const isGiftTriggered =
      latestEvent.type === 'gift' ||
      latestEvent.type === 'shield_break' ||
      Boolean(latestEvent.giftAction);
    if (!isGiftTriggered) return;

    const t = Date.now();

    if (latestEvent.giftAction === 'galaxy') {
      directorRef.current = {
        mode: 'galaxy_sweep',
        expiresAt: t + 5800,
        targetUsername: latestEvent.username,
        podiumAngleOffset: 0,
      };
      return;
    }

    if (latestEvent.type === 'shield_break' || latestEvent.crowdReaction === 'shield' || latestEvent.crowdReaction === 'shatter') {
      directorRef.current = {
        mode: 'shield_focus',
        expiresAt: t + 3600,
        targetUsername: latestEvent.username,
        podiumAngleOffset: 0.35,
      };
      return;
    }

    if (latestEvent.isHalayJoin) {
      directorRef.current = {
        mode: 'join_focus',
        expiresAt: t + 2900,
        targetUsername: latestEvent.username,
        podiumAngleOffset: 0,
      };
      return;
    }

    if (
      latestEvent.giftAction === 'rose' ||
      latestEvent.giftAction === 'finger_heart' ||
      latestEvent.giftAction === 'perfume' ||
      latestEvent.giftAction === 'donut' ||
      latestEvent.giftAction === 'cap_mustache'
    ) {
      const angleMap: Record<string, number> = {
        rose: -0.55,
        finger_heart: 0.55,
        perfume: -0.22,
        donut: 0.22,
        cap_mustache: 0,
      };
      directorRef.current = {
        mode: 'podium_focus',
        expiresAt: t + 3600,
        targetUsername: latestEvent.username,
        podiumAngleOffset: angleMap[latestEvent.giftAction] ?? 0,
      };
      return;
    }

    // Any other gift focuses on the gift sender's dancer
    directorRef.current = {
      mode: 'join_focus',
      expiresAt: t + 2900,
      targetUsername: latestEvent.username,
      podiumAngleOffset: 0,
    };
  }, [latestEvent]);

  const { podiumDancers, ringDancers } = useMemo(() => {
    const podium: Array<{ player: PlayerState; pos: [number, number, number]; angle: number }> = [];
    const ring: PlayerState[] = [];
    const placedIds = new Set<string>();

    const roleOrder: Array<keyof typeof gameState.roles> = [
      'halaybasi',
      'gelin',
      'damat',
      'davulcu',
      'zurnaci',
      'sagdic',
    ];

    for (const roleKey of roleOrder) {
      const pid = gameState.roles[roleKey];
      if (!pid) continue;
      const p = gameState.players.find((pl) => pl.id === pid);
      if (p) {
        const slot = PODIUM_SLOTS[roleKey];
        podium.push({ player: { ...p, roles: [roleKey] }, pos: slot.pos, angle: slot.angle });
        placedIds.add(pid);
      }
    }

    for (const p of gameState.players) {
      if (!placedIds.has(p.id)) {
        ring.push(p);
      }
    }

    return { podiumDancers: podium, ringDancers: ring };
  }, [gameState.players, gameState.roles]);

  // Compute positions for ring dancers
  const ringPlacements = useMemo(() => {
    if (gameState.mode === 'kiz_oglan') {
      const kizList = ringDancers.filter((p) => p.team === 'kiz');
      const oglanList = ringDancers.filter((p) => p.team !== 'kiz');
      const placements: Array<{ player: PlayerState; pos: [number, number, number]; angle: number }> = [];

      const radius = 5.0;
      kizList.forEach((p, idx) => {
        const t = kizList.length === 1 ? 0.5 : idx / Math.max(1, kizList.length - 1);
        const theta = Math.PI * 0.62 + t * Math.PI * 0.76; // Left side semicircle
        const x = Math.cos(theta) * radius;
        const z = Math.sin(theta) * radius;
        placements.push({
          player: p,
          pos: [x, 0, z],
          angle: Math.atan2(-x, -z),
        });
      });

      oglanList.forEach((p, idx) => {
        const t = oglanList.length === 1 ? 0.5 : idx / Math.max(1, oglanList.length - 1);
        const theta = -Math.PI * 0.38 + t * Math.PI * 0.76; // Right side semicircle
        const x = Math.cos(theta) * radius;
        const z = Math.sin(theta) * radius;
        placements.push({
          player: p,
          pos: [x, 0, z],
          angle: Math.atan2(-x, -z),
        });
      });

      return placements;
    }

    // Circular halay ring with capacity management (#16): inner ring <= 26, outer ring for overflow
    const sorted = [...ringDancers].sort(
      (a, b) => b.diamonds - a.diamonds || b.lastActiveAt - a.lastActiveAt
    );
    const inner = sorted.slice(0, 26);
    const outer = sorted.slice(26);
    const placements: Array<{ player: PlayerState; pos: [number, number, number]; angle: number }> = [];

    const innerTotal = Math.max(1, inner.length);
    const innerRadius = innerTotal > 20 ? 5.2 : 4.7;
    inner.forEach((p, idx) => {
      const theta = (idx / innerTotal) * Math.PI * 2;
      const x = Math.cos(theta) * innerRadius;
      const z = Math.sin(theta) * innerRadius;
      placements.push({
        player: p,
        pos: [x, 0, z],
        angle: Math.atan2(-x, -z),
      });
    });

    if (outer.length > 0) {
      const outerRadius = 6.9;
      outer.forEach((p, idx) => {
        const theta = (idx / outer.length) * Math.PI * 2 + 0.15;
        const x = Math.cos(theta) * outerRadius;
        const z = Math.sin(theta) * outerRadius;
        placements.push({
          player: p,
          pos: [x, 0, z],
          angle: Math.atan2(-x, -z),
        });
      });
    }

    return placements;
  }, [gameState.mode, ringDancers]);

  // Animate halay ring + Action-driven Camera Director
  useFrame((state, delta) => {
    const elapsed = state.clock.elapsedTime;
    const tNow = Date.now();

    if (ringGroupRef.current) {
      if (gameState.mode !== 'kiz_oglan') {
        const reactionActive = reaction && performance.now() - reaction.startedAt < 2300;
        ringGroupRef.current.rotation.y += delta * (reactionActive ? 0.06 : 0.24) * speedMultiplier;
      } else {
        ringGroupRef.current.rotation.y = Math.sin(elapsed * 0.8) * 0.06;
      }
    }

    if (!autoCamera || !controlsRef.current || tNow < manualOverrideUntilRef.current) {
      return;
    }

    const dir = directorRef.current;
    if (dir.mode !== 'idle' && tNow > dir.expiresAt) {
      dir.mode = 'idle';
      dir.targetUsername = null;
    }

    const activeConvoy = gameState.effects.weddingConvoyUntil > tNow;
    const activeBoost = gameState.effects.speedBoostUntil > tNow;
    const activeMode: CameraDirectorMode = activeConvoy && dir.mode === 'idle' ? 'galaxy_sweep' : dir.mode;

    const desiredPos = desiredCamPosRef.current;
    const desiredTarget = desiredTargetRef.current;

    if (activeMode === 'galaxy_sweep' || activeMode === 'fireworks_wide') {
      const orbitAngle = elapsed * 0.34;
      const radius = activeMode === 'fireworks_wide' ? 15.8 : 14.8;
      desiredPos.set(
        Math.sin(orbitAngle) * radius,
        6.4 + Math.sin(elapsed * 0.8) * 1.1,
        Math.cos(orbitAngle) * radius
      );
      desiredTarget.set(0, 1.9, -0.4);
    } else if (activeMode === 'podium_focus') {
      const orbitAngle = dir.podiumAngleOffset + Math.sin(elapsed * 0.7) * 0.22;
      const radius = latestEvent?.crowdReaction === 'applause' ? 10.8 : 9.6;
      desiredPos.set(
        Math.sin(orbitAngle) * radius,
        4.35 + Math.sin(elapsed * 0.9) * 0.25,
        Math.cos(orbitAngle) * radius
      );
      desiredTarget.set(0, 1.55, 0);
    } else if (activeMode === 'shield_focus') {
      const orbitAngle = dir.podiumAngleOffset + Math.sin(elapsed * 1.1) * 0.28;
      const radius = 10.2;
      desiredPos.set(
        Math.sin(orbitAngle) * radius,
        5.2,
        Math.cos(orbitAngle) * radius
      );
      desiredTarget.set(0, 1.4, 0);
    } else if (activeMode === 'join_focus' && dir.targetUsername) {
      const ringItem = ringPlacements.find(
        (item) => item.player.username.toLowerCase() === dir.targetUsername?.toLowerCase()
      );
      const podiumItem = podiumDancers.find(
        (item) => item.player.username.toLowerCase() === dir.targetUsername?.toLowerCase()
      );

      if (ringItem && ringGroupRef.current) {
        const rotY = ringGroupRef.current.rotation.y;
        const [lx, , lz] = ringItem.pos;
        const cosR = Math.cos(rotY);
        const sinR = Math.sin(rotY);
        const wx = lx * cosR + lz * sinR;
        const wz = -lx * sinR + lz * cosR;
        const dancerAngle = Math.atan2(wx, wz);
        // Elevated outer-ring 3/4 view: no podium or ring dancers can ever block the lens
        const camRadius = ringPlacements.length > 26 ? 9.4 : 8.4;
        desiredPos.set(
          Math.sin(dancerAngle + 0.26) * camRadius,
          3.75,
          Math.cos(dancerAngle + 0.26) * camRadius
        );
        desiredTarget.set(wx * 0.85, 1.35, wz * 0.85);
      } else if (podiumItem) {
        desiredPos.set(
          podiumItem.pos[0] * 1.3 + 1.6,
          4.1,
          podiumItem.pos[2] + 6.8
        );
        desiredTarget.set(podiumItem.pos[0], 1.55, podiumItem.pos[2]);
      } else {
        const orbitAngle = elapsed * 0.2;
        desiredPos.set(Math.sin(orbitAngle) * 12.6, 6.8, Math.cos(orbitAngle) * 12.6);
        desiredTarget.set(0, 1.35, -0.6);
      }
    } else {
      // Idle / energetic speed-boost orbit
      const orbitSpeed = activeBoost ? 0.36 : 0.14;
      const orbitAngle = elapsed * orbitSpeed;
      const radius = activeBoost ? 11.6 : 13.0;
      const baseHeight = activeBoost ? 6.1 : 7.2;
      desiredPos.set(
        Math.sin(orbitAngle) * radius,
        baseHeight + Math.sin(elapsed * 0.45) * 0.65,
        Math.cos(orbitAngle) * radius
      );
      desiredTarget.set(0, 1.35, -0.65);
    }

    desiredPos.y = Math.max(activeMode === 'join_focus' ? 3.2 : 2.6, desiredPos.y);

    // Two-stage ease-in / ease-out smoothing so camera never snaps on mode/target changes
    const stage1 = 1 - Math.exp(-delta * 2.1);
    const stage2 = 1 - Math.exp(-delta * 2.4);
    smoothCamPosRef.current.lerp(desiredPos, stage1);
    smoothTargetRef.current.lerp(desiredTarget, stage1);

    state.camera.position.lerp(smoothCamPosRef.current, stage2);
    controlsRef.current.target.lerp(smoothTargetRef.current, stage2);

    // Smooth Dolly Zoom FOV transition
    const perspCam = state.camera as THREE.PerspectiveCamera;
    if (typeof perspCam.fov === 'number') {
      const targetFov = activeMode === 'join_focus' ? 43 : 46;
      if (Math.abs(perspCam.fov - targetFov) > 0.05) {
        perspCam.fov = THREE.MathUtils.lerp(perspCam.fov, targetFov, 1 - Math.exp(-delta * 1.6));
        perspCam.updateProjectionMatrix();
      }
    }

    controlsRef.current.update();
  });

  return (
    <>
      <VillageSquare
        quality={quality}
        theme={gameState.theme}
        lastWinnerTitle={gameState.lastRoundSummary?.winnerTitle}
      />
      {quality === 'pc_pro' && <Stars radius={40} depth={25} count={900} factor={3} saturation={0.3} fade />}

      <WeddingEffects
        quality={quality}
        theme={gameState.theme}
        effects={gameState.effects}
        cozkuFeverUntil={gameState.cozkuFeverUntil}
        bonusRoundEndsAt={gameState.bonusRoundEndsAt}
        lastRoundSummary={gameState.lastRoundSummary}
        latestEvent={latestEvent}
        confettiBurstKey={confettiBurstKey}
        fireworkBurstKey={fireworkBurstKey}
        shatterBurstKey={shatterBurstKey}
      />

      {podiumDancers.map((item, i) => (
        <HalayDancer
          key={item.player.roles[0] + ':' + item.player.id}
          player={item.player}
          targetPosition={item.pos}
          facingAngle={item.angle}
          isOnPodium={true}
          isAga={item.player.id === gameState.agaPlayerId}
          speedMultiplier={speedMultiplier}
          indexOffset={i}
          mode={gameState.mode}
          showSpeechBubbles={true}
          reaction={reaction}
        />
      ))}

      <group ref={ringGroupRef}>
        {ringPlacements.map((item, i) => (
          <HalayDancer
            key={item.player.id}
            player={item.player}
            targetPosition={item.pos}
            facingAngle={item.angle}
            isOnPodium={false}
            isAga={item.player.id === gameState.agaPlayerId}
            speedMultiplier={speedMultiplier}
            indexOffset={i}
            mode={gameState.mode}
            reaction={reaction}
            showSpeechBubbles={i < 18 || Boolean(item.player.lastCommentAt && Date.now() - item.player.lastCommentAt < 5000)}
          />
        ))}
      </group>

      {quality === 'pc_pro' && (
        <EffectComposer>
          <Bloom luminanceThreshold={0.9} mipmapBlur intensity={0.55} />
        </EffectComposer>
      )}

      <OrbitControls
        ref={controlsRef}
        enablePan={false}
        minDistance={2.2}
        maxDistance={22}
        minPolarAngle={0.25}
        maxPolarAngle={Math.PI / 1.95}
        target={[0, 1.3, -1.0]}
        onStart={() => {
          manualOverrideUntilRef.current = Date.now() + 8000;
        }}
        onEnd={() => {
          manualOverrideUntilRef.current = Date.now() + 5000;
        }}
      />
    </>
  );
}

export function WeddingStage(props: WeddingStageProps) {
  return (
    <Canvas
      fallback={<div className="p-4 text-white">Yayın sahnesi için WebGL donanım hızlandırmasını açın.</div>}
      shadows={props.quality === 'pc_pro'}
      dpr={props.quality === 'pc_pro' ? [1, 2] : [1, 1]}
      camera={{ position: [0, 7.6, 13.4], fov: 46, near: 0.1, far: 100 }}
      gl={{ antialias: props.quality === 'pc_pro', powerPreference: 'high-performance' }}
    >
      <HalayCrowd {...props} />
    </Canvas>
  );
}
