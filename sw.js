
const CACHE_NAME = 'quiz-practice-v1.0';

const FILES_TO_CACHE = [
    './',
    './index.html',
    './style.css',
    './script.js',
    './manifest.json',
    './icon-192.png',
    './icon-512.png'
];

// インストール時にファイルをキャッシュ
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(FILES_TO_CACHE))
    );

    self.skipWaiting();
});

// 古いキャッシュを削除
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames
                    .filter(
                        cacheName =>
                            cacheName.startsWith('quiz-practice-') &&
                            cacheName !== CACHE_NAME
                    )
                    .map(cacheName => caches.delete(cacheName))
            );
        })
    );

    self.clients.claim();
});

// ファイルの取得
self.addEventListener('fetch', event => {
    const request = event.request;

    // GET以外はキャッシュしない
    if (request.method !== 'GET') {
        return;
    }

    const url = new URL(request.url);

    // Supabaseや外部サービスへの通信は対象外
    if (url.origin !== self.location.origin) {
        return;
    }

    event.respondWith(
        caches.match(request).then(cachedResponse => {
            if (cachedResponse) {
                return cachedResponse;
            }

            return fetch(request);
        })
    );
});

