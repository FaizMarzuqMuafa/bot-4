import fs from 'fs'
import path from 'path'
import { PATHS } from './paths.js'

const cache = new Map()
function read(name) {
  if (!cache.has(name)) {
    let buf = null
    try { buf = fs.readFileSync(path.join(PATHS.assets, name)) } catch {}
    cache.set(name, buf)
  }
  return cache.get(name)
}

export const menuImage = (config) => read(config.menu?.image || 'menu.jpg')
export const menuThumb = (config) => read(config.menu?.thumb || 'menu-thumb.jpg')

export const progressImage = (config) => read(config.progress?.image || 'progress.jpg')
export const progressThumb = (config) => read(config.progress?.thumb || 'progress-thumb.jpg')
