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
    A[Browser A] <-->|Signaling| S[PeerJS Cloud]
    B[Browser B] <-->|Signaling| S
    A <-->|Files and text over WebRTC| B
```

PeerJS Cloud helps browsers find each other and establish a WebRTC connection. Files and text travel over encrypted WebRTC data channels. Files are sent in chunks and reassembled in the receiving browser’s memory, so large transfers depend on available memory.

PeerJS exchanges SDP offers, answers and ICE candidates over secure signaling. SixDrop uses the ICE servers supplied by PeerJS by default. When direct routes are blocked, pairing requires a reachable TURN relay. The relay forwards encrypted WebRTC traffic.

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

Open the URL printed by Vite in two browser tabs to try a transfer locally. Pairing still uses the hosted PeerJS signaling service.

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
