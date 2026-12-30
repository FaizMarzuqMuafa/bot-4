/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .bikinlagu <deskripsi> : buat lagu dengan AI (Suno via nexray; key opsional di layanan.nexray.key). Alias: musicmaker suno
import { mp3Message } from '../../Library/Audio/mp3.js';
import { card, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { safeFetch } from '../../Library/Core/Jaringan/safefetch.js';
import { fetchThumb } from '../../Library/Musik/soundcloud.js';
import { service } from '../../Library/Core/Jaringan/api.js';

const cleanName = (s) => String(s || 'lagu-ai').replace(/[\\/:*?"<>|]/g, '_').slice(0, 80);

export default {
  sec: 'AI Musik', slow: true, cooldown: 60, name: 'bikinlagu', alias: ['musicmaker', 'suno', 'buatlagu'],
  desc: 'Buat lagu dengan AI dari deskripsi (bisa 1-3 menit)', usage: '<deskripsi lagu>',
  run: safe(async (ctx) => {
    const p = mainPrefix(); const prompt = (ctx.text || '').trim();
    if (!prompt) return ctx.reply(card('BIKIN LAGU AI', ['Tulis tema / gaya lagu yang diinginkan.', '', '◈ Contoh', `◇ ${p}bikinlagu lagu pop romantis yang ceria`, `◇ ${p}bikinlagu rock tentang hujan di kota`, '', '◇ Prosesnya bisa 1-3 menit']));
    if (prompt.length > 300) throw new FriendlyError('Deskripsinya kepanjangan, maksimal 300 huruf.');
    ctx.react('🕐');
    let r;
    try {
      const res = await service('nexray').fetch('/ai/suno', { params: { prompt }, headers: { 'user-agent': 'Mozilla/5.0' }, timeout: 200_000 });
      const j = await res.json().catch(() => null);
      if (!res.ok || !j?.status || !j?.result?.url) throw new Error(j?.message || `HTTP ${res.status}`);
      r = j.result;
    } catch (e) {
      ctx.react('❌'); console.log('[BIKINLAGU]', String(e?.message || e).slice(0, 200));
      throw new FriendlyError('AI gagal membuat lagu (server AI sibuk atau deskripsinya ditolak). Coba deskripsi lain / ulangi nanti.');
    }
    let audio;
    try { const f = await safeFetch(r.url, { timeout: 90_000, maxBytes: 30 * 1024 * 1024 }); if (f.status !== 200 || !f.buffer.length) throw new Error(`HTTP ${f.status}`); audio = f.buffer; } catch (e) { ctx.react('❌'); throw new FriendlyError('Lagunya jadi, tapi gagal diunduh. Coba ulangi.'); }
    const lyrics = String(r.lyrics || '').trim(); const lyr = lyrics.length > 1800 ? `${lyrics.slice(0, 1800).trimEnd()}\n…` : lyrics;
    const caption = card('LAGU BUATAN AI', [`🎵 ${r.title || 'Tanpa judul'}`, ...(r.tags ? [row('Gaya', r.tags)] : []), ...(r.duration ? [row('Durasi', `${r.duration} detik`)] : []), ...(lyr ? ['', '◈ Lirik', ...lyr.split('\n')] : [])]);
    const thumb = await fetchThumb(r.thumbnail);
    if (thumb) await ctx.send({ image: thumb, caption }, { quoted: ctx.m }).catch(() => ctx.reply(caption)); else await ctx.reply(caption);
    await ctx.send(await mp3Message(audio, cleanName(r.title)), { quoted: ctx.m });
    ctx.react('✅');
  }),
};
