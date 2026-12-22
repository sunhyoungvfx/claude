// Three.js와 소스를 합쳐 오프라인에서도 열리는 index.html 하나로 만든다.
import {buildSync} from 'esbuild';
import {readFileSync, writeFileSync} from 'node:fs';
const three = buildSync({entryPoints: ['src/three-entry.js'], bundle: true, minify: true, format: 'iife',
  globalName: 'THREE', legalComments: 'inline', write: false}).outputFiles[0].text;
const read = f => readFileSync(f, 'utf8');
writeFileSync('index.html', `${read('src/head.html')}<script>\n${three}</script>\n<script>\n${read('src/app.js')}</script></body></html>\n`);
