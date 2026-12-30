// Pillow Fight Arena sunucusu - 1. sürüm: oyunu yayınlar, sunucu listesi ve oyuncu sayısı tutar
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const MAX = 10;
const rooms = [1, 2, 3, 4].map(id => ({ id, players: new Set() }));
const list = () => rooms.map(r => ({ id: r.id, count: r.players.size, max: MAX }));

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/servers') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    return res.end(JSON.stringify(list()));
  }
  if (url === '/' || url === '/index.html') {
    return fs.readFile(path.join(__dirname, 'index.html'), (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(err ? 'index.html bulunamadı' : data);
    });
  }
  res.writeHead(404);
  res.end();
});

const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });
wss.on('connection', (ws, req) => {
  const id = Number(new URL(req.url, 'http://x').searchParams.get('s'));
  const room = rooms.find(r => r.id === id);
  if (!room || room.players.size >= MAX) return ws.close(1008, 'dolu');
  room.players.add(ws);
  const send = msg => room.players.forEach(p => p !== ws && p.readyState === 1 && p.send(msg));
  ws.on('message', data => send(data.toString()));
  ws.on('error', () => {});
  ws.on('close', () => room.players.delete(ws));
});

server.listen(process.env.PORT || 3000, () => console.log('Sunucu çalışıyor'));
