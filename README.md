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

## TikTok yayını

Panelde @ozurludiyeyorumladim hazır gelir. Hesap TikTok'ta canlıyken panelden **Bağlan**'ı seçin.

- **Geliştirme:** `npm run dev` ile panel `http://localhost:5173`, yayın sahnesi `http://localhost:5173/yayin`.
- **Yayın için:** `npm run build` ve ardından `npm start` ile panel `http://localhost:3001`, yayın sahnesi `http://localhost:3001/yayin`.

Yayın yazılımına `/yayin` adresini 1080 × 1920 tarayıcı kaynağı olarak ekleyin. Kaynağın etkileşim ekranından **Yayın sesini aç**'a tıklayın. Akış sırasında yayın kaynağını ve oyun sunucusunu açık tutun. Paneli kapatabilirsiniz.

Sunucu yerel bilgisayardan erişime açıktır. Demo hediyeleri ile canlı yayın geçmişi ayrıdır. Önceki sürümün verisi `server/data/memleket-stats.json` dosyasında kalır; yeni canlı geçmiş `server/data/memleket-live-stats.json` dosyasına yazılır.

## Vercel

Vercel ayarı herkese açık, tarayıcı içinde çalışan demo sahnesini yayınlar. Canlı TikTok bağlantısı ve yayıncı paneli yerelde çalışır. Public demo, canlı yayının oyun verisini kullanmaz.
