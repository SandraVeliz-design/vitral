// Descarga los recursos CC0 de Poly Haven. Uso: node tools/fetch-assets.mjs
import { mkdir, writeFile, stat } from 'node:fs/promises';
const ua = { headers: { 'user-agent': 'game-asset-fetch/1.0' } };
const TEX = ['cliff_side', 'coast_sand_rocks_02', 'mossy_rock', 'burned_ground_01', 'castle_brick_07',
  'mossy_cobblestone', 'dark_rock', 'rock_ground_02', 'volcanic_rock_tiles', 'rock_boulder_cracked', 'bark_brown_02'];
const SKY = ['ivy_beach_dusk', 'misty_pines', 'belfast_sunset_puresky', 'qwantani_moonrise_puresky', 'industrial_sunset_puresky'];

const exists = p => stat(p).then(s => s.size > 0, () => false);
async function save(url, path) {
  if (await exists(path)) return `= ${path}`;
  const r = await fetch(url, ua);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  const b = Buffer.from(await r.arrayBuffer());
  await writeFile(path, b);
  return `+ ${path} ${(b.length / 1024) | 0} KB`;
}
const files = async id => (await fetch(`https://api.polyhaven.com/files/${id}`, ua)).json();

await Promise.all(['public/tex', 'downloads/sky'].map(d => mkdir(d, { recursive: true })));
const jobs = [
  ...TEX.map(async id => {
    const f = await files(id);
    return Promise.all([['Diffuse', 'd'], ['nor_gl', 'n'], ['Rough', 'r']].map(([k, s]) =>
      save(f[k]['1k'].jpg.url, `public/tex/${id}_${s}.jpg`)));
  }),
  ...SKY.map(async id => save((await files(id)).tonemapped.url, `downloads/sky/${id}.jpg`)),
];
for (const r of await Promise.allSettled(jobs)) console.log(r.status === 'fulfilled' ? [r.value].flat().join('\n') : 'ERROR ' + r.reason);
