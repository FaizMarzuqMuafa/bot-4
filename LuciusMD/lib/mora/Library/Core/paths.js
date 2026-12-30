// Lucius MD - zammsdev | jembatan modul Mora
import path from 'node:path'
import fs from 'node:fs'
import { PATHS } from '../../../inti/paths.js'
export const ROOT = PATHS.root
export const DATA_DIR = path.join(PATHS.storage, 'mora')
export const ASSETS_DIR = PATHS.assets
export const CACHE_DIR = PATHS.cache
export const TEMP_DIR = path.join(PATHS.cache, 'temp')
export const SESSION_DIR = path.join(PATHS.root, 'session')
export const MORA_DIR = path.join(PATHS.root, 'LuciusMD', 'lib', 'mora')
export const LIBRARY_DIR = path.join(MORA_DIR, 'Library')
export const PLUGINS_DIR = path.join(MORA_DIR, 'Plugins')
export const SETTING_FILE = path.join(PATHS.root, 'settings', 'config.js')
try { fs.mkdirSync(TEMP_DIR, { recursive: true }); fs.mkdirSync(DATA_DIR, { recursive: true }) } catch {}
