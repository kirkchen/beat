#!/usr/bin/env node
// Fails when a schema doc in references/ and the constants in
// scripts/validate-beat.mjs disagree. The docs are what skills read; the
// validator is what runs. A schema change must touch both.
//
//   node tests/repo/schema-drift.mjs

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = process.env.BEAT_REPO_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const V = await import(join(ROOT, 'scripts/validate-beat.mjs'));
const read = p => readFileSync(join(ROOT, p), 'utf8');
const errors = [];

function same(what, doc, code) {
  const a = [...doc].sort().join(', '), b = [...code].sort().join(', ');
  if (a !== b) errors.push(`${what}\n    doc:       ${a}\n    validator: ${b}`);
}
// Text of the section whose heading matches, up to the next heading of the same or a higher level.
function section(text, re) {
  const lines = text.split('\n');
  const i = lines.findIndex(l => /^#{1,6} /.test(l) && re.test(l));
  if (i < 0) throw new Error(`no heading matching ${re}`);
  const level = lines[i].match(/^#+/)[0].length;
  let j = i + 1;
  while (j < lines.length && !(/^#{1,6} /.test(lines[j]) && lines[j].match(/^#+/)[0].length <= level)) j++;
  return lines.slice(i + 1, j).join('\n');
}
const yamlBlock = text => (text.match(/```yaml\n([\s\S]*?)```/) || [, ''])[1];
const keysAt = (yaml, indent) => [...yaml.matchAll(new RegExp(`^ {${indent}}([a-z_]+):`, 'gm'))].map(m => m[1]);
const flowKeys = (yaml, key) => [...(yaml.match(new RegExp(`^${key}: \\{(.*)\\}`, 'm')) || [, ''])[1].matchAll(/([a-z_]+):/g)].map(m => m[1]);
const col1 = text => [...text.matchAll(/^\| `([^`]+)` \|/gm)].map(m => m[1]);
const ticks = s => [...s.matchAll(/`([^`]+)`/g)].map(m => m[1]);
const row = (text, field) => (text.match(new RegExp(`^\\| \`${field}\` \\|(.*)$`, 'm')) || [, ''])[1];
const attempt = (name, fn) => { try { fn(); } catch (e) { errors.push(`${name}: could not parse the doc (${e.message}) — update tests/repo/schema-drift.mjs with the new layout`); } };

attempt('status-schema.md', () => {
  const t = read('references/status-schema.md');
  const y = yamlBlock(section(t, /Full Schema/));
  same('status.yaml top-level keys (references/status-schema.md "Full Schema")', keysAt(y, 0), V.KEYS.status);
  same('status.yaml preset_upgrade keys', flowKeys(y, 'preset_upgrade'), V.KEYS.presetUpgrade);
  same('status.yaml verification keys', flowKeys(y, 'verification'), V.KEYS.verification);
  same('phase values (references/status-schema.md "phase" table)', col1(section(t, /`phase`/)), V.PHASES);
  same('pipeline status values (references/status-schema.md "status" table)', col1(section(t, /`status` \(per-artifact/)), V.STATUSES);
  same('preset values (references/status-schema.md "preset")', ticks(section(t, /`preset` \(/).match(/One of ([^.]*)\./)?.[1] ?? ''), V.PRESETS);
  same('verification field table', col1(section(t, /`verification`/)), V.KEYS.verification);
});

attempt('verify-findings.md', () => {
  const t = read('references/verify-findings.md');
  same('verify.md front-matter keys', keysAt(yamlBlock(t), 0), V.KEYS.verify);
  same('finding keys (references/verify-findings.md field table)', col1(t), V.KEYS.finding);
  same('finding severity values', ticks(row(t, 'severity')), V.SEVERITIES);
  same('finding dimension values', ticks(row(t, 'dimension')), V.DIMENSIONS);
});

attempt('route-schema.md', () => {
  const t = read('references/route-schema.md');
  const y = yamlBlock(t);
  same('route status.yaml top-level keys', keysAt(y, 0), V.KEYS.route);
  same('route node keys', keysAt(y, 4), V.KEYS.node);
  same('route node types', col1(t).filter(v => !v.includes(' ')).filter(v => /^[a-z]+$/.test(v)).slice(0, 4), V.NODE_TYPES);
});

attempt('config-schema.md', () => {
  const t = read('references/config-schema.md');
  same('config.yaml top-level keys', keysAt(yamlBlock(section(t, /Full Schema/)), 0), V.KEYS.config);
});

attempt('lint-features.mjs', () => {
  const m = read('scripts/lint-features.mjs').match(/const PHASE_ORDER = \[([^\]]+)\]/);
  const order = [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
  if (order.join() !== V.PHASES.join()) errors.push(`scripts/lint-features.mjs PHASE_ORDER differs from validate-beat.mjs PHASES`);
});

if (errors.length) { console.error('schema drift:\n- ' + errors.join('\n- ')); process.exit(1); }
console.log('schema drift: ok');
