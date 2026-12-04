import { createHmac, randomUUID } from 'node:crypto';

// coturn TURN REST authentication. Only the expiring credentials leave this function.
export default function iceServers(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end();
  }
  if (req.headers.origin !== `https://${req.headers.host}`) return res.status(403).end();

  const secret = process.env.TURN_SHARED_SECRET;
  const urls = (process.env.TURN_URLS || '').split(',').map((url) => url.trim());
  const relayUrl = /^turns?:(?:[\w.-]+|\[[\da-f:]+\])(?::\d{1,5})?(?:\?transport=(?:udp|tcp))?$/i;
  if (!secret || !urls.every((url) => relayUrl.test(url))) {
    return res.status(503).json({ error: 'TURN relay is not configured.' });
  }

  const ttl = 3600;
  const username = `${Math.floor(Date.now() / 1000) + ttl}:${randomUUID()}`;
  const credential = createHmac('sha1', secret).update(username).digest('base64');
  return res.status(200).json({ ttl, iceServers: [{ urls, username, credential }] });
}
