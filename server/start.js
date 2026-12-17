import { createServer } from 'node:http';
import { attachSignaling } from './signaling.js';

const server = createServer((_, res) => res.writeHead(404).end());
attachSignaling(server);
server.listen(Number(process.env.PORT || 9000));
