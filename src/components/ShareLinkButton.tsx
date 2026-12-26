import { useEffect, useState } from 'react';
import { Check, Link2, Share2, X } from 'lucide-react';

interface ShareLinkButtonProps {
  compact?: boolean;
  onToast: (message: string) => void;
}

export function getAppShareUrl(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}/`;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ShareLinkButton({ compact = false, onToast }: ShareLinkButtonProps) {
  const [copied, setCopied] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [shareUrl, setShareUrl] = useState('');

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopyLink = async () => {
    const url = getAppShareUrl();
    setShareUrl(url);
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopied(true);
      onToast('공유 링크가 복사되었습니다. 업데이트 내용도 같은 주소로 자동 반영됩니다.');
    } else {
      setShowModal(true);
    }
  };

  const handleNativeShare = async () => {
    const url = getAppShareUrl();
    if (navigator.share) {
      try {
        await navigator.share({
          title: '덤프배차노트',
          text: '덤프배차노트 최신 앱 링크입니다. Google Drive로 PC와 핸드폰에서 함께 사용할 수 있습니다.',
          url,
        });
        return;
      } catch {
        // User cancelled or share failed; fall back to copy
      }
    }
    await handleCopyLink();
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={() => void handleCopyLink()}
          title="공유 링크 생성 및 복사"
          aria-label="공유 링크 복사"
          className="min-h-[38px] lg:min-h-[40px] w-9 lg:w-auto lg:px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          {copied ? (
            <Check className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
          ) : (
            <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span className="hidden lg:inline">{copied ? '복사됨' : '링크 복사'}</span>
        </button>
      ) : (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
            ) : (
              <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{copied ? '링크 복사됨' : '공유 링크 복사'}</span>
          </button>
          {canNativeShare && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              title="앱 공유하기"
              aria-label="앱 공유하기"
              className="min-h-[38px] w-10 inline-flex items-center justify-center text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-link-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModal(false);
          }}
        >
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 id="share-link-title" className="text-base font-semibold text-slate-900">
                공유 링크
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="닫기"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed mb-3">
              아래 링크를 길게 눌러 복사해 주세요. 앱이 업데이트되어도 같은 주소로 최신 버전이 자동 반영됩니다.
            </p>
            <input
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full min-h-[40px] px-3 py-2 text-xs font-mono text-slate-900 bg-slate-50 border border-slate-300 rounded-lg"
            />
            <div className="mt-4 flex items-center gap-2">
              {canNativeShare && (
                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                  공유하기
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="flex-1 min-h-[40px] rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
