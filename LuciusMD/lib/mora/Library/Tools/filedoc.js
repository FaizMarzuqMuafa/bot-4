/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { execFile as execFileCb } from 'node:child_process';
import JSZip from 'jszip';
const execFile = promisify(execFileCb);
export const MAX_FILE = 25 * 1024 * 1024;
export const safeName = (s, fallback='mora-file') => String(s || fallback).replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/\.+$/,'').slice(0,100) || fallback;
export const sendDocument = (ctx, buffer, fileName, mimetype='application/octet-stream', caption='✅ Selesai.') => ctx.send({ document: buffer, fileName: safeName(fileName), mimetype, caption }, { quoted: ctx.m });
export const docxFromText = async (text) => {
  const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
  const z = new JSZip();
  z.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  z.folder('_rels').file('.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  const paragraphs = String(text).split(/\r?\n/).map(line=>`<w:p><w:r><w:t xml:space="preserve">${esc(line)}</w:t></w:r></w:p>`).join('');
  z.folder('word').file('document.xml',`<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs}<w:sectPr/></w:body></w:document>`);
  return z.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
};
export async function withTemp(prefix, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  try { return await fn(dir); } finally { fs.rmSync(dir,{recursive:true,force:true}); }
}
export async function runBinary(bin,args,opts={}) {
  try { return await execFile(bin,args,{timeout:opts.timeout||90000,maxBuffer:opts.maxBuffer||8*1024*1024,windowsHide:true,...(opts.env?{env:opts.env}:{})}); }
  catch(e) {
    if (e.code === 'ENOENT') throw new Error(`${bin} tidak tersedia di container Pterodactyl. Fitur ini perlu binary ${bin} dipasang oleh penyedia panel.`);
    if (e.killed) throw new Error(`Proses ${bin} melewati batas waktu.`);
    throw new Error((e.stderr||e.message||'Proses gagal').toString().slice(0,700));
  }
}
export const mimeByExt = ext => ({pdf:'application/pdf',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',txt:'text/plain',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',zip:'application/zip',csv:'text/csv',json:'application/json'})[String(ext).toLowerCase()] || 'application/octet-stream';
