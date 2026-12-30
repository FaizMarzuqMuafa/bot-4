/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Efek & alat audio untuk menu music (ffmpeg, tanpa API). Dipakai LuciusMD/plugin/music/efekaudio.js dan audiotools.js.
import fs from 'fs';
import path from 'path';
import { ff, withTmp } from '../Stiker/stk-core.js';

export const MAX_AUDIO_BYTES = 25 * 1024 * 1024;   // batas file masuk
export const MAX_SECONDS = 600;                     // diproses maksimal 10 menit

// rate: true -> filter mengubah laju sampel (asetrate); audio dinormalkan ke 44100 Hz dulu supaya hasilnya sama untuk VN (48 kHz) maupun mp3.
export const EFFECTS = [
  { key: 'bass', alias: ['bassboost', 'bassboosted'], desc: 'Bass tebal & menggelegar', filter: 'equalizer=f=94:width_type=o:width=2:g=18' },
  { key: 'nightcore', alias: ['nc'], desc: 'Cepat & nyaring ala nightcore', rate: true, filter: 'asetrate=44100*1.25,aresample=44100,atempo=1.02' },
  { key: 'slowed', alias: ['slowedreverb'], desc: 'Lambat + gema santai (slowed reverb)', rate: true, filter: 'asetrate=44100*0.85,aresample=44100,aecho=0.8:0.88:60:0.4' },
  { key: 'audio8d', alias: ['8d', 'apulsator'], desc: 'Suara berputar kiri-kanan (pakai headset)', filter: 'apulsator=hz=0.125' },
  { key: 'deep', alias: ['deepvoice', 'suaraberat'], desc: 'Suara berat & dalam', rate: true, filter: 'asetrate=44100*0.75,aresample=44100' },
  { key: 'tupai', alias: ['chipmunk'], desc: 'Suara cempreng seperti tupai', rate: true, filter: 'asetrate=44100*1.45,aresample=44100' },
  { key: 'helium', alias: [], desc: 'Suara melengking seperti gas helium', rate: true, filter: 'asetrate=44100*1.35,aresample=44100' },
  { key: 'alien', alias: [], desc: 'Suara alien luar angkasa', rate: true, filter: 'asetrate=44100*1.15,aresample=44100,flanger' },
  { key: 'demon', alias: ['iblis'], desc: 'Suara iblis gelap', rate: true, filter: 'asetrate=44100*0.68,aresample=44100,aecho=0.8:0.88:40:0.4' },
  { key: 'echo', alias: ['gema'], desc: 'Pantulan suara (echo)', filter: 'aecho=0.8:0.88:180:0.45' },
  { key: 'reverb', alias: [], desc: 'Gema ruangan besar (reverb)', filter: 'aecho=0.8:0.9:40|80:0.4|0.25' },
  { key: 'reverse', alias: ['balik'], desc: 'Putar balik audio', filter: 'areverse' },
  { key: 'robot', alias: [], desc: 'Suara robot elektronik', filter: "afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75" },
  { key: 'fast', alias: ['cepat'], desc: 'Percepat tempo 1.5x', filter: 'atempo=1.5' },
  { key: 'slow', alias: ['lambat'], desc: 'Perlambat tempo 0.75x', filter: 'atempo=0.75' },
  { key: 'tremolo', alias: [], desc: 'Volume berdenyut (tremolo)', filter: 'tremolo=f=8:d=0.7' },
  { key: 'vibrato', alias: [], desc: 'Suara bergetar (vibrato)', filter: 'vibrato=f=6.5:d=0.6' },
  { key: 'flanger', alias: [], desc: 'Modulasi flanger', filter: 'flanger=delay=5:depth=4:speed=0.8' },
  { key: 'chorus', alias: [], desc: 'Efek paduan suara (chorus)', filter: 'chorus=0.7:0.9:55:0.4:0.25:2' },
  { key: 'phaser', alias: [], desc: 'Efek phaser vokal/gitar', filter: 'aphaser=in_gain=0.4' },
  { key: 'distortion', alias: ['distorsi'], desc: 'Suara pecah (distorsi)', filter: 'acompressor=threshold=0.1:ratio=20:attack=1:release=10,acrusher=level_in=8:level_out=18:bits=8:mode=log:aa=1' },
  { key: 'blown', alias: [], desc: 'Suara speaker jebol', filter: 'acrusher=.1:1:64:0:log' },
  { key: 'earrape', alias: [], desc: 'Super keras & pecah (hati-hati telinga)', filter: 'acrusher=.1:1:64:0:log,volume=3,alimiter=limit=0.95' },
  { key: 'karaoke', alias: ['vokalhilang'], desc: 'Kurangi vokal untuk karaoke', filter: 'stereotools=mlev=0.05' },
  { key: 'normalize', alias: ['normalkan'], desc: 'Ratakan volume agar jernih', filter: 'loudnorm=I=-16:TP=-1.5:LRA=11' },
  { key: 'radio', alias: [], desc: 'Suara radio jadul', filter: 'highpass=f=300,lowpass=f=3000,acrusher=bits=8:mode=log' },
  { key: 'telephone', alias: ['telepon'], desc: 'Suara telepon klasik', filter: 'highpass=f=400,lowpass=f=2400' },
  { key: 'underwater', alias: ['dalamair'], desc: 'Suara seperti di bawah air', filter: 'lowpass=f=500' },
];
export const effectOf = (name) => { const n = String(name || '').toLowerCase().replace(/^[.!#/]/, ''); return EFFECTS.find((e) => e.key === n || e.alias.includes(n)) || null; };
export const effectFilter = (e) => (e.rate ? `aresample=44100,${e.filter}` : e.filter);

const MP3 = ['-vn', '-map_metadata', '-1', '-ac', '2', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '128k'];
const rd = (p) => fs.readFileSync(p);

async function run(buf, outName, argsFn, opts) {
  if (!Buffer.isBuffer(buf) || !buf.length) throw new Error('audio kosong');
  return withTmp(async (dir) => {
    const inp = path.join(dir, 'in.bin'), out = path.join(dir, outName);
    fs.writeFileSync(inp, buf);
    const log = await ff(argsFn(inp, out), opts);
    if (!fs.existsSync(out) || !fs.statSync(out).size) throw new Error('hasil kosong');
    return { data: rd(out), log };
  });
}

/** Terapkan satu efek -> Buffer mp3 */
export async function applyEffect(buf, eff) {
  const { data } = await run(buf, 'out.mp3', (i, o) => ['-i', i, '-t', String(MAX_SECONDS), '-af', effectFilter(eff), ...MP3, o], { timeout: 180_000 });
  return data;
}

/** Potong audio: mulai (detik) + durasi (detik) -> Buffer mp3 */
export async function cutAudio(buf, start, dur) {
  const { data } = await run(buf, 'out.mp3', (i, o) => ['-ss', String(start), '-i', i, '-t', String(Math.min(dur, MAX_SECONDS)), ...MP3, o], { timeout: 120_000 });
  return data;
}

/** Audio / VN / video -> WAV 16-bit tanpa kompresi */
export async function toWav(buf) {
  const { data } = await run(buf, 'out.wav', (i, o) => ['-i', i, '-t', String(MAX_SECONDS), '-vn', '-map_metadata', '-1', '-c:a', 'pcm_s16le', '-ar', '44100', '-ac', '2', o], { timeout: 120_000 });
  return data;
}

const dur = (log) => { const m = String(log).match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/); return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0; };
/** Gambar gelombang suara (PNG) + durasi detik */
export async function waveform(buf) {
  const { data, log } = await run(buf, 'wave.png', (i, o) => ['-i', i, '-t', String(MAX_SECONDS), '-filter_complex', 'aformat=channel_layouts=mono,showwavespic=s=1280x420:colors=#7aa2ff', '-frames:v', '1', o], { timeout: 120_000 });
  return { png: data, seconds: dur(log) };
}

/** "90" | "1:30" | "00:01:30.5" -> detik, atau null bila tidak valid */
export function parseClock(tok) {
  const s = String(tok ?? '').trim();
  if (!/^(\d{1,2}:){0,2}\d{1,5}(\.\d+)?$/.test(s)) return null;
  return s.split(':').reduce((a, p) => a * 60 + Number(p), 0);
}
export const fmtClock = (sec) => { const s = Math.round(sec); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? `${h}:${String(m).padStart(2, '0')}` : `${m}`) + `:${String(x).padStart(2, '0')}`; };
