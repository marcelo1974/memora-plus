import path from 'node:path';
import sharp from 'sharp';

// Installation icons only. The header and splash retain their existing logo.
const source = path.resolve('src/assets/images/memora-app-icon.png');
const foreground = await sharp(source)
  .extract({ left: 112, top: 64, width: 1024, height: 1024 })
  .png().toBuffer();
for (const [name, size] of [
  ['pwa-192x192.png', 192], ['icon-192.png', 192],
  ['pwa-512x512.png', 512], ['icon-512.png', 512],
  ['apple-touch-icon.png', 180],
]) {
  await sharp(foreground).resize(size, size).png()
    .toFile(path.resolve('public', name));
}
// A separate padded version preserves the emblem under Android icon masks.
const inner = await sharp(foreground).resize(378, 378).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 3,
  background: '#031b3a' } })
  .composite([{ input: inner, gravity: 'center' }]).png()
  .toFile(path.resolve('public/pwa-maskable-512x512.png'));
console.log('Installation icons generated.');
