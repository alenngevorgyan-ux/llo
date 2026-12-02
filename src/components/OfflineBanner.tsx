import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="bg-[#FDF4E7] border-b border-[#E7C996] px-4 py-1.5 text-xs font-medium text-[#7C4A0E] flex items-center justify-center gap-2"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline mode — floor layout and waitlist changes remain saved locally.</span>
    </div>
  );
}
