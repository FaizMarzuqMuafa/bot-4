// Library/Musik/pilihlagu.js — pilih hasil Spotify yang paling cocok dengan ketikan (hindari remix / cover / karaoke kalau tidak diminta).
const rapi = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/\p{M}+/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const VERSI = ['remix', 'cover', 'karaoke', 'instrumental', 'sped up', 'speed up', 'slowed', 'reverb', 'nightcore', 'acoustic', 'akustik', 'live', 'dj', 'koplo', 'mashup'];

export function skorLagu(query, t, i = 0) {
  const q = rapi(query), judulPenuh = rapi(t.title), judul = rapi(String(t.title || '').split(/\s[-–(]|\(/)[0]), artis = rapi(t.artist);
  const kata = q.split(' ').filter(Boolean), semua = new Set(`${judulPenuh} ${artis}`.split(' '));
  let skor = kata.length ? (kata.filter((w) => semua.has(w)).length / kata.length) * 50 : 0;
  if (judul === q) skor += 40;
  else if (judul && ` ${q} `.includes(` ${judul} `)) skor += 25;
  for (const v of VERSI) if (` ${judulPenuh} `.includes(` ${v} `) && !` ${q} `.includes(` ${v} `)) skor -= 30;
  return skor - i * 1.5;   // urutan Spotify (populer) jadi penentu bila seri
}

export function pilihLagu(query, tracks = []) {
  return tracks.map((t, i) => ({ t, s: skorLagu(query, t, i) })).sort((a, b) => b.s - a.s)[0]?.t || null;
}
