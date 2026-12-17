// Empaqueta el juego en un único HTML autocontenido (three + todos los módulos inline).
// Uso: node build.mjs  →  genera dist/el-rey-del-mana.html
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root=path.dirname(new URL(import.meta.url).pathname);
const out=await esbuild.build({
 entryPoints:[path.join(root,'src/main.js')],
 bundle:true,
 format:'iife',
 minify:true,
 target:['es2020'],
 write:false,
 legalComments:'none',
});
const js=out.outputFiles[0].text;
const shell=fs.readFileSync(path.join(root,'index.html'),'utf8');
// Sustituye el <script type="module" src> + importmap por el bundle inline.
let html=shell
 .replace(/<script type="importmap">[\s\S]*?<\/script>/,'')
 .replace(/<script type="module" src="\.\/src\/main\.js"><\/script>/,()=>'<script>'+js+'</script>');
if(html===shell)throw new Error('no se pudo inyectar el bundle (¿cambió index.html?)');
fs.mkdirSync(path.join(root,'dist'),{recursive:true});
const dest=path.join(root,'dist/el-rey-del-mana.html');
fs.writeFileSync(dest,html);
console.log('✔',dest,(fs.statSync(dest).size/1024).toFixed(0)+' KB');