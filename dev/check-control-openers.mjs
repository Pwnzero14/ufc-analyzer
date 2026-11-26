// Private backup in, aggregate errors only out. No fighter, wager or ledger is printed.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { controlOpener } from '../dist/services/control-opener.js';
import { tmFeatures, tmLine, loadTmLines } from '../dist/services/tm-lines.js';
import models from '../dist/data/tm-lines-model.js';
import { PropLinePredictorService as P } from '../dist/services/PropLinePredictorService.js';
const path=process.argv[2], buf=fs.readFileSync(path);
const s=JSON.parse(path.endsWith('.gz')?zlib.gunzipSync(buf):buf).storage;
const norm=x=>String(x||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'');
const cache=new Map();
for(const [k,v] of Object.entries(s)) if(k.startsWith('ufcstats_') && Array.isArray(v?.fightHistory) && v.name) {
  if((cache.get(norm(v.name))?.fetchedAt??-1)<(v.fetchedAt??0))cache.set(norm(v.name),v);
}
const cutoff=Date.parse(models.CTRL.trainedTo), seen=new Set(), pairs=[], fallbacks=[];
await loadTmLines();
for(const r of s.prop_archive_v1??[]) {
  if(r.platform!=='pick6'||r.propType!=='ctrl'||!(r.openLine>0))continue;
  const at=Date.parse(r.date),key=norm(r.fighter)+'|'+at;
  if(!Number.isFinite(at)||seen.has(key))continue;
  seen.add(key);
  const asOf=name=>{
    const history=(cache.get(norm(name))?.fightHistory??[]).filter(h=>Date.parse(h.date)<at-864e5).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
    const mean=history.length?history.reduce((v,h)=>v+(h.td??0)+(h.sub??0),0)/history.length:null;
    return {history,style:mean==null?'balanced':mean>=2?'grappler':mean<1?'striker':'balanced',
      finishRate:history.length?history.filter(h=>/KO|TKO|SUB/i.test(h.method)).length/history.length:null};
  };
  // Books often abbreviate opponents. Resolve only through this fighter's bout on
  // the card date; its result and stats are excluded from both feature histories.
  const named=cache.get(norm(r.fighter))?.fightHistory?.filter(h=>Math.abs(Date.parse(h.date)-at)<3*864e5);
  const opponent=cache.has(norm(r.opponent))?r.opponent:named?.length===1?named[0].opponent:r.opponent;
  const a=asOf(r.fighter),b=asOf(opponent);
  const pred=(s.prop_predictions_v1??[]).find(e=>e.event===r.event)?.predictions?.find(p=>norm(p.fighter)===norm(r.fighter)&&norm(p.opponent)===norm(opponent));
  const rounds=pred?.scheduledRounds===5?5:3;
  const minutes=P.estimateExpectedMinutes(a,b,rounds).expectedMin;
  const hist=controlOpener(a,b,minutes,null,false);
  if(hist)fallbacks.push(Math.abs(hist.minutes-r.openLine)*60);
  if(!(at>cutoff+864e5))continue;
  const tm=tmLine('CTRL',tmFeatures(a.history,b.history,at,rounds,null));
  const q=controlOpener(a,b,minutes,tm,false);
  if(q && tm!=null)pairs.push([Math.abs(tm-r.openLine)*60,Math.abs(q.minutes-r.openLine)*60]);
}
const avg=a=>a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length):null;
console.log({historyOnlyRows:fallbacks.length,historyOnlyMAESeconds:avg(fallbacks),postTrainingPairedRows:pairs.length,rawMAESeconds:avg(pairs.map(p=>p[0])),candidateMAESeconds:avg(pairs.map(p=>p[1]))});
