const APP_VERSION='1.16.47';
const CACHE='decova-mobile-v1-16-47-invoice-preview';
const FILES=["./index.html","./searchable-select.js","./excel-migration.mjs","./studio.js","./planner.js","./studio.css","./studio-115r.js","./planner-115r.js","./studio-115r.css","./photo-115.js","./photo-116.js","./planner-116.js","./studio-116.js","./studio-116.css","./cut-export.js","./photo-check.html","./firebase-config.js","./manifest.webmanifest","./icon-192.png","./icon-512.png","./icon-192-v190.png","./icon-512-v190.png","./release.json"];
// Dedicated mobile installation: isolated cache and /mobile/ scope, while localStorage remains shared on the same origin.
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES.map(file=>new Request(new URL(file,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>/^decova-mobile-v\d/.test(key)&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url),scope=new URL(self.registration.scope);
 if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
 let asset=null;
 if(url.pathname===scope.pathname||url.pathname===new URL('index.html',scope).pathname)asset='./index.html';
 else asset=FILES.find(file=>new URL(file,scope).pathname===url.pathname);
 if(!asset)return;
 const key=new URL(asset,scope);
 // Always fetch the release manifest from the network. A cached release.json
 // prevents installed PWAs from seeing newer published versions.
 if(asset==='./release.json'){
  event.respondWith((async()=>{const c=await caches.open(CACHE);try{const fresh=await fetch(key,{cache:'no-store'});if(fresh.ok)await c.put(key,fresh.clone());return fresh;}catch(err){const cached=await c.match(key);if(cached)return cached;throw err;}})());
  return;
 }
 if(asset==='./firebase-config.js'){
  const refresh=caches.open(CACHE).then(async cache=>{const response=await fetch(key,{cache:'no-cache'});if(response.ok)await cache.put(key,response.clone());return response;});
  event.respondWith(caches.open(CACHE).then(async cache=>await cache.match(key)||refresh));
  return;
 }
 event.respondWith((async()=>{const cache=await caches.open(CACHE);const cached=await cache.match(key);if(cached)return cached;const response=await fetch(key);if(response.ok)await cache.put(key,response.clone());return response;})());
});
self.addEventListener('message',event=>{if(event.data?.type==='DECOVA_SKIP_WAITING'){self.skipWaiting();return;}if(event.data?.type==='DECOVA_GET_VERSION'){const port=event.ports?.[0];if(port)port.postMessage({version:APP_VERSION});}});
