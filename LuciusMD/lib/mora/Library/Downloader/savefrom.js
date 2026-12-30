/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 */
// Cadangan unduhan lewat savefrom.co.id (YouTube, Instagram, Facebook, Twitter/X). Dipakai saat yt-dlp / API lain gagal.
// savefrom-worker.mjs menjalankan JS dari situs luar, jadi SELALU dijalankan di proses Node terpisah: --permission (tanpa baca/tulis file, tanpa proses anak) + env kosong.
import { execFile } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WORKER = path.join(path.dirname(fileURLToPath(import.meta.url)), 'savefrom-worker.mjs');
export const SAVEFROM_HOSTS = ['youtube.com', 'youtu.be', 'instagram.com', 'facebook.com', 'fb.watch', 'twitter.com', 'x.com'];
const VIDEO = /(mp4|webm|mov|mkv)/, AUDIO = /(mp3|m4a|opus|aac|ogg|wav|flac)/, IMAGE = /(jpe?g|png|webp)/;

/** Ambil daftar item { urls:[{direct_url, ext, quality, no_audio, ...}], meta } dari savefrom. */
export function savefrom(link) {
  const flag = ['--permission', '--experimental-permission'].find((f) => process.allowedNodeEnvironmentFlags.has(f));
  if (!flag) return Promise.reject(new Error('savefrom dilewati: Node ini belum punya --permission (butuh Node 22+)'));
  const u = String(link).replace(/^(https?:\/\/)(?:www\.|mobile\.)?x\.com\//i, '$1twitter.com/');   // savefrom mengenal twitter.com
  return new Promise((resolve, reject) => {
    execFile(process.execPath, [flag, `--allow-fs-read=${WORKER}`, WORKER, u],
      { env: { PATH: process.env.PATH || '' }, timeout: 90_000, maxBuffer: 20 * 1024 * 1024, windowsHide: true },
      (e, stdout, stderr) => {
        let j = null; try { j = JSON.parse(String(stdout || '').trim().split('\n\n').pop() || stdout); } catch { try { j = JSON.parse(stdout); } catch { /* abaikan */ } }
        if (j?.status && Array.isArray(j.result) && j.result.length) return resolve(j.result);
        reject(new Error(String(stderr || e?.message || 'savefrom tidak memberi hasil').trim().split('\n').pop().slice(0, 160)));
      });
  });
}

const extOf = (f) => String(f.ext || f.type || f.name || '').toLowerCase();
const qNum = (f) => f.qualityNumber ?? (parseInt(String(f.quality || f.subname || ''), 10) || 0);

/** Pilih satu format dari item. want: 'video' (ber-audio, ≤720p bila ada) | 'audio' | 'image'. Return { url, ext, kind } atau null. */
export function pickFormat(item, want) {
  const fs = (item.urls || []).filter((f) => f.direct_url || f.url);
  const url = (f) => f.direct_url || f.url;
  if (want === 'audio') {
    const a = fs.find((f) => AUDIO.test(extOf(f)));
    if (a) return { url: url(a), ext: (extOf(a).match(AUDIO) || [, 'mp3'])[1], kind: 'audio' };
    return null;
  }
  const vids = fs.filter((f) => VIDEO.test(extOf(f)) && !f.no_audio);
  if (vids.length) {
    const v = vids.find((f) => qNum(f) > 0 && qNum(f) <= 720) || vids[0];
    return { url: url(v), ext: (extOf(v).match(VIDEO) || [, 'mp4'])[1], kind: 'video' };
  }
  const img = fs.find((f) => IMAGE.test(extOf(f)));
  if (img) return { url: url(img), ext: (extOf(img).match(IMAGE) || [, 'jpg'])[1], kind: 'image' };
  return null;
}
