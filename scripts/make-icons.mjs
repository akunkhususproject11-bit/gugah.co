// Membuat ikon PWA dari logo GUGAH.CO (jalankan sekali; hasil disimpan di public/icons).
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

mkdirSync('public/icons', { recursive: true });

const svg = (size, maskable) => {
  const pad = maskable ? size * 0.22 : size * 0.14;
  const inner = size - pad * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect width="${size}" height="${size}" fill="#06301f"/>
    <g transform="translate(${pad}, ${pad + inner * 0.02}) scale(${inner / 66}, ${inner / 68})">
      <path fill="#14a05a" d="M1 1 65 33 14 66V46l24-13L1 18z"/>
      <path fill="#3ddc8f" d="M1 20l33 13L1 52z"/>
    </g>
  </svg>`;
};

const jobs = [
  ['public/icons/icon-192.png', 192, false],
  ['public/icons/icon-512.png', 512, false],
  ['public/icons/maskable-512.png', 512, true],
];

for (const [file, size, maskable] of jobs) {
  await sharp(Buffer.from(svg(size, maskable))).png().toFile(file);
  console.log('dibuat', file);
}
// Favicon SVG
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 66 68"><rect width="66" height="68" rx="12" fill="#06301f"/><g transform="translate(10,11) scale(0.7)"><path fill="#14a05a" d="M1 1 65 33 14 66V46l24-13L1 18z"/><path fill="#3ddc8f" d="M1 20l33 13L1 52z"/></g></svg>`;
await sharp(Buffer.from(favicon)).resize(64, 64).png().toFile('public/icons/favicon.png');
console.log('dibuat public/icons/favicon.png');
