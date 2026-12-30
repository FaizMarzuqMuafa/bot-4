import path from 'path'
import { fileURLToPath } from 'url'

const lib = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..') // LuciusMD/lib
const core = path.resolve(lib, '..') // LuciusMD
const root = path.resolve(core, '..') // root project
const simpanan = path.join(root, 'storage', 'cache') // file sementara + cache npm

export const PATHS = {
  root,
  core,
  lib,
  command: path.join(core, 'plugin'),
  assets: path.join(core, 'assets'),
  database: path.join(root, 'database'),
  storage: path.join(root, 'storage'),
  session: path.join(root, 'storage', 'session'),
  deps: simpanan, // file sementara, font cache
  cache: path.join(simpanan, 'temp') // file sementara, dibersihkan tiap 30 menit
}
