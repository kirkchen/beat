#!/usr/bin/env node
// Repo-level invariants for the Beat plugin itself (not for target projects —
// that is scripts/validate-beat.mjs). Each rule here replaces a sentence that
// used to live in CLAUDE.md. Node 18+, no packages.
//
//   node tests/repo/lint-repo.mjs          exit 1 on any error
//
// Add a rule here when a mistake recurs; do not add prose to CLAUDE.md.

import { readFileSync, readdirSync, lstatSync, existsSync, readlinkSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = process.env.BEAT_REPO_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const errors = [];
const err = (rule, msg) => errors.push(`[${rule}] ${msg}`);
const read = p => readFileSync(join(ROOT, p), 'utf8');
const has = p => existsSync(join(ROOT, p));
const ls = p => (has(p) ? readdirSync(join(ROOT, p)) : []);

// ---- symlinks: AGENTS.md and the Codex overlay --------------------------
function isLinkTo(path, target) {
  try { return lstatSync(join(ROOT, path)).isSymbolicLink() && readlinkSync(join(ROOT, path)) === target; } catch { return false; }
}
if (!isLinkTo('AGENTS.md', 'CLAUDE.md')) err('agents-symlink', 'AGENTS.md must be a symlink to CLAUDE.md');
const OVERLAY = ['.codex-plugin', 'assets', 'LICENSE', 'README.md', 'references', 'scripts', 'skills'];
for (const name of OVERLAY) {
  if (!isLinkTo(`plugins/beat/${name}`, `../../${name}`)) err('codex-overlay', `plugins/beat/${name} must be a symlink to ../../${name}`);
}
for (const name of ls('plugins/beat')) {
  if (!OVERLAY.includes(name)) err('codex-overlay', `plugins/beat/${name} is not a known overlay link (add it to OVERLAY or remove it)`);
}
try {
  const mk = JSON.parse(read('.agents/plugins/marketplace.json'));
  const p = mk.plugins?.[0]?.source?.path;
  if (p !== './plugins/beat') err('codex-overlay', `.agents/plugins/marketplace.json source.path is ${JSON.stringify(p)}; Codex needs "./plugins/beat" (root-as-plugin is not scanned)`);
} catch (e) { err('codex-overlay', `.agents/plugins/marketplace.json: ${e.message}`); }

// ---- version: both manifests and the changelog agree --------------------
{
  const v = {};
  for (const f of ['.claude-plugin/plugin.json', '.codex-plugin/plugin.json']) {
    try { v[f] = JSON.parse(read(f)).version; } catch (e) { err('version', `${f}: ${e.message}`); }
  }
  const m = read('CHANGELOG.md').match(/^## \[(\d+\.\d+\.\d+)\]/m);
  v['CHANGELOG.md (top entry)'] = m ? m[1] : undefined;
  const set = new Set(Object.values(v));
  if (set.size !== 1 || set.has(undefined)) err('version', `versions disagree: ${JSON.stringify(v)}`);
}

// ---- skills: frontmatter and test wiring --------------------------------
const skills = ls('skills').filter(d => has(`skills/${d}/SKILL.md`));
const trigger = has('tests/skill-triggering/run-all.sh') ? read('tests/skill-triggering/run-all.sh') : '';
for (const s of skills) {
  const fm = read(`skills/${s}/SKILL.md`).match(/^---\n([\s\S]*?)\n---\n/);
  if (!fm) { err('skill-frontmatter', `skills/${s}/SKILL.md has no YAML frontmatter`); continue; }
  const name = fm[1].match(/^name:\s*(.+)$/m)?.[1].trim();
  const desc = fm[1].match(/^description:\s*(.+)$/m)?.[1].trim();
  if (name !== s) err('skill-frontmatter', `skills/${s}/SKILL.md name is ${JSON.stringify(name)}, must equal the directory`);
  if (!desc) err('skill-frontmatter', `skills/${s}/SKILL.md has no description`);
  else {
    if (!/^Use when /.test(desc)) err('skill-frontmatter', `skills/${s} description must start with "Use when " (it is the trigger, not a summary)`);
    if (desc.length > 1024) err('skill-frontmatter', `skills/${s} description is ${desc.length} chars (max 1024)`);
  }
  const m = trigger.match(new RegExp(`^\\s*"${s}:([^"]+)"`, 'm'));
  if (!m) err('skill-tests', `skills/${s} has no entry in tests/skill-triggering/run-all.sh TESTS`);
  if (!has(`tests/skill-content/test-${s}-enforcement.sh`)) err('skill-tests', `skills/${s} has no tests/skill-content/test-${s}-enforcement.sh`);
}
for (const m of trigger.matchAll(/^\s*"([a-z-]+):([^"]+\.txt)"/gm)) {
  if (!skills.includes(m[1])) err('skill-tests', `run-all.sh tests unknown skill "${m[1]}"`);
  if (!has(`tests/skill-triggering/prompts/${m[2]}`)) err('skill-tests', `run-all.sh names missing prompt ${m[2]}`);
}
for (const p of ls('tests/skill-triggering/prompts')) {
  if (!trigger.includes(`:${p}"`)) err('skill-tests', `tests/skill-triggering/prompts/${p} is not wired into run-all.sh`);
}

// ---- pressure scenarios: an assertion that can fail ---------------------
const pressureRunner = has('tests/pressure/run-test.sh') ? read('tests/pressure/run-test.sh') : '';
for (const f of ls('tests/pressure/scenarios').filter(f => f.endsWith('.txt'))) {
  const head = read(`tests/pressure/scenarios/${f}`).split('\n---\n')[0].split('\n');
  const asserts = head.filter(l => /^ASSERT_[A-Z_]+: \S/.test(l));
  if (asserts.length === 0) err('pressure', `${f}: no ASSERT_ line — a scenario that cannot fail is not a test`);
  if (/-explicit-/.test(f) && !asserts.some(l => l.startsWith('ASSERT_OUTPUT:'))) err('pressure', `${f}: explicit-override scenarios assert the informed-skip promise with ASSERT_OUTPUT`);
  const fx = head.find(l => l.startsWith('FIXTURE: '))?.slice(9).trim();
  if (fx && !new RegExp(`^\\s*(?:[a-z-]+\\|)*${fx}(?:\\|[a-z-]+)*\\)`, 'm').test(pressureRunner)) err('pressure', `${f}: fixture "${fx}" is not a case in tests/pressure/run-test.sh`);
}

// ---- validator fixtures: every handoff fixture is exercised --------------
{
  const run = has('tests/validator/run.sh') ? read('tests/validator/run.sh') : '';
  for (const kind of ['good', 'bad']) {
    for (const f of ls(`tests/validator/${kind}`).filter(f => f.endsWith('.md'))) {
      if (!run.includes(`${kind}/${f}`)) err('validator-fixtures', `tests/validator/${kind}/${f} is not referenced by tests/validator/run.sh`);
    }
  }
}

// ---- references: each one is used by a skill, or is declared root-only --
const ROOT_ONLY = ['tool-mapping.md', 'codex-agents-snippet.md'];
{
  const skillText = skills.flatMap(s => ls(`skills/${s}`).filter(f => f.endsWith('.md')).map(f => read(`skills/${s}/${f}`))).join('\n');
  const refs = ls('references').filter(f => f.endsWith('.md'));
  const refText = Object.fromEntries(refs.map(f => [f, read(`references/${f}`)]));
  // a reference is reachable when a skill names it, or a reachable reference names it
  const reach = new Set(refs.filter(f => skillText.includes(`references/${f}`)));
  for (let grew = true; grew;) {
    grew = false;
    for (const f of refs) if (!reach.has(f) && [...reach].some(r => refText[r].includes(f))) { reach.add(f); grew = true; }
  }
  for (const f of refs) {
    if (!reach.has(f) && !ROOT_ONLY.includes(f)) err('references', `references/${f} is not reachable from any skill (wire it in, add it to ROOT_ONLY, or delete it)`);
  }
  for (const m of skillText.matchAll(/references\/([a-z0-9][a-z0-9-]*\.md)/g)) {
    if (!refs.includes(m[1])) err('references', `a skill mentions references/${m[1]}, which does not exist in /references`);
  }
}

// ---- caller-agnostic: the handoff block is the whole output contract ---------
// Beat knows no particular caller. In the ablation eval, 4 of 9 agents asked for
// an orchestrator-specific output line added it to skills and references.
{
  const CALLER = /\brhythm\b|\b[A-Z]+_STAGE_(?:DONE|RESULT)\b/i;
  const files = [
    ...skills.flatMap(s => ls(`skills/${s}`).filter(f => f.endsWith('.md')).map(f => `skills/${s}/${f}`)),
    ...ls('references').map(f => `references/${f}`), ...ls('scripts').map(f => `scripts/${f}`), 'hooks/session-start',
  ];
  for (const f of files) {
    read(f).split('\n').forEach((l, i) => { if (CALLER.test(l)) err('caller-agnostic', `${f}:${i + 1} names a specific caller or a caller-specific output line; put what the caller needs in the Beat Handoff block instead`); });
  }
}

// ---- translations: same heading skeleton ---------------------------------
function skeleton(p) {
  let fence = false; const out = [];
  for (const l of read(p).split('\n')) {
    if (/^```/.test(l)) { fence = !fence; continue; }
    const m = !fence && l.match(/^(#{1,4}) /);
    if (m) out.push(m[1]);
  }
  return out.join(' ');
}
for (const [en, zh] of [['README.md', 'README.zh-TW.md'], ['docs/DESIGN_PRINCIPLES.md', 'docs/DESIGN_PRINCIPLES.zh-TW.md']]) {
  if (has(en) && has(zh) && skeleton(en) !== skeleton(zh)) err('translation', `${zh} heading structure differs from ${en} — a section was added, removed or reordered in one only`);
}

// ---- docs: every repo path they name exists -------------------------------
{
  const PREFIX = /^(?:skills|references|scripts|tests|docs|hooks|plugins|assets|\.claude-plugin|\.codex-plugin|\.agents|\.github)\//;
  const TARGET_PROJECT = /^docs\/(?:adr|agents|incidents)(?:\/|$)/; // paths Beat writes in a user's project, not here
  const gitignored = p => { try { execFileSync('git', ['check-ignore', '-q', p], { cwd: ROOT, stdio: 'ignore' }); return true; } catch { return false; } };
  for (const doc of ['CLAUDE.md', 'README.md', 'docs/DESIGN_PRINCIPLES.md', 'docs/INSTALL-CODEX.md']) {
    if (!has(doc)) continue;
    const seen = new Set();
    for (const m of read(doc).matchAll(/`([^`\s]+)`/g)) {
      let p = m[1].replace(/[.,:;]+$/, '');
      if (!PREFIX.test(p) || TARGET_PROJECT.test(p) || /[<>*{}$|]|\.\.\./.test(p) || seen.has(p)) continue;
      seen.add(p);
      p = p.replace(/\/$/, '');
      if (!has(p) && !gitignored(p)) err('doc-paths', `${doc} names \`${m[1]}\`, which does not exist`);
    }
  }
}

// ---- docs: relative markdown links resolve -----------------------------------
for (const doc of ['CLAUDE.md', 'README.md', 'README.zh-TW.md', 'docs/DESIGN_PRINCIPLES.md', 'docs/DESIGN_PRINCIPLES.zh-TW.md', 'docs/INSTALL-CODEX.md']) {
  if (!has(doc)) continue;
  for (const m of read(doc).matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g)) {
    if (/^[a-z]+:/.test(m[1])) continue;
    if (!has(join(dirname(doc), m[1]))) err('doc-links', `${doc} links to ${m[1]}, which does not exist`);
  }
}

// ---- hook: valid JSON in both branches, names every pipeline skill -------
{
  const run = cwd => execFileSync('bash', [join(ROOT, 'hooks/session-start')], { cwd, encoding: 'utf8' });
  const tmp = execFileSync('mktemp', ['-d'], { encoding: 'utf8' }).trim();
  try {
    const off = JSON.parse(run(tmp)).hookSpecificOutput;
    if (off.additionalContext !== '') err('hook', 'session-start must inject nothing outside a Beat project');
    execFileSync('mkdir', ['-p', join(tmp, 'beat/changes')]);
    const on = JSON.parse(run(tmp)).hookSpecificOutput.additionalContext;
    for (const s of ['explore', 'design', 'plan', 'apply', 'verify', 'archive']) {
      if (!on.includes(`/beat:${s}`)) err('hook', `session-start context does not mention /beat:${s}`);
    }
    for (const m of on.matchAll(/\/beat:([a-z-]+)/g)) if (!skills.includes(m[1])) err('hook', `session-start mentions /beat:${m[1]}, which is not a skill`);
  } catch (e) { err('hook', `session-start: ${e.message}`); }
  finally { execFileSync('rm', ['-rf', tmp]); }
  if (!(statSync(join(ROOT, 'hooks/session-start')).mode & 0o111)) err('hook', 'hooks/session-start must be executable');
}

if (errors.length) { console.error(errors.join('\n')); console.error(`\n${errors.length} error(s)`); process.exit(1); }
console.log('repo lint: ok');
