import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="bg-amber-100 border-b border-amber-200 px-4 py-2 text-xs font-medium text-amber-950 flex items-center justify-center gap-2"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>오프라인 모드 — 기기에 저장된 배차 내역을 표시 중입니다.</span>
    </div>
  );
}
