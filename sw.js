/* 离线管家 Service Worker —— 没网也能打开工作记录软件
 *
 * 做法：
 *  1. 装的时候，把 www 里的全部文件存进手机（下面 FILES 这张表）。
 *  2. 平时先用手机里存的那一份，所以没网照样开得起来。
 *     同时在后台悄悄问一次网上有没有新的，有就存下来，**下次打开**才换。
 *     绝不在员工拍照拍到一半时把页面刷掉。
 *  3. 只管本站自己的文件，别人家的网址一概不碰。
 *
 * 版本号只写在下面这一处。改了 www 里任何文件，就把它 +1。
 */
var VER = 'wr-3.6.6';
var CACHE = VER;

var FILES = [
  './',
  'index.html',
  'jszip.min.js',
  'manifest.json',
  'icon.png',
  'apple-touch-icon.png'
];

/* 装：把全部文件存进手机。
   故意不叫新版「马上上岗」—— 新版要等旧页面全关掉、下次打开才接手。 */
self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      // 一个文件下不来不该让整次安装失败，所以一个一个来
      return Promise.all(FILES.map(function (f) {
        return c.add(new Request(f, { cache: 'reload' }))['catch'](function () {});
      }));
    })
  );
});

/* 接手：把旧版本存的那几份清掉，只留当前版本。
   故意不去「接管已经开着的页面」—— 它们继续用旧的，不中途换。 */
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.map(function (k) {
        if (k !== CACHE && k.indexOf('wr-') === 0) return caches['delete'](k);
      }));
    })
  );
});

/* 取文件：先给手机里存的，同时在后台更新 */
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;                       // 只管读，不管写
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;        // 只缓存本站自己的文件

  e.respondWith(
    caches.open(CACHE).then(function (c) {
      return c.match(req).then(function (hit) {
        var net = fetch(req).then(function (res) {
          // 只存下来给「下次打开」用，不动这一次已经给出去的那一份
          if (res && res.status === 200 && res.type === 'basic') {
            c.put(req, res.clone())['catch'](function () {});
          }
          return res;
        })['catch'](function () {
          return hit || Response.error();                  // 没网：有存的就给存的
        });
        return hit || net;                                 // 有存的就先给存的
      });
    })
  );
});
