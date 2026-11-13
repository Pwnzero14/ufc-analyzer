// GLOW-UP 607 — the laptop updates itself.
// A merge used to wait for someone to type `npm run update` on the laptop. This
// checks GitHub every minute and runs that same update when feature/sleek-theme-v1
// has moved, so a merge reaches the laptop and the phone site in about 2 minutes
// with nobody at the keyboard (screen locked or another Windows user on it is fine,
// as long as this account stays signed in and the laptop is awake).
//
//   npm run auto-update:on      one-time setup: a Windows scheduled task, every minute
//   npm run auto-update:off     remove it
//   npm run auto-update:status  last check, last update, last problem
//   node scripts/auto-update.mjs        one check (what the task runs)
//
// One check:
//   1. ask GitHub for the branch's newest commit (git ls-remote; never prompts for a
//      sign-in: a check that can't reach GitHub just waits for the next minute)
//   2. nothing new, or this folder is ahead of GitHub: done
//   3. not on the branch, or a git command in progress: skip and say why once.
//      Changed files don't stop it (609): the pull is fast-forward only, and git
//      refuses one that would overwrite a changed file, so your work is safe either
//      way. 607 skipped on ANY changed file, and Claude Code's own
//      .claude/settings.local.json (tracked, rewritten whenever you approve a command)
//      blocked every update from 608 on. Changed build output under dist/ is kept
//      across the pull by update.mjs (722), then rebuilt.
//   +. once per restart, starts Chrome if it isn't running (609): the extension lives
//      there, and a restart left it closed for hours, so nothing fetched or synced.
//   4. otherwise run scripts/update.mjs, exactly what `npm run update` runs: pull,
//      phone deploy, update-stamp.json. The extension then reloads itself when idle
//      (578, checking every 30s since 607).
//   5. a commit whose update fails is retried twice more, then left until the next
//      merge or a manual `npm run update`.
//   +. every 15 minutes (641): fast-forward the shared brain (ufc-brain/, its own private
//      repo) so the analyzer's 📓 chips read the brain as it is on GitHub.
//   +. every check (642): list the FightingStats report PDFs in FIghtingStats/ into
//      breakdowns/scouting-inbox.json, so the analyzer can say how many are new.
//   +. every 3 hours and after each update (777): copy the newest phone-site snapshot
//      into the private repo Pwnzero14/ufc-snapshots (scripts/snapshot-drop.mjs), so
//      Claude's cloud sessions work from current data.
// Output goes to auto-update.log (last 400 lines), state to auto-update-state.json.
// The task runs this through a hidden wscript launcher, so no window opens.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BRANCH = 'feature/sleek-theme-v1';
const TASK = 'UFC Analyzer auto-update';
const STATE = path.join(ROOT, 'auto-update-state.json');
const LOG = path.join(ROOT, 'auto-update.log');
const LOCK = path.join(ROOT, 'auto-update.lock');
const VBS = path.join(ROOT, 'auto-update-hidden.vbs');
const XML = path.join(ROOT, 'auto-update-task.xml');
/** Tries per commit before waiting for the next merge. */
export const MAX_TRIES = 3;
const LOCK_STALE_MS = 20 * 60_000;
const UPDATE_TIMEOUT_MS = 12 * 60_000;
const LOG_KEEP = 400;

// No sign-in prompts from a background run: a stale GitHub token fails the check
// (logged once) instead of opening a window every minute.
const ENV = {
  ...process.env,
  GIT_TERMINAL_PROMPT: '0',
  GCM_INTERACTIVE: 'never',
  PATH: `${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH || ''}`,
};

const git = (args) => {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', env: ENV, windowsHide: true, timeout: 60_000 });
  return { ok: r.status === 0, out: String(r.stdout || '').trim(), err: String(r.stderr || '').trim() };
};

/**
 * What one check should do. Pure, so it can be checked without git.
 * remote: GitHub's commit (null when unreachable) · head: this folder's commit ·
 * remoteIsAncestor: GitHub's commit is already inside this folder's history (it is
 * ahead) · busy: a git operation is in progress · tries: failed updates of this
 * remote commit so far · unfinished: an update pulled this commit but stopped before
 * the end (say the phone deploy failed), so the pull is done but the phone site and
 * update-stamp.json aren't: run the update again. Changed files are not an input
 * (609): the fast-forward-only pull protects them.
 */
export function decide({ remote, head, branch, remoteIsAncestor, busy, tries, unfinished }) {
  if (!remote) return 'offline';
  const finishing = remote === head && !!unfinished;
  if (remote === head && !finishing) return 'current';
  if (branch !== BRANCH) return 'skip-branch';
  if (!finishing && remoteIsAncestor) return 'ahead';
  if (busy) return 'skip-busy';
  if ((tries || 0) >= MAX_TRIES) return 'gave-up';
  return 'update';
}

const readState = () => { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return {}; } };
const writeState = (s) => { try { fs.writeFileSync(STATE, JSON.stringify(s, null, 2) + '\n'); } catch { /* next check rewrites it */ } };
const stamp = () => new Date().toLocaleString('en-US', { hour12: false });

function log(lines) {
  try {
    const add = (Array.isArray(lines) ? lines : [lines]).map((l) => `[${stamp()}] ${l}`);
    const prev = fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8').split(/\r?\n/).filter(Boolean) : [];
    fs.writeFileSync(LOG, [...prev, ...add].slice(-LOG_KEEP).join('\n') + '\n');
  } catch { /* logging never stops a check */ }
}

/** One check at a time: the task can't overlap itself, but a manual run could. */
function takeLock() {
  try {
    fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' });
    return true;
  } catch {
    try {
      if (Date.now() - fs.statSync(LOCK).mtimeMs > LOCK_STALE_MS) { fs.rmSync(LOCK, { force: true }); return takeLock(); }
    } catch { /* gone meanwhile: next check */ }
    return false;
  }
}
const dropLock = () => { try { fs.rmSync(LOCK, { force: true }); } catch { /* stale lock clears itself after 20 min */ } };

const NOTE = {
  'offline': "can't reach GitHub (offline, or the GitHub sign-in on this laptop needs renewing: run `git pull` here once)",
  'skip-branch': `this folder isn't on ${BRANCH}, so it isn't updated automatically`,
  'skip-busy': 'a git command is running in this folder',
  'gave-up': `the update failed ${MAX_TRIES} times on this commit: run \`npm run update\` by hand to see why`,
};

export function check() {
  if (!takeLock()) return 'locked';
  try {
    const state = readState();
    const at = new Date().toISOString();
    const ls = git(['ls-remote', 'origin', `refs/heads/${BRANCH}`]);
    const remote = ls.ok ? (ls.out.split(/\s+/)[0] || null) : null;
    const head = git(['rev-parse', 'HEAD']).out || null;
    const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']).out;
    const gitDir = git(['rev-parse', '--git-dir']).out || '.git';
    const gd = path.resolve(ROOT, gitDir);
    const busy = ['index.lock', 'MERGE_HEAD', 'rebase-merge', 'rebase-apply', 'CHERRY_PICK_HEAD'].some((f) => fs.existsSync(path.join(gd, f)));
    const known = remote ? git(['cat-file', '-e', `${remote}^{commit}`]).ok : false;
    const remoteIsAncestor = known && git(['merge-base', '--is-ancestor', remote, 'HEAD']).ok;
    const tries = (state.tries && remote && state.tries[remote]) || 0;
    const unfinished = !!remote && state.unfinished === remote;
    const action = decide({ remote, head, branch, remoteIsAncestor, busy, tries, unfinished });
    state.lastCheck = { at, action, remote: remote && remote.slice(0, 7), head: head && head.slice(0, 7) };

    let updated = false;
    if (action === 'update') {
      log(unfinished
        ? `Finishing the update of ${remote.slice(0, 7)} (pulled, but the last run stopped before the end).`
        : `New commit on GitHub: ${remote.slice(0, 7)} (this folder: ${head ? head.slice(0, 7) : '?'}). Running the update.`);
      // 722: a changed dist/ no longer gets put back here: update.mjs keeps it across the
      // pull, so the extension never sees the old committed build on disk.
      const t0 = Date.now();
      const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'update.mjs')], {
        cwd: ROOT, env: ENV, encoding: 'utf8', windowsHide: true, timeout: UPDATE_TIMEOUT_MS,
      });
      const out = `${r.stdout || ''}${r.stderr || ''}`.split(/\r?\n/).map((l) => l.trimEnd()).filter(Boolean);
      const after = git(['rev-parse', 'HEAD']).out;
      const ok = r.status === 0 && after === remote;
      const secs = Math.round((Date.now() - t0) / 1000);
      log([...out.map((l) => `  ${l}`), ok ? `Updated to ${remote.slice(0, 7)} in ${secs}s.` : `Update FAILED after ${secs}s (exit ${r.status ?? r.signal ?? r.error?.message}).`]);
      if (ok) {
        state.lastUpdate = { at: new Date().toISOString(), commit: remote.slice(0, 7), secs };
        updated = true;
        state.problem = null;
        state.unfinished = null;
        if (state.tries) delete state.tries[remote];
      } else {
        state.tries = { [remote]: tries + 1 };
        // Pulled but stopped later: the next check runs it again (the pull is a no-op).
        state.unfinished = after === remote ? remote : null;
        // git refused the pull because a changed file here is also changed by the merge.
        // git lists the files it won't overwrite, indented, after "would be overwritten".
        const at0 = out.findIndex((l) => /would be overwritten/i.test(l));
        const blocked = at0 >= 0;
        const mine = [];
        if (blocked) for (const l of out.slice(at0 + 1)) { if (!/^\s/.test(l)) break; mine.push(l.trim()); }
        state.problem = { at, note: blocked
          ? `the update changes ${mine.length ? mine.join(', ') : 'a file'} you also changed here, so git won't pull: commit or \`git stash\` it, or run \`npm run update\` by hand (try ${tries + 1} of ${MAX_TRIES})`
          : `update of ${remote.slice(0, 7)} failed (try ${tries + 1} of ${MAX_TRIES}); see auto-update.log` };
      }
    } else if (NOTE[action]) {
      // Said once per cause and commit, not every minute.
      const key = `${action}|${remote || ''}`;
      if (state.problemKey !== key) { log(`Skipped: ${NOTE[action]}.`); state.problemKey = key; }
      state.problem = { at, note: NOTE[action] };
    } else {
      state.problemKey = null;
      if (action === 'current' || action === 'ahead') state.problem = null;
    }
    ensureChrome(state);
    syncBrain(state);
    scanScouting();
    dropSnapshot(state, updated);
    writeState(state);
    return action;
  } finally {
    dropLock();
  }
}

// ── 641 · the shared brain ─────────────────────────────────────────────────────
// ufc-brain/ (the private Obsidian vault the Claude sessions write to) sits inside this
// folder, outside this repo's git. The analyzer reads its app.json for the 📓 chips on
// fighter cards, so it has to be current: every 15 minutes, pull it fast-forward only
// (a note you changed here and that GitHub also changed makes git refuse, and nothing
// is lost). No prompts: a sign-in problem is logged once and retried next time.
const BRAIN_DIR = path.join(ROOT, 'ufc-brain');
const BRAIN_EVERY_MS = 15 * 60_000;
/** Whether this check should pull the brain. Pure. */
export function brainAction({ hasRepo, lastAt, now }) {
  if (!hasRepo) return 'none';
  return lastAt && now - lastAt < BRAIN_EVERY_MS ? 'wait' : 'pull';
}
function syncBrain(state) {
  try {
    const last = state.brain && state.brain.at ? Date.parse(state.brain.at) : 0;
    if (brainAction({ hasRepo: fs.existsSync(path.join(BRAIN_DIR, '.git')), lastAt: last, now: Date.now() }) !== 'pull') return;
    const bg = (args) => {
      const r = spawnSync('git', ['-C', BRAIN_DIR, ...args], { encoding: 'utf8', env: ENV, windowsHide: true, timeout: 60_000 });
      return { ok: r.status === 0, out: String(r.stdout || '').trim(), err: String(r.stderr || '').trim() };
    };
    const before = bg(['rev-parse', 'HEAD']).out;
    const r = bg(['pull', '--ff-only', '--quiet', 'origin', 'main']);
    const after = bg(['rev-parse', 'HEAD']).out;
    state.brain = { at: new Date().toISOString(), head: after.slice(0, 7), ok: r.ok };
    if (r.ok) {
      state.brainProblem = null;
      if (before && after && before !== after) log(`Brain pulled: ${before.slice(0, 7)} -> ${after.slice(0, 7)}.`);
    } else {
      const why = (r.err.split(/\r?\n/).find(Boolean) || 'git pull failed').slice(0, 200);
      if (state.brainProblem !== why) { log(`Brain pull skipped: ${why}`); state.brainProblem = why; }
    }
  } catch { /* the brain never stops an update check */ }
}

// ── 777 · a fresh snapshot for Claude's cloud sessions ─────────────────────────
// Every 3 hours, and right after an update, run scripts/snapshot-drop.mjs: it copies the
// newest phone-site snapshot into the private repo Pwnzero14/ufc-snapshots (one commit,
// replaced each time). Its own process with a 3-minute limit, so a slow phone site or
// GitHub never holds up an update check. A problem is logged once per cause.
const SNAP_EVERY_MS = 3 * 3600e3;
/** Whether this check should drop a snapshot. Pure. */
export function snapAction({ lastAt, now, updated }) {
  if (updated) return 'drop';
  return lastAt && now - lastAt < SNAP_EVERY_MS ? 'wait' : 'drop';
}
function dropSnapshot(state, updated) {
  try {
    const last = state.snapshot && state.snapshot.at ? Date.parse(state.snapshot.at) : 0;
    if (snapAction({ lastAt: last, now: Date.now(), updated }) !== 'drop') return;
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'snapshot-drop.mjs')], {
      cwd: ROOT, env: ENV, encoding: 'utf8', windowsHide: true, timeout: 3 * 60_000,
    });
    const line = `${r.stdout || ''}${r.stderr || ''}`.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).pop() || `exit ${r.status ?? r.signal}`;
    const ok = r.status === 0;
    state.snapshot = { at: new Date().toISOString(), ok, code: r.status ?? null, note: line.slice(0, 220) };
    // Log a push, and a problem once per cause; "unchanged" stays quiet.
    if (ok && /pushed/i.test(line)) { log(line); state.snapshotProblem = null; }
    else if (!ok && state.snapshotProblem !== line) { log(line); state.snapshotProblem = line; }
    else if (ok) state.snapshotProblem = null;
  } catch { /* the snapshot never stops an update check */ }
}

// ── 642 · the scouting inbox ───────────────────────────────────────────────────
// FightingStats matchup reports (PDFs) are dropped into FIghtingStats/ in this folder.
// The extension can't list a folder, so each check writes what's there to
// breakdowns/scouting-inbox.json (only when it changed). The add-scouting skill marks
// the ones it has read in breakdowns/scouting-done.json; the analyzer shows the rest.
const SCOUT_DIRS = ['FIghtingStats', 'FightingStats', 'fightingstats'];
const INBOX = path.join(ROOT, 'breakdowns', 'scouting-inbox.json');
/** The PDFs in a listing, newest first, as the inbox file lists them. Pure. */
export function inboxFiles(entries) {
  return entries
    .filter((e) => e && /\.pdf$/i.test(e.name) && e.size > 0)
    .map((e) => ({ name: e.name, size: e.size, mtime: Math.round(e.mtime) }))
    .sort((a, b) => b.mtime - a.mtime || a.name.localeCompare(b.name));
}
function scanScouting() {
  try {
    const dirName = SCOUT_DIRS.find((d) => fs.existsSync(path.join(ROOT, d)));
    if (!dirName) return;
    const dir = path.join(ROOT, dirName);
    const files = inboxFiles(fs.readdirSync(dir).map((name) => {
      try { const st = fs.statSync(path.join(dir, name)); return st.isFile() ? { name, size: st.size, mtime: st.mtimeMs } : null; } catch { return null; }
    }));
    const body = { v: 1, dir: dirName, files };
    let prev = null;
    try { prev = JSON.parse(fs.readFileSync(INBOX, 'utf8')); } catch { /* first run */ }
    if (prev && prev.dir === body.dir && JSON.stringify(prev.files) === JSON.stringify(files)) return;
    fs.mkdirSync(path.dirname(INBOX), { recursive: true });
    fs.writeFileSync(INBOX, JSON.stringify({ ...body, at: new Date().toISOString() }, null, 1) + '\n');
  } catch { /* the inbox never stops an update check */ }
}

// ── 609 · Chrome after a restart ───────────────────────────────────────────────
// The extension (line fetches, settle, phone sync, the self-reload) runs inside Chrome.
// After the 10-26 restart Chrome stayed closed for over two hours and nothing ran. Once
// per restart: if Chrome isn't running, start it minimized. If it has run at any point
// since the restart, this leaves it alone, so closing Chrome yourself sticks until the
// next restart.
const CHROME_PATHS = () => [
  path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
];
/** Minutes since the epoch at which this machine last started; stable to a minute or two. */
export const bootMinute = (nowMs = Date.now(), uptimeSec = os.uptime()) => Math.round((nowMs / 1000 - uptimeSec) / 60);
/** Whether this check should start Chrome. Pure: the caller supplies what it sees. */
export function chromeAction({ boot, handledBoot, running }) {
  if (handledBoot != null && Math.abs(handledBoot - boot) <= 2) return 'done';
  return running ? 'seen' : 'start';
}
function ensureChrome(state) {
  if (process.platform !== 'win32') return;
  try {
    const boot = bootMinute();
    const list = spawnSync('tasklist', ['/FI', 'IMAGENAME eq chrome.exe', '/NH'], { encoding: 'utf8', windowsHide: true });
    const running = /chrome\.exe/i.test(String(list.stdout || ''));
    const act = chromeAction({ boot, handledBoot: state.chromeBoot ?? null, running });
    if (act === 'done') return;
    state.chromeBoot = boot;
    if (act === 'seen') return;
    const exe = CHROME_PATHS().find((p) => { try { return fs.existsSync(p); } catch { return false; } });
    if (!exe) { log("Chrome isn't running and wasn't found in the usual places, so it wasn't started."); return; }
    spawn('cmd.exe', [`/d /c start "" /min "${exe}"`], { detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true }).unref();
    log('Chrome wasn\'t running after the restart, so it was started (the extension runs inside it).');
  } catch { /* never stops a check */ }
}

// ── setup (Windows) ────────────────────────────────────────────────────────────
const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const localIso = (d) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

/** The scheduled task: every minute from now (the repetition survives restarts), once more at each
 *  sign-in, on battery too, one at a time, killed after 15 minutes if something hangs. */
export function taskXml({ user, command, args, workDir, start }) {
  const rep = '<Repetition><Interval>PT1M</Interval><StopAtDurationEnd>false</StopAtDurationEnd></Repetition>';
  return `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Description>Checks GitHub every minute and runs npm run update for the UFC analyzer when feature/sleek-theme-v1 has a new commit (GLOW-UP 607). Remove with npm run auto-update:off.</Description>
  </RegistrationInfo>
  <Triggers>
    <TimeTrigger>
      ${rep}
      <StartBoundary>${start}</StartBoundary>
      <Enabled>true</Enabled>
    </TimeTrigger>
    <LogonTrigger>
      <Enabled>true</Enabled>
      <UserId>${xmlEsc(user)}</UserId>
    </LogonTrigger>
  </Triggers>
  <Principals>
    <Principal id="Author">
      <UserId>${xmlEsc(user)}</UserId>
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>LeastPrivilege</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowHardTerminate>true</AllowHardTerminate>
    <StartWhenAvailable>true</StartWhenAvailable>
    <RunOnlyIfNetworkAvailable>false</RunOnlyIfNetworkAvailable>
    <IdleSettings>
      <StopOnIdleEnd>false</StopOnIdleEnd>
      <RestartOnIdle>false</RestartOnIdle>
    </IdleSettings>
    <AllowStartOnDemand>true</AllowStartOnDemand>
    <Enabled>true</Enabled>
    <Hidden>false</Hidden>
    <RunOnlyIfIdle>false</RunOnlyIfIdle>
    <WakeToRun>false</WakeToRun>
    <ExecutionTimeLimit>PT15M</ExecutionTimeLimit>
    <Priority>7</Priority>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>${xmlEsc(command)}</Command>
      <Arguments>${xmlEsc(args)}</Arguments>
      <WorkingDirectory>${xmlEsc(workDir)}</WorkingDirectory>
    </Exec>
  </Actions>
</Task>
`;
}

/** Runs node on this script with no window, and waits, so the task can't overlap itself. */
export function launcherVbs(nodeExe, script) {
  const q = (s) => s.replace(/"/g, '""');
  return `' GLOW-UP 607: runs scripts/auto-update.mjs with no window. Written by npm run auto-update:on.\r\n`
    + `CreateObject("WScript.Shell").Run """${q(nodeExe)}"" ""${q(script)}""", 0, True\r\n`;
}

const schtasks = (args) => spawnSync('schtasks', args, { encoding: 'utf8', windowsHide: true });

function install() {
  if (process.platform !== 'win32') { console.error('✕ Auto-update sets up a Windows scheduled task, so run this on the laptop.'); process.exit(1); }
  const user = process.env.USERDOMAIN ? `${process.env.USERDOMAIN}\\${process.env.USERNAME}` : String(process.env.USERNAME || '');
  fs.writeFileSync(VBS, launcherVbs(process.execPath, path.join(ROOT, 'scripts', 'auto-update.mjs')));
  const xml = taskXml({ user, command: 'wscript.exe', args: `"${VBS}"`, workDir: ROOT, start: localIso(new Date()) });
  fs.writeFileSync(XML, Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(xml, 'utf16le')]));
  const r = schtasks(['/Create', '/TN', TASK, '/XML', XML, '/F']);
  if (r.status !== 0) {
    console.error(`✕ Windows didn't create the task:\n${(r.stdout || '') + (r.stderr || '')}`.trim());
    process.exit(1);
  }
  console.log(`✓ Auto-update is on: "${TASK}" checks GitHub every minute while you're signed in.`);
  console.log('  Checking now...');
  const action = check();
  const s = readState();
  if (action === 'update') console.log(s.problem ? `  ✕ ${s.problem.note}` : `  ✓ Pulled ${s.lastUpdate?.commit} and updated the phone site.`);
  else if (action === 'current') console.log('  ✓ Already up to date.');
  else if (NOTE[action]) console.log(`  ! ${NOTE[action]}.`);
  console.log('  Log: auto-update.log · status: npm run auto-update:status · off: npm run auto-update:off');
}

function uninstall() {
  if (process.platform === 'win32') {
    const r = schtasks(['/Delete', '/TN', TASK, '/F']);
    if (r.status !== 0 && !/cannot find|does not exist/i.test(`${r.stdout}${r.stderr}`)) {
      console.error(`✕ Windows didn't remove the task:\n${(r.stdout || '') + (r.stderr || '')}`.trim());
      process.exit(1);
    }
  }
  for (const f of [VBS, XML, LOCK]) { try { fs.rmSync(f, { force: true }); } catch { /* already gone */ } }
  console.log('✓ Auto-update is off. Merges wait for `npm run update` again.');
}

function status() {
  const on = process.platform === 'win32' && schtasks(['/Query', '/TN', TASK]).status === 0;
  const s = readState();
  console.log(`Auto-update: ${on ? 'ON (checks every minute)' : 'OFF'}`);
  if (s.lastCheck) console.log(`Last check:  ${new Date(s.lastCheck.at).toLocaleString()} · ${s.lastCheck.action} · GitHub ${s.lastCheck.remote || '?'} · here ${s.lastCheck.head || '?'}`);
  if (s.lastUpdate) console.log(`Last update: ${new Date(s.lastUpdate.at).toLocaleString()} · ${s.lastUpdate.commit} · ${s.lastUpdate.secs}s`);
  if (s.problem) console.log(`Problem:     ${s.problem.note}`);
  if (s.snapshot) console.log(`Snapshot:    ${new Date(s.snapshot.at).toLocaleString()} · ${s.snapshot.note}`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const arg = process.argv[2];
  if (arg === '--install') install();
  else if (arg === '--uninstall') uninstall();
  else if (arg === '--status') status();
  else check();
}
