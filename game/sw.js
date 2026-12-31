"use strict";
// Change the revision whenever the static game is published. Keep old clients on one complete build.
const revision='1.5-web1';
const art=["town","grove","hero","starter","neighbors","woodfolk","arena","glade"];
const root=self.registration.scope;
const prefix='creek-game:'+root+':',cacheName=prefix+revision;
const absolute=path=>new URL(path,root).href;
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  const index=await fetch(absolute('index.html'),{cache:'reload'});
  if(!index.ok)throw Error('index.html');
  const html=await index.clone().text();
  await cache.put(absolute('index.html'),index);
  const paths=['manifest.webmanifest','icon.png',...art.map(name=>'art/'+name+'.png')];
  for(const match of html.matchAll(/<(?:link|script)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/gi)){
   paths.push(match[1])
  }
  for(const path of new Set(paths)){
   const url=absolute(path);
   if(!url.startsWith(root))throw Error('Resource outside game');
   await cache.add(new Request(url,{cache:'reload'}))
  }
 })())
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name);
  await self.clients.claim()
 })())
});
self.addEventListener('fetch',event=>{
 const r=event.request;
 if(r.method!=='GET'||!r.url.startsWith(root))return;
 const path=r.url.slice(root.length).split('?')[0];
 const key=path===''||path==='index.html'?absolute('index.html'):r;
 event.respondWith(caches.open(cacheName).then(c=>c.match(key)).then(hit=>hit||fetch(r)))
});
