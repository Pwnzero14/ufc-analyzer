import assert from 'node:assert/strict';
import { gradeShadowSs, lockShadowSs, observeShadowSs, shadowDay, shadowDurationQuote, shadowForecast, shadowKey, shadowEngineTargets } from '../dist/services/shadow-book-ss.js';
import { buildObservations, lwCardFrom } from '../dist/services/line-watch.js';
import { createShadowSsWatcher, isShadowSsChange } from '../dist/services/shadow-book-tracker.js';

const f1 = 'Alex North', f2 = 'Jordan Lake', day = '2026-12-05';
const now = Date.parse('2026-12-03T18:00:00Z');
const trial = () => ({ day, f1, f2 });
const history = [20, 32, 43, 55, 62, 71].map((ss,i) => ({
  date:'2026-0'+(i+1)+'-01', sigStr:ss, timeSecs:i<3?300:850, oppStats:{sigStr:ss+2},
}));
const quote = { at:now-1000, book:'dk', rounds:1.5, pOver:.7 };
const card = lwCardFrom({event:'Example: North vs Lake',date:day,fighters:[{f1,f2}]});
const feed = { lines_pick6:{fighters:[{name:f1,opponent:f2,line_ss:2.5}]} };
assert.equal(buildObservations(feed,card).length,0);
assert.equal(buildObservations(feed,card,{includeLowSs:true})[0].line,2.5);
const roundOdds = { f1, f2, dk:{
  open:{at:now-1000,ladder:{'1.5':{over:-170,under:145}}},
  last:{at:now,ladder:{'1.5':{over:-300,under:260}}},
} };
assert.equal(shadowDay('Dec. 5, 2026'),day);
assert.equal(shadowKey(day,f1,f2),shadowKey(day,f2,f1));
assert.equal(shadowDurationQuote(roundOdds,now).at,now-1000);
assert.equal(shadowDurationQuote({ ...roundOdds, dk:{open:roundOdds.dk.last,last:roundOdds.dk.last} },now),null);
assert.equal(shadowForecast(history.slice(0,2),history,day,quote),null);
assert.equal(shadowForecast(history.map(r=>({...r,timeSecs:450})),history,day,quote),null);
const fresh = {date:day,sigStr:399,timeSecs:899,oppStats:{sigStr:399}};
assert.deepEqual(shadowForecast([...history,fresh],[...history,fresh],day,quote),shadowForecast(history,history,day,quote));

const t=trial(), k=shadowKey(day,f1,f2), read=()=>history;
assert.ok(lockShadowSs(t,quote,now,read));
assert.equal(lockShadowSs(t,quote,now+1,read),false);
assert.equal(lockShadowSs(trial(),quote,Date.parse(day),read),false);
const point = {at:now+12000,book:'pp',line:42.5};
assert.ok(observeShadowSs(t,f1,point));
assert.equal(observeShadowSs(t,f1,{...point,at:now+15000,line:44.5}),false);
assert.ok(observeShadowSs(t,f1,{...point,book:'p6'}));
assert.equal(t.lines['alex north'].book,'p6');
assert.equal(t.lines['alex north'].line,42.5);
const ss = (fighter,opp,result,date=day) => ({fighter,opponent:opp,propType:'SS',event:'Example: North vs Lake',date,result});
assert.equal(gradeShadowSs({[k]:t},[ss(f1,f2,36,'2026-12-12'),ss(f2,f1,45)]).graded,0);
assert.equal(gradeShadowSs({[k]:t},[{...ss(f1,f2,37),dismissed:true}]).graded,0);
assert.equal(gradeShadowSs({[k]:t},[ss(f1,f2,40),ss(f1,f2,41)]).graded,0);
const score=gradeShadowSs({[k]:t},[ss(f1,f2,48),ss(f2,f1,30)]);
assert.equal(score.graded,1);
assert.equal(score.locked,2);
assert.equal(score.mae.firstLine,5.5);
assert.equal(score.probabilityN,1);
assert.ok(score.brier.duration < score.brier.history);
assert.ok(observeShadowSs(t,f2,{...point,at:now-1})); // delayed capture invalidates both
assert.equal(t.lock,undefined);
assert.equal(gradeShadowSs({[k]:t},[ss(f1,f2,48)]).graded,0);
const seen=trial();
assert.ok(observeShadowSs(seen,f2,null));
assert.equal(lockShadowSs(seen,quote,now,read),false); // clearing never unlocks it

const event = 'Example: North vs Lake';
const rawCard = {event,date:day,fighters:[{f1,f2,scheduledRounds:3}]};
const fixture = overrides => ({
  upcoming_ufc_card:rawCard,
  round_totals_archive_v1:{cards:{example:{event,date:day,bouts:{example:roundOdds}}}},
  ufcstats_v51_alex_north:{name:f1,fightHistory:history}, ufcstats_v51_jordan_lake:{name:f2,fightHistory:history},
  ...overrides,
});
let wall = now;
const storage = data => ({
  get: async keys => structuredClone(Object.fromEntries(keys.map(k=>[k,data[k]]))),
  set: async patch => Object.assign(data,structuredClone(patch)),
});
const watcher = data => createShadowSsWatcher(async()=>Date.parse(day)+18*3600000,()=>wall,storage(data));
assert.equal(isShadowSsChange({shadow_book_ss_v1:{}}),false);
assert.equal(isShadowSsChange({round_totals_archive_v1:{}}),true);
const clean = fixture();
const update = watcher(clean);
await update();
assert.equal(clean.shadow_book_ss_v1[k].lock.at,now);
wall = now+30000;
const placedLine = (capturedAt,line_ss) => ({capturedAt,fighters:[{name:f1,opponent:f2,line_ss}]});
const firstFeed = placedLine(now+10000,42.5), laterFeed = placedLine(now+20000,37.5);
clean.lines_pick6=laterFeed;
await Promise.all([update({lines_pick6:{newValue:firstFeed}}),update({lines_pick6:{oldValue:firstFeed,newValue:laterFeed}})]);
assert.equal(clean.shadow_book_ss_v1[k].lines['alex north'].line,42.5);
assert.equal(gradeShadowSs(clean.shadow_book_ss_v1,[ss(f1,f2,48)]).graded,1);
delete clean.lines_pick6;
await update({lines_pick6:{oldValue:laterFeed}});
assert.equal(clean.shadow_book_ss_v1[k].lines['alex north'].line,42.5);
await update({lines_pick6:{oldValue:placedLine(now-100,39.5)}});
assert.equal(clean.shadow_book_ss_v1[k].blocked,true);
assert.equal(gradeShadowSs(clean.shadow_book_ss_v1,[ss(f1,f2,48)]).graded,0);
const beforeLaunch = fixture({line_history_archive_v1:{cards:{example:{label:event,series:{
  'alex north|ss':{p6:[[now-20000,35.5]]},
}}}}});
await watcher(beforeLaunch)();
assert.equal(beforeLaunch.shadow_book_ss_v1[k].blocked,true);

wall = now;
const bench = fixture();
const check = watcher(bench);
await check();
wall = now+40000;
bench.lines_pick6 = firstFeed;
await check({lines_pick6:{newValue:firstFeed}});
const [target] = shadowEngineTargets(bench.shadow_book_ss_v1,day,wall);
assert.equal(target.first.line,42.5);
assert.equal(shadowEngineTargets(bench.shadow_book_ss_v1,'2026-12-12',wall).length,0);
const readEngine = {...target,pOver:.73,mean:47,modelVersion:100,calibrated:true};
assert.equal(await check.recordEngine([{...readEngine,opponent:'Taylor Finch'}]),0);
assert.equal(await check.recordEngine([{...readEngine,first:{...target.first,book:'pp'}}]),0);
assert.equal(await check.recordEngine([{...readEngine,pOver:1.3}]),0);
bench.lines_pick6 = {...laterFeed,fighters:firstFeed.fighters};
assert.equal(await check.recordEngine([readEngine]),0); // same number, a subsequent capture
delete bench.lines_pick6;
assert.equal(await check.recordEngine([readEngine]),0);
bench.lines_pick6 = firstFeed;
wall = target.first.at+120001;
assert.equal(await check.recordEngine([readEngine]),0);
wall = target.first.at+60000;
assert.equal(await check.recordEngine([readEngine]),1);
assert.equal(await check.recordEngine([{...readEngine,pOver:.95}]),0);
assert.equal(shadowEngineTargets(bench.shadow_book_ss_v1,day,wall).length,0);
const scored = gradeShadowSs(bench.shadow_book_ss_v1,[ss(f1,f2,48),ss(f2,f1,50)]);
assert.equal(scored.engineBenchmark.n,1);
assert.equal(scored.engineBenchmark.calibrated,1);
assert.equal(scored.engineBenchmark.mae.postedLineEngineMean,1);
assert.ok(Math.abs(scored.engineBenchmark.brier.postedLineEngine-(.73-1)**2)<1e-9);
assert.deepEqual(scored.engineBenchmark.modelVersions,[100]);
const earlier = {...firstFeed,capturedAt:now+5000};
await check({lines_pick6:{oldValue:earlier}});
assert.equal(gradeShadowSs(bench.shadow_book_ss_v1,[ss(f1,f2,48)]).engineBenchmark.n,0);
assert.equal(gradeShadowSs(bench.shadow_book_ss_v1,[ss(f1,f2,48)]).graded,1);
console.log('Shadow Book: pre-line lock, exact first line, paired grading, and immutable engine benchmark passed.');
