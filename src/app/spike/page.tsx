// R0 SPIKE (throwaway). Real-device test page for remote play; see docs/remote-play/PRD.md.
import type { Metadata } from 'next';
import SpikeApp from '@/spike/SpikeApp';

export const metadata: Metadata = {
  title: 'BackWords device test',
  robots: { index: false, follow: false },
};

export default function SpikePage() {
  return <SpikeApp />;
}
