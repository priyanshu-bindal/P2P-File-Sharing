import { QrCode, Files, Send, ArrowLeftRight, Lock, Infinity as InfinityIcon, Smartphone } from 'lucide-react';

export const HOW_IT_WORKS_STEPS = [
  {
    step: 1,
    label: 'Step 1 — Connect',
    shortLabel: 'Connect',
    shortDescription: 'Code or QR',
    description: 'Enter a code or scan QR.',
    icon: QrCode,
  },
  {
    step: 2,
    label: 'Step 2 — Select',
    shortLabel: 'Select',
    shortDescription: 'Files or text',
    description: 'Choose files, photos or text.',
    icon: Files,
  },
  {
    step: 3,
    label: 'Step 3 — Share',
    shortLabel: 'Share',
    shortDescription: 'Send directly',
    description: 'Send directly to your device.',
    icon: Send,
  },
];

export const FEATURE_ITEMS = [
  {
    icon: ArrowLeftRight,
    title: 'Direct transfer',
    shortTitle: 'No cloud storage',
    description: 'No cloud storage.',
  },
  {
    icon: Lock,
    title: 'Private by design',
    shortTitle: 'Encrypted',
    description: 'Encrypted connections.',
  },
  {
    icon: InfinityIcon,
    title: 'Large files',
    shortTitle: 'No size cap',
    description: 'No artificial size caps.',
  },
  {
    icon: Smartphone,
    title: 'Any device',
    shortTitle: 'Cross-platform',
    description: 'Works across supported platforms.',
  },
];

export const FAQ_ITEMS = [
  {
    question: 'Are my files stored online?',
    answer:
      'Paired browsers exchange encrypted files. A TURN relay can forward the encrypted traffic. Files stay in browser memory.',
  },
  {
    question: 'Do I need the same Wi\u2011Fi network?',
    answer:
      'Devices do not always need the same Wi\u2011Fi, but connection success depends on browser and network conditions.',
  },
  {
    question: 'Is there a file size limit?',
    answer:
      'There is no artificial file size cap from the product itself, but practical performance depends on device and network limits.',
  },
  {
    question: 'Which devices are supported?',
    answer: 'SixDrop works on modern browsers across desktop and mobile devices.',
  },
];

export const HELP_PANEL_GUIDE = [
  {
    title: 'How to connect devices',
    description:
      'Enter the 6-character code from the other device, scan its QR code, or share your invite link to pair directly.',
  },
  {
    title: 'How to share files & text',
    description:
      'Drop files or tap Browse on the Files Transfer tab to send photos, videos, or documents. Switch to Text & Clipboard to send links or notes.',
  },
];

export const PRIVACY_INFO = [
  'Files and text travel between paired browsers over encrypted WebRTC data channels.',
  'The signaling service exchanges connection details. When a direct route is unavailable, a TURN relay can forward encrypted traffic.',
  'Transfers stay in browser memory and are cleared when you close the tab.',
];
