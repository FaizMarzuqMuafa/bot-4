// Penyusun pesan untuk fitur warisan Mora, memakai GAYA LUCIUS (♛ judul ♛ · ⛧ label · isi · ✦ catatan).
import moraConfig from '../Core/config.js'
import { gaya, garis, FAIL_MARK } from '../../pesan/gaya.js'
import { fancy } from '../../pesan/fancy.js'

const cfg = () => moraConfig
const sc = (t) => fancy(t, cfg().prefix || ['.'], cfg().menu?.smallCaps !== false)

export const q = (lines) => gaya(lines.map((l) => String(l)).join('\n'), cfg())
export const card = (title, body = []) => ['♛ ' + sc(title) + ' ♛', ...body.map((l) => gaya(String(l), cfg())), garis(cfg(), '♛')].join('\n')
export const ok = (t) => `✦ ${t}`
export const err = (t) => `${FAIL_MARK}♛ ${sc('gagal')} · ${t}`
export const info = (t) => `✦ ${t}`
export const row = (label, value) => `⛧ ${sc(String(label))} · ${value}`
