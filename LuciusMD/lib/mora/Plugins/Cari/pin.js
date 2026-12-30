/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */

// .pin <kata kunci> [jumlah]
// Default 10 gambar, maksimal 30. Dikirim sebagai 1 ALBUM.
// Mendukung format: kata kunci | jumlah
// Link Pinterest: unduh gambar / video.

import { card, err, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';

import {
  searchPins,
  PIN_URL,
  MAX_PIN,
  pinFromLink,
  pullMedia,
  pullAll,
  sendAlbum,
} from '../../Library/Cari/pinterest.js';


function parseSearchInput(input) {
  let query = String(input || '').trim();
  let requested = 10;

  // Format: .pin anime | 20
  if (query.includes('|')) {
    const parts = query.split('|');
    query = parts.shift().trim();

    const raw = parts.join('|').trim();

    if (raw) {
      requested = Number.parseInt(raw, 10) || 10;
    }
  } else {
    // Format: .pin anime 20
    const match = query.match(/^(.*?)\s+(\d{1,2})$/);

    if (match) {
      query = match[1].trim();
      requested = Number.parseInt(match[2], 10);
    }
  }

  return {
    query: query.slice(0, 100),
    limit: Math.min(MAX_PIN, Math.max(1, requested)),
    requested,
  };
}

export default {
  sec: 'Gambar',
  slow: true,
  cooldown: 10,
  name: 'pin',
  alias: ['pinterest', 'pinsearch', 'caripin'],

  desc: 'Cari 10-30 gambar (1 album) Pinterest atau unduh dari link pin',
  usage: '<kata kunci> [jumlah 1-30] | <link pin>',

  run: safe(async (ctx) => {
    const p = mainPrefix();

    const input =
      (ctx.text || '').trim() ||
      ctx.quoted?.text?.match(/https?:\/\/\S+/)?.[0] ||
      '';

    if (!input) {
      return ctx.reply(err(
        `Tulis kata kunci atau link Pinterest.\n` +
        `> Default: ${p}pin anime aesthetic\n` +
        `> Jumlah: ${p}pin anime aesthetic 20\n` +
        `> Format lama: ${p}pin anime aesthetic | 30\n` +
        `> Maksimal ${MAX_PIN} gambar.\n` +
        `> Link: ${p}pin https://pin.it/xxxx`
      ));
    }

    // ==================================
    // DOWNLOAD DARI LINK PINTEREST
    // ==================================

    const first = input.split(/\s+/)[0];

    if (PIN_URL.test(first)) {
      let result;

      try {
        result = await pinFromLink(first);
      } catch (e) {
        if (e instanceof FriendlyError) throw e;

        throw new FriendlyError(
          'Link Pinterest tidak bisa dibuka. Coba lagi sebentar.'
        );
      }

      const buf = await pullMedia(result.url);

      const caption = card('PINTEREST', [
        `✦ 📌 ${String(result.title || 'Pinterest').slice(0, 80)}`,
        '',
        row(
          'Tipe',
          result.type === 'video' ? 'Video' : 'Gambar'
        ),
        row('Sumber', result.source),
      ]);

      if (result.type === 'video') {
        return ctx.send({
          video: buf,
          mimetype: 'video/mp4',
          caption,
        }, { quoted: ctx.m });
      }

      return ctx.send({
        image: buf,
        caption,
      }, { quoted: ctx.m });
    }

    // ==================================
    // SEARCH PINTEREST
    // ==================================

    const {
      query,
      limit,
    } = parseSearchInput(input);

    if (!query) {
      return ctx.reply(err(
        `Kata kunci kosong.\n` +
        `> Contoh: ${p}pin anime aesthetic 20`
      ));
    }

    // Scraping pencarian Pinterest
    const urls = await searchPins(query, limit);

    // Unduh semua gambar, lalu kirim sebagai SATU album
    const buffers = await pullAll(urls);
    const sent = await sendAlbum(ctx.sock, ctx.jid, buffers, {
      caption: card('PINTEREST', [
        `✦ 📌 ${query}`,
        '',
        row('Diminta', `${limit} gambar`),
        row('Terkirim', `${buffers.length} gambar`),
      ]),
      quoted: ctx.m,
    });
    const result = { sent, failed: Math.max(0, urls.length - buffers.length) };

    if (!result.sent) {
      throw new FriendlyError(
        'Gambar ditemukan, tetapi tidak ada yang berhasil diunduh atau dikirim.'
      );
    }

    // Ringkasan pengiriman
    await ctx.reply(card('PINTEREST SELESAI', [
      row('Kata kunci', query),
      row('Diminta', `${limit} gambar`),
      row('Terkirim', `${result.sent} gambar`),
      ...(result.failed
        ? [row('Gagal', `${result.failed} gambar`)]
        : []),
      row('Batas maksimal', `${MAX_PIN} gambar`),
    ]));
  }),
};
