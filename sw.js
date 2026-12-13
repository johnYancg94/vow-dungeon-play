// Every revision installs atomically. A new worker waits until the last
// session closes, so a deployment never refreshes an active battle.
const root=self.registration.scope;
const prefix='vow:'+root+':';
const revision=prefix+'d2144d6b716531';
const files=["apple-touch-icon.png","icon-192.png","icon-512.png","maskable.png","manifest.webmanifest","game.js","style.css","index.html","three-license.txt"].map(file=>new URL(file,root).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(revision);
 await cache.addAll(files.map(url=>new Request(url,{cache:'reload',credentials:'same-origin'})));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==revision).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url);url.search='';url.hash='';
 const key=url.href===root?new URL('index.html',root).href:url.href;
 if(!files.includes(key))return;
 event.respondWith((async()=>{
   const cache=await caches.open(revision);
   return await cache.match(key)||fetch(request);
 })());
});
