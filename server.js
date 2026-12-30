// Pillow Fight Arena sunucusu - 3. sürüm: oyunu yayınlar ve oyuncuları eşleştirir
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/' || url === '/index.html') {
    return fs.readFile(path.join(__dirname, 'index.html'), (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(err ? 'index.html bulunamadı' : data);
    });
  }
  res.writeHead(404);
  res.end();
});

// eşleştirme: mod dolana kadar bekletir, sonra ilk oyuncuyu gizlice maç sahibi yapar
const queues = {};
const send = (ws, m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
const wss = new WebSocketServer({ server, maxPayload: 64 * 1024 });
wss.on('connection', (ws, req) => {
  const m = Number(new URL(req.url, 'http://x').searchParams.get('m'));
  const mode = [-1, 0, 2, 3].includes(m) ? m : 0;
  const need = mode === 2 ? 2 : mode === 3 ? 4 : 10;
  const q = queues[mode] || (queues[mode] = new Set());
  const update = () => q.forEach(p => send(p, { n: q.size, need }));
  ws.on('error', () => {});
  ws.on('close', () => q.delete(ws) && update());
  q.add(ws);
  update();
  if (q.size < need) return;
  const [host, ...others] = q;
  q.clear();
  // maç verisi sunucudan geçer: oyuncu -> maç sahibi {f}, maç sahibi -> oyuncu {t}
  others.forEach((p, i) => {
    p.on('message', d => host.readyState === 1 && host.send('{"f":' + (i + 1) + ',"d":' + d + '}'));
    p.on('close', () => send(host, { f: i + 1, x: 1 }));
  });
  host.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    const p = others[msg.t - 1];
    if (!p) return;
    if (msg.x) p.close();
    else send(p, { d: msg.d });
  });
  host.on('close', () => others.forEach(p => p.close()));
  send(host, { host: 1, need });
  others.forEach(p => send(p, { join: 1 }));
});
setInterval(() => wss.clients.forEach(c => c.ping()), 25000);

server.listen(process.env.PORT || 3000, () => console.log('Sunucu çalışıyor'));
