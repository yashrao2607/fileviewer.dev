import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
function textOf(h){return h.replace(/<script[\s\S]*?<\/script>/g,' ').replace(/<style[\s\S]*?<\/style>/g,' ').replace(/<head[\s\S]*?<\/head>/g,' ').replace(/<[^>]+>/g,' ').replace(/&[a-z]+;/g,' ').replace(/\s+/g,' ').trim();}
function sh(t,n=5){const w=t.toLowerCase().split(/\s+/);const s=new Set();for(let i=0;i+n<=w.length;i++)s.add(w.slice(i,i+n).join(' '));return s;}
function jac(a,b){let c=0;for(const x of a)if(b.has(x))c++;return c/(a.size+b.size-c||1);}
const pages=[];
async function walk(d,b=''){for(const e of await readdir(join('dist',d),{withFileTypes:true})){const rel=b?`${b}/${e.name}`:e.name;if(e.isDirectory()){if(['assets','icons','.well-known'].includes(e.name))continue;await walk(join(d,e.name),rel);}else if(e.name==='index.html'){const h=await readFile(join('dist',d,e.name),'utf8');pages.push({path:`/${b}`,text:textOf(h)});}}}
await walk('.');
const content=pages.filter(p=>p.path!=='/');
const counts=content.map(p=>({path:p.path,words:p.text.split(/\s+/).length})).sort((a,b)=>a.words-b.words);
console.log(`content pages: ${content.length}`);
console.log(`words: min ${counts[0].words}, median ${counts[Math.floor(counts.length/2)].words}, max ${counts.at(-1).words}`);
const s2=content.map(p=>({path:p.path,s:sh(p.text)}));
const pairs=[];
for(let i=0;i<s2.length;i++)for(let j=i+1;j<s2.length;j++){const v=jac(s2[i].s,s2[j].s);pairs.push({a:s2[i].path,b:s2[j].path,v});}
pairs.sort((x,y)=>y.v-x.v);
console.log(`pairs > 0.5: ${pairs.filter(p=>p.v>0.5).length}`);
console.log(`pairs > 0.4: ${pairs.filter(p=>p.v>0.4).length}`);
console.log(`pairs > 0.3: ${pairs.filter(p=>p.v>0.3).length}`);
console.log('worst 6:');
for(const p of pairs.slice(0,6))console.log(`  ${p.v.toFixed(3)}  ${p.a}  vs  ${p.b}`);
