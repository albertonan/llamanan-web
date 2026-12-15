import { textures } from './src/content.js'

const prefix = 'llamanan-' + self.registration.scope + '-'
const version = prefix + '25'
const files = [
  './',
  './index.html',
  './style.css',
  './manifest.webmanifest',
  ...['app', 'content', 'game', 'level', 'editor', 'audio', 'text', 'render', 'parallax', 'enemies', 'generator', 'run', 'threads', 'wear', 'stall', 'bosses', 'adventure', 'guide', 'journal', 'scenery', 'saves', 'story', 'landmarks'].map(
    (n) => './src/' + n + '.js',
  ),
  ...[
    'ataqueboss',
    'blocked',
    'brinco',
    'caro',
    'coin',
    'concha',
    'corazon',
    'danoboss',
    'dash',
    'escudo',
    'estallido',
    'fondo',
    'gota',
    'hilo',
    'hit',
    'lanzador',
    'marea',
    'musicaboss',
    'picado',
    'poder',
    'premio',
    'reto',
    'salto',
    'saltoboss',
    'tramo',
  ].map((n) => './audio/' + n + '.mp3'),
  ...[...textures(), 'icon-192', 'icon-512'].map((n) => './assets/' + n + '.png'),
  './assets/title.svg',
  './assets/jersey.woff2',
]

// A new version does not wait for every open page to close: once its files are cached it takes
// over, and the page reloads when that interrupts nothing (see app.js).
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(version)
      .then((cache) => cache.addAll(files.map((path) => new Request(path, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== version) await caches.delete(key)
      }
      await self.clients.claim()
    })(),
  )
})

// Mobile audio players request byte ranges even when offline.
async function respond(request) {
  const cache = await caches.open(version)
  const result = await cache.match(request, { ignoreSearch: true })
  if (!result) return fetch(request)
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range'))
  if (!range) return result
  const blob = await result.blob()
  const start = Number(range[1])
  const end = Math.min(blob.size - 1, range[2] ? Number(range[2]) : blob.size - 1)
  if (start > end) return new Response(null, { status: 416 })
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': blob.type,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      'Content-Range': 'bytes ' + start + '-' + end + '/' + blob.size,
    },
  })
}
self.addEventListener('fetch', (event) => {
  if (event.request.method === 'GET' && event.request.url.startsWith(self.registration.scope)) {
    event.respondWith(respond(event.request))
  }
})
