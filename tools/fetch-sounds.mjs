// Descarga paquetes de sonido CC0 de OpenGameArt. Uso: node tools/fetch-sounds.mjs
import { mkdir, writeFile } from 'node:fs/promises';
const B='https://opengameart.org/sites/default/files/';
const Z=['100-CC0-SFX_0.zip','sfx_100_v2.zip','sfx_breaking_and_falling.zip','sci-fi-sfx.zip','80-CC0-RPG-SFX_0.zip','80-CC0-creature-SFX_0.zip','sfx_loops.zip'];
await mkdir('downloads/sounds',{recursive:true});
const r=await Promise.allSettled(Z.map(async z=>{const x=await fetch(B+z,{headers:{'user-agent':'game-asset-fetch/1.0'}});
 if(!x.ok) throw new Error(z+' '+x.status);const b=Buffer.from(await x.arrayBuffer());await writeFile('downloads/sounds/'+z,b);return z+' '+(b.length>>10)+' KB'}));
r.forEach(x=>console.log(x.value||String(x.reason)));
