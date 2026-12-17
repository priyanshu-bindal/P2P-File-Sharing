# SixDrop

**Drop anything. Share anywhere.**

SixDrop is a browser app for sending files, links, notes, and code snippets over peer-to-peer connections. Pair devices with a six-character code, an invite link, or a QR code.

[Open SixDrop](https://sixdrop.vercel.app/)

## How to share

1. Open SixDrop on both devices and keep both tabs open during the transfer.
2. Enter the other device’s share code and select **Connect Now**. You can also open its invite link or scan its QR code to connect automatically.
3. In **Files Transfer**, drop files into the drop zone or browse for them. The receiving device can select **Download** when the transfer finishes.
4. In **Text & Clipboard**, type or paste what you want to share and select **Send Text**. The receiver can copy it to their clipboard.

You can connect several devices. Files and text you send go to all peers connected to your tab. File transfers show progress, speed, and estimated time remaining.

## How it works

```mermaid
flowchart LR
    A[Browser A] <-->|Signaling| S[SixDrop signaling]
    B[Browser B] <-->|Signaling| S
    A <-->|Files and text over WebRTC| B
```

SixDrop checks the six-digit code on its signaling socket before creating a WebRTC connection. Files and text travel over encrypted WebRTC data channels. Files are sent in chunks and reassembled in the receiving browser’s memory, so large transfers depend on available memory.

### Deploying signaling

Run `npm ci` and `npm run signal` on one persistent Node host with WebSocket support. It listens on `PORT` (default 9000). Terminate TLS at a reverse proxy and forward WebSocket upgrades for `/signal/peerjs`, including the query string. Avoid logging query strings. Set `VITE_SIGNAL_URL` to the public HTTPS origin of that host before building the frontend, or proxy that path on the frontend origin. A static Vercel deployment alone cannot run this service. Both devices need this release and the same signaling host.

The server limits each socket source IP to 30 checks and 60 registrations per minute. Behind a proxy, enable `TRUST_SIGNAL_PROXY=true` only if the origin accepts traffic solely from that proxy and it overwrites `X-Real-IP` with the client address. Live sessions, request limits and five-minute records of retired and disconnected codes exist in memory on one process. Restarting it clears those records. The client waits up to 4.5 seconds for validation and 16 seconds for initial negotiation.

PeerJS exchanges SDP offers, answers and ICE candidates over secure signaling. SixDrop uses the ICE servers supplied by PeerJS by default. When direct routes are blocked, pairing requires a reachable TURN relay. The relay forwards encrypted WebRTC traffic.

### Recovery and transfer integrity

Keep both tabs open and use the same release on each device. Each tab retains its session ID, queued files and verified receive offsets in memory. A reload, browser eviction or closing the tab loses that state. SixDrop never reloads automatically.

The browser selects a candidate pair using ICE. The second replacement offer tries relay-only transport when TURN is configured. Signaling retries leave healthy channels alone. SixDrop attempts an ICE restart over a usable channel after a brief interruption. If PeerJS has already closed it, the paired tabs negotiate a replacement instead. After five automatic retries, use Reconnect.

Files use ordered chunks and SHA-256 checkpoints every 512 KiB or 64 KiB on slow connections. The receiver discards unverified fragments when the sender requests its resume offset. Delivery requires a final acknowledgment from every recipient. Debug messages tagged `[SixDrop]` contain failure categories only.

### Private TURN relay on Vercel

For a deployment with its own coturn relay, configure these environment variables and rebuild.

| Variable | Value |
| --- | --- |
| `VITE_TURN_ENABLED` | `true` enables the same-origin credential endpoint. |
| `TURN_URLS` | Server-side comma-separated relay URLs, for example `turn:relay.example.org:3478?transport=udp,turns:relay.example.org:443?transport=tcp`. Supply transports and ports your relay actually serves. |
| `TURN_SHARED_SECRET` | Server-side secret matching coturn's `static-auth-secret` with `use-auth-secret` enabled. |

The Vercel function at `/api/ice-servers` issues one-hour credentials over HTTPS. Browsers refresh them for future pairings without replacing open connections. Keep the shared secret out of client variables and source control. For a public deployment, rate-limit this endpoint at the edge and set relay allocation and bandwidth quotas. Plain Vite serves the frontend only. Leave the flag unset there or serve the function on the same origin.

SixDrop uses React, Vite, Tailwind CSS, and PeerJS. The web app is hosted on Vercel.

## Local development

Use Node.js 20.19 or later in the 20.x series, or Node.js 22.12 or later.

```bash
npm ci
npm run dev
```

Open the URL printed by Vite in two browser tabs to try a transfer locally. Development and preview servers include local signaling by default.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the code-validation and TURN credential tests. |
| `npm run lint` | Check the code with Oxlint. |
| `npm run build` | Build the production site into `dist/`. |
| `npm run preview` | Serve the production build locally. |

## Roadmap

- [ ] Improve accessibility and keyboard navigation
- [ ] Add an installable PWA experience

## Feedback

Report bugs and suggest improvements in [GitHub Issues](https://github.com/priyanshu-bindal/P2P-File-Sharing/issues).
