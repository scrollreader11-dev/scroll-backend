// A free extra proxy server for ScrollHub Browse.
// It only passes encrypted bytes between a player's browser and a website (TLS runs in the browser),
// so it never sees what anyone does. Deploy this folder on any free host, then add its address
// (wss://your-service/) in ScrollHub's owner panel under Site > Proxy servers.
import { createServer } from 'node:http';
import { server as wisp } from '@mercuryworkshop/wisp-js/server';

const PORT = Number(process.env.PORT) || 8080;
// Don't let the relay reach private networks (cloud metadata, the host's own services).
wisp.options.allow_private_ips = false;
wisp.options.allow_loopback_ips = false;
wisp.options.allow_udp_streams = false;

const http = createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
  res.end('ScrollHub relay is running. Add this address in the owner panel with wss:// in front.\n');
});
http.on('upgrade', (req, socket, head) => wisp.routeRequest(req, socket, head));
http.listen(PORT, () => console.log('ScrollHub relay listening on ' + PORT));
