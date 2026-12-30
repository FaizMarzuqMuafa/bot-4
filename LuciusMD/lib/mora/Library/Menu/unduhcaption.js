/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Menu/unduhcaption.js — caption hasil downloader (semua baris diawali "> "), dipakai TikTok & downloader lain.
import { card, row } from './ui.js';

const ICON = {
  TIKTOK: '🎵', 'TIKTOK MP4': '🎵', 'TIKTOK MP3': '🎵', INSTAGRAM: '📸', FACEBOOK: '📘', YOUTUBE: '▶️', 'YOUTUBE MP4': '▶️', 'YOUTUBE MP3': '🎧',
  'X / TWITTER': '🐦', THREADS: '🧵', PINTEREST: '📌', CAPCUT: '✂️', SNACKVIDEO: '🍿', LIKEE: '💞', BILIBILI: '📺', SOUNDCLOUD: '☁️',
  AIO: '📥', SPOTIFY: '🎧', MEDIAFIRE: '📁', 'GOOGLE DRIVE': '📁', DROPBOX: '📁', GITHUB: '🐙', 'F-DROID': '📦',
};

export const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
export const cut = (s, n) => { const t = clean(s); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };

/** 95 -> "1:35", 3725 -> "1:02:05" */
export function dur(sec) {
  const n = Math.round(Number(sec));
  if (!Number.isFinite(n) || n <= 0) return '';
  const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
/** bytes -> "4,2 MB" */
export function size(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '';
  const u = n >= 1073741824 ? [1073741824, 'GB'] : n >= 1048576 ? [1048576, 'MB'] : [1024, 'KB'];
  return `${(n / u[0]).toFixed(1).replace('.', ',')} ${u[1]}`;
}
/** 1250 -> "1,2 rb", 3400000 -> "3,4 jt" */
const dec = (x) => x.toFixed(1).replace('.', ',').replace(/,0$/, '');
export function count(n) {
  const v = Number(n);
  if (!Number.isFinite(v) || v < 0 || n === null || n === undefined || n === '') return '';
  if (v >= 1e9) return `${dec(v / 1e9)} M`;
  if (v >= 1e6) return `${dec(v / 1e6)} jt`;
  if (v >= 1e3) return `${dec(v / 1e3)} rb`;
  return String(Math.round(v));
}

/**
 * Caption bergaya Mora.
 * { label, title, rows: [[nama, nilai], ...], note, source }  — baris kosong / nilai kosong dilewati otomatis.
 */
export function downloadCaption({ label, title, rows = [], note = '', source = '' }) {
  const icon = ICON[label] || '📥';
  const list = rows.filter(([, v]) => clean(v)).map(([k, v]) => row(k, cut(v, 60)));
  const t = cut(title, 140);
  const n = cut(note, 220);
  const body = [
    `${icon} ${t || 'Tanpa judul'}`,
    '',
    ...(list.length ? [...list, ''] : []),
    ...(n && n !== t ? [`❝ ${n} ❞`, ''] : []),
    ...(source ? ['◈ Sumber', source] : []),
  ];
  while (body.length && body[body.length - 1] === '') body.pop();
  return card(label, body);
}
