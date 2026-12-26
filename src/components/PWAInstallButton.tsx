import { useState } from 'react';
import { Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        title="홈 화면에 앱 설치"
        aria-label="앱 설치"
        className={
          compact
            ? 'min-h-[38px] lg:min-h-[40px] w-9 lg:w-auto lg:px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0'
            : 'w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0'
        }
      >
        <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className={compact ? 'hidden lg:inline' : ''}>
          {compact ? '설치' : '홈 화면에 앱 설치'}
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 id="pwa-guide-title" className="text-base font-semibold text-slate-900">
                홈 화면에 앱 설치
              </h2>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="닫기"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="text-sm text-slate-600 leading-relaxed space-y-2">
                <p>iPhone · iPad Safari에서 다음 순서로 홈 화면에 추가할 수 있습니다.</p>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-800 pt-1">
                  <li>카카오톡·문자 안에서 열었다면 먼저 <strong>Safari로 열기</strong>를 누릅니다.</li>
                  <li>하단 메뉴의 <strong>공유(↑)</strong> 버튼을 누릅니다.</li>
                  <li><strong>홈 화면에 추가</strong>를 선택하고 우측 상단 <strong>추가</strong>를 누릅니다.</li>
                </ol>
                <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                  공유 링크로 추가한 홈 화면 앱도 업데이트 시 자동으로 최신 버전이 반영됩니다.
                </p>
              </div>
            ) : (
              <div className="text-sm text-slate-600 leading-relaxed space-y-2">
                <p>핸드폰과 PC 브라우저에서 앱으로 설치해 바로 실행할 수 있습니다.</p>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-800 pt-1">
                  <li>카카오톡·네이버·문자 안에서 열었다면 먼저 <strong>Chrome 등 외부 브라우저로 열기</strong>를 누릅니다.</li>
                  <li><strong>Android Chrome</strong>: 우측 상단 메뉴(⋮) → <strong>앱 설치</strong> 또는 <strong>홈 화면에 추가</strong></li>
                  <li><strong>PC Chrome / Edge</strong>: 주소창 오른쪽의 <strong>설치 아이콘</strong> 클릭</li>
                </ol>
                <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                  공유 링크에서 &ldquo;앱을 설치할 수 없습니다&rdquo;가 나오면 Chrome 메뉴의 <strong>홈 화면에 추가 → 바로가기 만들기</strong>를 선택해 주세요. 업데이트 시 같은 주소로 자동 반영됩니다.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[42px] rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
            >
              확인
            </button>
          </div>
        </div>
      )}
    </>
  );
}
