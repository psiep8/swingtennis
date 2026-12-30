// Builds the game audio sprite into public/audio/tennis.wav (+ .ogg and .m4a for the browser) and the sprite map
// in src/audio/sprite.ts. One-shot sounds (strings, bounces, net, footsteps, crowd) are real CC0 / CC BY 4.0
// recordings, trimmed and levelled in assets/audio/real/ (sources and licences in assets/CREDITS.md).
// Venue ambience loops, the wind loop and the indoor music are synthesized here (ours, CC0) by audio-venues.mjs.
// Usage: node tools/make-audio.mjs
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { venueLoops } from './audio-venues.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'public', 'audio');
const REAL_DIR = join(ROOT, 'assets', 'audio', 'real');
const SR = 32000; // Hz: enough for percussive sounds, half the size of 44.1 kHz
const GAP = 0.03; // silence between sprite entries (s)

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const len = (sec) => Math.round(sec * SR);
const noise = (n, r) => {
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = r() * 2 - 1;
  return a;
};
// Chamberlin state-variable band-pass, in place.
function bandpass(x, freq, q) {
  const f = 2 * Math.sin((Math.PI * freq) / SR);
  const damp = 1 / q;
  let low = 0;
  let bnd = 0;
  for (let i = 0; i < x.length; i++) {
    const high = x[i] - low - damp * bnd;
    bnd += f * high;
    low += f * bnd;
    x[i] = bnd;
  }
  return x;
}
function normalize(x, peak) {
  let m = 0;
  for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]));
  if (m > 0) for (let i = 0; i < x.length; i++) x[i] = (x[i] / m) * peak;
  return x;
}

// Real one-shots are already 32 kHz, 16-bit mono clips (trimmed, faded, levelled; see assets/CREDITS.md).
function readClip(name) {
  const file = join(REAL_DIR, `${name}.wav`);
  const buf = readFileSync(file);
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.readUInt16LE(22) !== 1 || buf.readUInt32LE(24) !== SR || buf.readUInt16LE(34) !== 16) {
    throw new Error(`${file}: expected a 32 kHz 16-bit mono WAV`);
  }
  const n = buf.readUInt32LE(40) / 2;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = buf.readInt16LE(44 + i * 2) / 32768;
  return out;
}

// ---- Assemble the sprite ----
const sounds = [];
const add = (name, data) => sounds.push([name, data]);
const SURFACES = ['hard', 'clay', 'grass', 'indoor'];
// Same order and names as the old synthesized sprite: Howler sprite entries stay [offset, duration] in milliseconds.
const ONE_SHOTS = [
  'hit_p0', 'hit_p1', 'hit_p2', 'hit_g0', 'hit_g1', 'hit_g2', 'hit_w0', 'hit_w1', 'hit_w2', 'hit_s0', 'hit_s1',
];
for (const s of SURFACES) for (let v = 0; v < 2; v++) ONE_SHOTS.push(`b_${s}${v}`);
ONE_SHOTS.push('cord0', 'net0');
for (const s of SURFACES) for (let v = 0; v < 2; v++) ONE_SHOTS.push(`st_${s}${v}`);
ONE_SHOTS.push('cheer0', 'cheer1', 'cheer2');
for (const name of ONE_SHOTS) add(name, readClip(name));
const loops = venueLoops({ SR, len, rng, noise, bandpass, normalize });
for (const name of ['amb_hard', 'amb_clay', 'amb_grass', 'amb_indoor', 'wind_loop', 'music_indoor']) add(name, loops[name]);

const gapN = len(GAP);
let cursor = 0;
const sprite = {};
for (const [name, data] of sounds) {
  // Howler sprite entries are [offset, duration] in MILLISECONDS (it divides them by 1000).
  sprite[name] = [Math.round((cursor / SR) * 1000), Math.round((data.length / SR) * 1000)];
  cursor += data.length + gapN;
}
const total = cursor - gapN;
const all = new Float32Array(total);
let pos = 0;
for (const [, data] of sounds) {
  all.set(data, pos);
  pos += data.length + gapN;
}

// ---- WAV writer (32 kHz, 16-bit mono) ----
const buf = Buffer.alloc(44 + all.length * 2);
buf.write('RIFF', 0);
buf.writeUInt32LE(36 + all.length * 2, 4);
buf.write('WAVE', 8);
buf.write('fmt ', 12);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(1, 22);
buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 2, 28);
buf.writeUInt16LE(2, 32);
buf.writeUInt16LE(16, 34);
buf.write('data', 36);
buf.writeUInt32LE(all.length * 2, 40);
for (let i = 0; i < all.length; i++) {
  const v = Math.max(-1, Math.min(1, all[i]));
  buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
}
mkdirSync(OUT_DIR, { recursive: true });
const wavPath = join(OUT_DIR, 'tennis.wav');
writeFileSync(wavPath, buf);
for (const [ext, args] of [
  ['ogg', ['-c:a', 'libvorbis', '-q:a', '4']],
  ['m4a', ['-c:a', 'aac', '-b:a', '112k', '-movflags', '+faststart']],
]) {
  try {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wavPath, ...args, join(OUT_DIR, `tennis.${ext}`)]);
  } catch {
    console.warn(`ffmpeg: could not write tennis.${ext} (wav fallback still works)`);
  }
}
const lines = Object.entries(sprite).map(([k, v]) => `  ${/^[a-z_]+$/.test(k) ? k : JSON.stringify(k)}: [${v[0]}, ${v[1]}],`);
writeFileSync(
  join(ROOT, 'src', 'audio', 'sprite.ts'),
  `// Generated by tools/make-audio.mjs (real one-shots from assets/audio/real, CC0 / CC BY 4.0, plus our synthesized loops; see assets/CREDITS.md). Do not edit by hand.\nexport const AUDIO_FILE = 'audio/tennis';\nexport const AUDIO_SPRITE: Record<string, [number, number]> = {\n${lines.join('\n')}\n};\n`,
);
console.log(`${sounds.length} sounds (${ONE_SHOTS.length} real recordings + ${sounds.length - ONE_SHOTS.length} synthesized loops), ${total / SR} s:`);
for (const ext of ['wav', 'ogg', 'm4a']) {
  try {
    console.log(`  public/audio/tennis.${ext}: ${(statSync(join(OUT_DIR, `tennis.${ext}`)).size / 1024).toFixed(0)} KB`);
  } catch {
    /* not written */
  }
}
