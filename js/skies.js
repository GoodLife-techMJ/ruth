// 天色：一天裡的時辰和天氣。每一幕挑一個，再加上 place 說明在哪裡
import { DARK, DAY, DUSK2, GOLD, MORN } from './kit.js';

export const SKY = {
  dawn: { ...MORN, stars: 0.15, hemiI: 1.15, keyI: 1.6 },
  morning: { ...DAY, top: '#4c8ed4', mid: '#c4dce0', bot: '#fff0c8', fog: '#dce0c8' },
  noon: { ...DAY, top: '#3c88d8', mid: '#b0d8e8', bot: '#f8f0cc', fog: '#d8e4d0', hemiI: 1.42, keyI: 2.6 },
  gold: { ...GOLD },
  harvest: { ...GOLD, top: '#6c94c8', mid: '#f0d09c', bot: '#ffe4a4', fog: '#f0d49c', key: '#ffe0a0', hemiI: 1.32, keyI: 2.4 },
  dusk: { ...DUSK2, stars: 0.25, hemiI: 1.12, keyI: 1.3 },
  ember: { ...DUSK2, top: '#2c2450', mid: '#b05c54', bot: '#ffa468', fog: '#a86458', stars: 0.3, hemiI: 1.02, keyI: 1.2 },
  night: { ...DARK, top: '#0a1034', mid: '#1c2a62', bot: '#46568c', fog: '#283668', stars: 1, hemiI: 1.02, keyI: 1.2 },
  deepnight: { ...DARK, top: '#050820', mid: '#101a44', bot: '#28366c', fog: '#1a2450', stars: 1.3, hemiI: 0.82, keyI: 1 },
  scorch: { ...DAY, top: '#6c98c4', mid: '#ecd0a0', bot: '#ffe4b0', fog: '#ecd0a0', key: '#ffe8b4', hemiI: 1.36, keyI: 2.5, sat: 0.96 },
  dust: { ...DAY, top: '#9c8468', mid: '#cca878', bot: '#e8c894', fog: '#d0ac7c', key: '#ffdca0', hemiI: 1.12, keyI: 1.5, sat: 0.84, fogN: 12, fogF: 62 },
  storm: { ...DAY, top: '#2c3850', mid: '#5c6880', bot: '#a09ca0', fog: '#6c7484', key: '#c4d0e4', hemi: '#c0cce0', hemiI: 1.02, keyI: 1.05, sat: 0.78, stars: 0 },
  mist: { ...DAY, top: '#8ca4b4', mid: '#b8c8cc', bot: '#dce0d4', fog: '#c0ccc8', key: '#f0f4ec', hemiI: 1.3, keyI: 1.3, sat: 0.86, fogN: 8, fogF: 52 },
  bronze: { ...DAY, top: '#6c4824', mid: '#a87434', bot: '#d8a454', fog: '#a87840', key: '#ffc878', hemi: '#e8bc88', hemiI: 1, keyI: 1.4, sat: 0.7, stars: 0 },
  ash: { ...DAY, top: '#3c3440', mid: '#6c5c5c', bot: '#a88c78', fog: '#74645f', key: '#d8c0b0', hemi: '#b8a8a4', hemiI: 0.95, keyI: 0.9, sat: 0.55, stars: 0 },
  blaze: { ...DARK, top: '#0c0610', mid: '#30101a', bot: '#7c2c1c', fog: '#34141a', hemi: '#d8a090', ground: '#3c1c18', key: '#ffa060', hemiI: 0.86, keyI: 1, stars: 0.1, vig: 0.62, bloom: 0.62 },
  glory: { ...GOLD, top: '#5c90d0', mid: '#ffe4b0', bot: '#fff4d0', fog: '#fce8bc', key: '#fff0c0', hemiI: 1.45, keyI: 2.5, bloom: 0.52 },
};
