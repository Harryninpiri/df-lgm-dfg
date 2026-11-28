import { useMemo } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { GraphicsQuality, SceneTheme } from '@shared/types';

interface VillageSquareProps {
  quality: GraphicsQuality;
  theme: SceneTheme;
  lastWinnerTitle?: string;
}

const THEME_CONFIG: Record<
  SceneTheme,
  {
    sky: string;
    fog: string;
    groundColor: string;
    roofColor: string;
    ambientColor: string;
    ringColor: string;
  }
> = {
  koy_meydani: {
    sky: '#110c21',
    fog: '#110c21',
    groundColor: '#ffffff',
    roofColor: '#7f2d21',
    ambientColor: '#c7b8ea',
    ringColor: '#f59e0b',
  },
  kir_dugunu: {
    sky: '#081c15',
    fog: '#081c15',
    groundColor: '#4d7c4f',
    roofColor: '#582f0e',
    ambientColor: '#a7f3d0',
    ringColor: '#34d399',
  },
  bogaz_yalisi: {
    sky: '#061326',
    fog: '#061326',
    groundColor: '#cbd5e1',
    roofColor: '#1e293b',
    ambientColor: '#bae6fd',
    ringColor: '#38bdf8',
  },
  yayla_kisi: {
    sky: '#0b1628',
    fog: '#0b1628',
    groundColor: '#e2e8f0',
    roofColor: '#f1f5f9',
    ambientColor: '#e0f2fe',
    ringColor: '#fde047',
  },
};

function createCobblestoneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#241b29';
  ctx.fillRect(0, 0, 512, 512);

  const cols = 10;
  const rows = 10;
  const w = 512 / cols;
  const h = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const offset = (r % 2) * (w * 0.5);
      const x = (c * w + offset) % 512;
      const y = r * h;
      const shade = 38 + ((r * 13 + c * 29) % 24);
      ctx.fillStyle = `rgb(${shade + 12}, ${shade - 4}, ${shade + 8})`;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, w - 5, h - 5, 8);
      ctx.fill();

      ctx.strokeStyle = 'rgba(20, 12, 24, 0.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  return tex;
}

function AnatolianHouse({
  position,
  rotationY = 0,
  scale = 1,
  roofColor = '#7f2d21',
}: {
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  roofColor?: string;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {/* Stone ground floor */}
      <mesh position={[0, 1.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[5.4, 2.8, 4.2]} />
        <meshStandardMaterial color="#5b463c" roughness={0.9} />
      </mesh>

      {/* Upper timber-framed Anatolian projection (cumba) */}
      <mesh position={[0, 3.8, 0.25]} castShadow receiveShadow>
        <boxGeometry args={[5.8, 2.2, 4.6]} />
        <meshStandardMaterial color="#c9b18c" roughness={0.85} />
      </mesh>

      {/* Wooden beams */}
      {[-2.85, -0.95, 0.95, 2.85].map((x, idx) => (
        <mesh key={idx} position={[x, 3.8, 2.57]}>
          <boxGeometry args={[0.18, 2.2, 0.08]} />
          <meshStandardMaterial color="#4a2b18" roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0, 2.75, 2.57]}>
        <boxGeometry args={[5.85, 0.2, 0.1]} />
        <meshStandardMaterial color="#4a2b18" roughness={0.8} />
      </mesh>

      {/* Peaked tiled roof */}
      <mesh position={[0, 5.85, 0.25]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[4.6, 2.2, 4]} />
        <meshStandardMaterial color={roofColor} roughness={0.85} />
      </mesh>

      {/* Warm glowing windows */}
      {[-1.5, 1.5].map((x, i) => (
        <group key={i} position={[x, 3.9, 2.58]}>
          <mesh>
            <planeGeometry args={[0.95, 1.1]} />
            <meshStandardMaterial
              color="#ffd27d"
              emissive="#ff9f2e"
              emissiveIntensity={1.6}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[1.05, 0.08, 0.04]} />
            <meshStandardMaterial color="#3c2112" />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.08, 1.15, 0.04]} />
            <meshStandardMaterial color="#3c2112" />
          </mesh>
        </group>
      ))}

      {/* Wooden door & warm porch lantern */}
      <mesh position={[0, 1.0, 2.12]}>
        <boxGeometry args={[1.1, 2.0, 0.08]} />
        <meshStandardMaterial color="#3c2112" />
      </mesh>
      <mesh position={[0.9, 1.8, 2.25]}>
        <sphereGeometry args={[0.14, 10, 10]} />
        <meshStandardMaterial color="#ffdf91" emissive="#ff9900" emissiveIntensity={2.5} />
      </mesh>
    </group>
  );
}

function WeddingTable({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.95, 0.95, 0.08, 16]} />
        <meshStandardMaterial color="#991b1b" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.1, 0.14, 0.5, 8]} />
        <meshStandardMaterial color="#422006" />
      </mesh>
      {/* Glowing centerpiece candle */}
      <mesh position={[0, 0.62, 0]}>
        <cylinderGeometry args={[0.06, 0.06, 0.16, 8]} />
        <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={2} />
      </mesh>
    </group>
  );
}

function StringLights() {
  const bulbs = useMemo(() => {
    const arr: { pos: [number, number, number]; color: string }[] = [];
    const palette = ['#fbbf24', '#fb7185', '#fde047', '#f472b6', '#38bdf8'];
    const radius = 11.2;
    const count = 28;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const sag = Math.sin(i * 1.4) * 0.35;
      arr.push({
        pos: [Math.cos(a) * radius, 5.4 + sag, Math.sin(a) * radius],
        color: palette[i % palette.length],
      });
    }
    return arr;
  }, []);

  return (
    <group>
      {/* Lantern posts */}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 11.3, 2.8, Math.sin(a) * 11.3]}>
            <cylinderGeometry args={[0.09, 0.12, 5.6, 8]} />
            <meshStandardMaterial color="#3b2314" />
          </mesh>
        );
      })}
      {/* Warm fairy bulbs */}
      {bulbs.map((b, i) => (
        <mesh key={i} position={b.pos}>
          <sphereGeometry args={[0.13, 8, 8]} />
          <meshStandardMaterial color={b.color} emissive={b.color} emissiveIntensity={2.4} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

export function VillageSquare({ quality, theme, lastWinnerTitle }: VillageSquareProps) {
  const floorTex = useMemo(() => createCobblestoneTexture(), []);
  const cfg = THEME_CONFIG[theme] ?? THEME_CONFIG.koy_meydani;

  return (
    <group>
      {/* Atmosphere */}
      <color attach="background" args={[cfg.sky]} />
      <fog attach="fog" args={[cfg.fog, 18, 46]} />

      {/* Lighting */}
      <ambientLight intensity={0.78} color={cfg.ambientColor} />
      <hemisphereLight args={['#4c1d95', '#291713', 0.8]} />
      <directionalLight
        position={[8, 16, 10]}
        intensity={1.25}
        color="#ffe4b5"
        castShadow={quality === 'pc_pro'}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />

      {/* Central Podium Spotlight */}
      <spotLight
        position={[0, 11, 2]}
        angle={0.55}
        penumbra={0.65}
        intensity={quality === 'pc_pro' ? 90 : 65}
        color="#fff0c2"
        castShadow={quality === 'pc_pro'}
      />
      <pointLight position={[0, 3.2, 0]} intensity={10} distance={14} color="#fbbf24" />
      <pointLight position={[-7, 4, -5]} intensity={8} distance={15} color="#f472b6" />
      <pointLight position={[7, 4, -5]} intensity={8} distance={15} color="#38bdf8" />

      {/* Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[32, 48]} />
        <meshStandardMaterial map={floorTex} color={cfg.groundColor} roughness={0.9} metalness={0.05} />
      </mesh>

      {/* Bosphorus water ring in bogaz_yalisi theme */}
      {theme === 'bogaz_yalisi' && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
          <ringGeometry args={[14, 34, 48]} />
          <meshStandardMaterial color="#0284c7" roughness={0.2} metalness={0.6} />
        </mesh>
      )}

      {/* Dance ring decorative golden border */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[5.75, 5.95, 64]} />
        <meshStandardMaterial color={cfg.ringColor} emissive={cfg.ringColor} emissiveIntensity={0.8} />
      </mesh>

      {/* Winning City / Champion Arch Monument behind Podium */}
      <group position={[0, 0, -4.4]}>
        <mesh position={[-1.9, 1.9, 0]}>
          <cylinderGeometry args={[0.09, 0.11, 3.8, 8]} />
          <meshStandardMaterial color="#4a2511" />
        </mesh>
        <mesh position={[1.9, 1.9, 0]}>
          <cylinderGeometry args={[0.09, 0.11, 3.8, 8]} />
          <meshStandardMaterial color="#4a2511" />
        </mesh>
        <mesh position={[0, 3.65, 0]}>
          <boxGeometry args={[4.2, 0.48, 0.22]} />
          <meshStandardMaterial color="#78350f" metalness={0.3} roughness={0.5} />
        </mesh>
        <mesh position={[0, 3.65, 0.12]}>
          <planeGeometry args={[3.9, 0.36]} />
          <meshStandardMaterial color="#1e1b4b" emissive="#4338ca" emissiveIntensity={0.6} />
        </mesh>
        {lastWinnerTitle && (
          <Html position={[0, 3.68, 0.18]} center distanceFactor={13} zIndexRange={[5, 0]}>
            <div className="pointer-events-none whitespace-nowrap rounded-full border border-amber-400/60 bg-slate-950/90 px-3 py-0.5 text-[10px] font-black text-amber-300 shadow-lg">
              🏆 {lastWinnerTitle}
            </div>
          </Html>
        )}
      </group>

      {/* Central Raised Halaybaşı / Gelin-Damat Podium (Kürsü) */}
      <group position={[0, 0, 0]}>
        {/* Outer wooden step */}
        <mesh position={[0, 0.18, 0]} receiveShadow castShadow>
          <boxGeometry args={[4.4, 0.36, 4.4]} />
          <meshStandardMaterial color="#4a2511" roughness={0.75} />
        </mesh>
        {/* Main crimson velvet platform */}
        <mesh position={[0, 0.45, 0]} receiveShadow castShadow>
          <boxGeometry args={[3.7, 0.24, 3.7]} />
          <meshStandardMaterial color="#881337" roughness={0.55} />
        </mesh>
        {/* Golden trim */}
        <mesh position={[0, 0.56, 0]}>
          <boxGeometry args={[3.78, 0.06, 3.78]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.6} roughness={0.3} />
        </mesh>
        {/* Center emblem */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.59, 0]}>
          <ringGeometry args={[0.95, 1.15, 32]} />
          <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={0.9} />
        </mesh>
      </group>

      {/* Anatolian Village Houses Backdrop */}
      <AnatolianHouse position={[-6.8, 0, -12.5]} rotationY={0.28} scale={1.15} roofColor={cfg.roofColor} />
      <AnatolianHouse position={[0.2, 0, -14.2]} rotationY={0.0} scale={1.25} roofColor={cfg.roofColor} />
      <AnatolianHouse position={[7.2, 0, -12.3]} rotationY={-0.3} scale={1.15} roofColor={cfg.roofColor} />
      <AnatolianHouse position={[-12.8, 0, -5.5]} rotationY={0.95} scale={1.0} roofColor={cfg.roofColor} />
      <AnatolianHouse position={[12.8, 0, -5.5]} rotationY={-0.95} scale={1.0} roofColor={cfg.roofColor} />

      {/* Village Wedding Tables */}
      <WeddingTable position={[-8.8, 0, 1.5]} />
      <WeddingTable position={[8.8, 0, 1.5]} />
      <WeddingTable position={[-7.5, 0, -6.2]} />
      <WeddingTable position={[7.5, 0, -6.2]} />

      {/* Courtyard Fairy Lights */}
      <StringLights />
    </group>
  );
}
