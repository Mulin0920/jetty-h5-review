'use strict';
const fs = require('node:fs');
const esbuild = require('esbuild');
process.chdir(__dirname);
fs.mkdirSync('dist',{recursive:true});
esbuild.buildSync({
  entryPoints:['app.jsx'],bundle:true,format:'iife',platform:'browser',
  outdir:'dist',target:['safari15','chrome100'],minify:true,
  define:{'process.env.NODE_ENV':'"production"'},legalComments:'eof'
});
for(const file of ['index.html','mark.svg'])fs.copyFileSync(file,'dist/'+file);
const report = Object.fromEntries(['app.css','app.js','index.html','mark.svg'].map(file=>[file,fs.statSync('dist/'+file).size]));
console.log(report);
if(Object.values(report).reduce((a,b)=>a+b)>340000)throw Error('First-page transfer budget exceeded');

