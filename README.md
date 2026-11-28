# Memleket Düğünü — 3D TikTok Live Etkileşimli Oyun

Dikey (**9:16**) canlı yayın kadrajında çalışan, gerçek zamanlı TikTok Live etkileşimli 3D Anadolu kır düğünü & halay oyunu.

## Klasör Yapısı
- `shared/`: 81 il plaka sözlüğü (`provinces.ts`) ve ortak Socket/State tipleri (`types.ts`)
- `server/`: Node.js + TypeScript + `tiktok-live-connector` (v2+) + EulerStream/TikFinity WebSocket köprüsü + `Socket.io` + Demo Simülasyon Motoru
- `client/`: React 19 + Three.js (`@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`) + TailwindCSS + Web Audio Davul/Zurna sentezi + Canlı Spiker (TTS)

## Çalıştırma
```bash
npm run dev
```
- Oyun ve Yayıncı Kontrol Paneli: `http://localhost:5173`
- WebSocket / API Sunucusu: `http://localhost:3001`
