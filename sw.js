const APP_VERSION='1.16.49';
const CACHE='decova-v1-16-49-invoice-rows-hidden';
const FILES=['./index.html','./searchable-select.js','./excel-migration.mjs','./studio.js','./planner.js','./studio.css','./studio-115r.js','./planner-115r.js','./studio-115r.css','./photo-115.js','./photo-116.js','./planner-116.js','./studio-116.js','./studio-116.css','./cut-export.js','./photo-check.html','./firebase-config.js','./manifest.webmanifest','./release.json','./icon-192.png','./icon-512.png','./icon-192-v190.png','./icon-512-v190.png'];
// Cache the complete release before activating. Do not mix HTML from a future release with old modules.
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(new URL(f,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>/^decova-v\d/.test(k)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url),scope=new URL(self.registration.scope);
 if(e.request.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
 const asset=u.pathname===scope.pathname?'./index.html':FILES.find(f=>new URL(f,scope).pathname===u.pathname);
 if(!asset)return;
 const key=new URL(asset,scope);
 // Always fetch the release manifest from the network. A cached release.json
 // prevents installed PWAs from seeing newer published versions.
 if(asset==='./release.json'){
  e.respondWith((async()=>{const c=await caches.open(CACHE);try{const fresh=await fetch(key,{cache:'no-store'});if(fresh.ok)await c.put(key,fresh.clone());return fresh;}catch(err){const cached=await c.match(key);if(cached)return cached;throw err;}})());
  return;
 }
 // Config can be edited independently; use cached copy immediately, refresh for the next launch.
 if(asset==='./firebase-config.js'){
  const cache=caches.open(CACHE);
  const refresh=cache.then(async c=>{const r=await fetch(key,{cache:'no-cache'});if(r.ok)await c.put(key,r.clone());return r;});
  e.waitUntil(refresh.then(()=>{},()=>{}));
  e.respondWith(cache.then(async c=>await c.match(key)||refresh));return;
 }
 e.respondWith((async()=>{const c=await caches.open(CACHE);const cached=await c.match(key);if(cached)return cached;const r=await fetch(key);if(r.ok)await c.put(key,r.clone());return r;})());
});

self.addEventListener('message',e=>{if(e.data?.type==='DECOVA_SKIP_WAITING'){self.skipWaiting();return;}if(e.data?.type==='DECOVA_GET_VERSION'){const port=e.ports?.[0];if(port)port.postMessage({version:APP_VERSION});}});
