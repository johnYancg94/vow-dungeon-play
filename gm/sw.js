// One cache per release and scope. A failed download must never replace
// the last complete game. Another project (including /gm/) owns its cache.
const root=self.registration.scope;
const prefix='vow:'+root+':';
const build='e152413ab8adf3';
const revision=prefix+build;
const files={"apple-touch-icon.png":"ba9ea72ae05aeb4ca7340971a6e218ebc9a1e54b94df50cedf186e5710faae5b","icon-192.png":"b06222773908f6506c836178cc8c73cb0e4cd31f24adad4d836513fefda2e3c5","icon-512.png":"8d0212a9daaea3f33135720ff45e83754d0d50bf679587cb5137839cd4ce63d8","maskable.png":"8d0212a9daaea3f33135720ff45e83754d0d50bf679587cb5137839cd4ce63d8","manifest.webmanifest":"f3604b1b903eb00e850a86d00bf0e503f5470278f07c0afbe17f78b42c51184a","game.4cac325ec56ce6.js":"4cac325ec56ce6e52f524b95c33227d34c8c184a53a546e96c269cbbb2c66e86","style.6c9285fddfe315.css":"6c9285fddfe315899d7ece067e1782ef4ba438fec7dce830a2b73cfefc455ed1","three-license.txt":"8b378ebe60e2fe500158cb0ac71cb5e8b7d92953c2abcc63a0eb90499653b5bc","index.html":"25a7847c5886e0ef0a680a9ac30701fc0f60844987fd40552b71584b81d5857c","play.html":"25a7847c5886e0ef0a680a9ac30701fc0f60844987fd40552b71584b81d5857c","gm.html":"25a7847c5886e0ef0a680a9ac30701fc0f60844987fd40552b71584b81d5857c"};
const aliases=['index.html','play.html',...('gm.html' in files?['gm','gm.html']:[])];
const documents=new Set([root,...aliases.map(name=>new URL(name,root).href)]);
function canonical(href){
 const url=new URL(href);url.search='';url.hash='';
 return documents.has(url.href)?root:url.href;
}
const entries=new Map(Object.entries(files).map(([path,hash])=>[canonical(new URL(path,root).href),hash]));
const windows=async()=>(await self.clients.matchAll({type:'window',includeUncontrolled:true})).filter(client=>canonical(client.url)===root);

self.addEventListener('install',event=>event.waitUntil((async()=>{
 const staged=await caches.open(revision);
 try{
   // Hash-named files may reuse the initial download. The entry, manifest
   // and icons are mutable and are always fetched from the network.
   await Promise.all([...entries].map(async([url,hash])=>{
     const fixed=/\.[a-f0-9]{14}\.(css|js)$/.test(url);
     const response=await fetch(url,{cache:fixed?'default':'reload',credentials:'same-origin'});
     if(!response.ok||response.redirected)throw Error('Unusable offline resource: '+url);
     const bytes=await response.clone().arrayBuffer();
     const digest=await crypto.subtle.digest('SHA-256',bytes);
     const actual=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
     if(hash!==actual)throw Error('Inconsistent deployment: '+url);
     await staged.put(url,response);
   }));
 }catch(error){
   await caches.delete(revision);
   throw error;
 }
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==revision).map(k=>caches.delete(k)));
 await self.clients.claim();
 for(const client of await windows())client.postMessage({type:'dungeon-active',build});
})()));

// A game that is mid-battle, a frozen tab, or a legacy window that cannot
// answer keeps the current session. Closing all pages still works normally.
function safeToSwitch(client){
 return new Promise(resolve=>{
   const channel=new MessageChannel();
   const finish=ok=>{clearTimeout(timer);channel.port1.close();resolve(ok)};
   const timer=setTimeout(()=>finish(false),900);
   channel.port1.onmessage=e=>finish(e.data===true);
   client.postMessage({type:'dungeon-idle'},[channel.port2]);
 });
}
self.addEventListener('message',event=>{
 if(!event.source||canonical(event.source.url)!==root)return;
 if(event.data?.type==='dungeon-identify'){
   event.source.postMessage({type:'dungeon-active',build});return;
 }
 if(event.data?.type!=='dungeon-activate')return;
 event.waitUntil((async()=>{
   const clients=await windows();
   if((await Promise.all(clients.map(safeToSwitch))).every(Boolean))await self.skipWaiting();
 })());
});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const key=canonical(request.url);
 if(!entries.has(key))return;
 event.respondWith((async()=>{
   const cache=await caches.open(revision);
   return await cache.match(key)||fetch(request);
 })());
});
