// Every revision installs atomically. A new worker waits until the last
// session closes, so a deployment never refreshes an active battle.
const root=self.registration.scope;
const prefix='vow:'+root+':';
const revision=prefix+'1a0c26fe4a53ee';
// Static hosts can redirect index.html to ./. A redirected Response cannot
// satisfy a navigation through respondWith. Cache the canonical route once.
const names=["apple-touch-icon.png","icon-192.png","icon-512.png","maskable.png","manifest.webmanifest","game.js","style.css","index.html","gm.html","three-license.txt"];
const documents=new Set(['index.html',...(names.includes('gm.html')?['gm','gm.html']:[])].map(file=>new URL(file,root).href));
const keyFor=url=>documents.has(url)?root:url;
const files=[...new Set(names.map(file=>keyFor(new URL(file,root).href)))];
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
 const key=keyFor(url.href);
 if(!files.includes(key))return;
 event.respondWith((async()=>{
   const cache=await caches.open(revision);
   return await cache.match(key)||fetch(request);
 })());
});
