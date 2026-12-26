import { useState } from 'react';
import { Truck } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  error: string | null;
}

const HERO_IMAGE_PATH = '/src/assets/images/dispatch_hero_dump_trucks_1798147787396.jpg';

export function AuthGate({ onSignIn, signingIn, error }: AuthGateProps) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="min-h-screen bg-white grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left Brand / Form Column */}
      <div className="lg:col-span-5 flex flex-col justify-between px-8 py-10 sm:px-14 sm:py-14 bg-white">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Truck className="w-6 h-6 text-amber-700 shrink-0" aria-hidden="true" />
            <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              덤프배차노트
            </span>
          </div>
          <PWAInstallButton compact />
        </header>

        <main className="my-12 lg:my-0 max-w-sm w-full">
          <h1
            className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-[1.2] mb-5"
            style={{ textWrap: 'balance' }}
          >
            덤프 배차와 정산 내역을 한곳에서 관리하세요
          </h1>
          <p className="text-[15px] text-slate-600 leading-relaxed mb-8">
            날짜, 업체명, 현장명, 이름, 차량번호, 연락처, 금액을 기록하면
            본인 Google Drive에 저장되어 핸드폰과 PC에서 함께 조회·엑셀 다운로드할 수 있습니다.
          </p>

          {/* Official-style Sign in with Google Button */}
          <button
            type="button"
            onClick={() => void onSignIn()}
            disabled={signingIn}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-3 px-6 py-3 text-sm font-semibold text-[#1f1f1f] bg-white border border-[#747775] rounded-lg hover:bg-slate-50 active:bg-slate-100 disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
              <path fill="none" d="M0 0h48v48H0z" />
            </svg>
            {signingIn ? '연결 중...' : 'Sign in with Google'}
          </button>

          {error && (
            <p className="mt-4 text-sm text-red-700 leading-relaxed" role="alert">
              {error}
            </p>
          )}

          <dl className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-3 gap-4">
            <div>
              <dt className="text-xs text-slate-500 mb-1">데이터 저장</dt>
              <dd className="text-sm font-semibold text-slate-900">Google Drive</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 mb-1">기기 지원</dt>
              <dd className="text-sm font-semibold text-slate-900">핸드폰 · PC</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 mb-1">내보내기</dt>
              <dd className="text-sm font-semibold text-slate-900">Excel (.xlsx)</dd>
            </div>
          </dl>
        </main>

        <footer className="text-xs text-slate-500 leading-relaxed">
          동의하시면 이 앱이 생성한 배차 데이터 파일만 본인 Google Drive에 저장·동기화합니다.
        </footer>
      </div>

      {/* Right Full-Bleed Visual Column */}
      <div className="lg:col-span-7 relative min-h-[260px] lg:min-h-screen bg-slate-900 overflow-hidden">
        {!imageFailed ? (
          <img
            src={HERO_IMAGE_PATH}
            alt="골재 야드에 정렬된 덤프 트럭"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 flex items-center justify-center p-12">
            <div className="text-center text-slate-300">
              <Truck className="w-16 h-16 mx-auto mb-4 text-amber-600" aria-hidden="true" />
              <p className="text-lg font-semibold text-white">덤프배차노트</p>
              <p className="text-sm text-slate-400 mt-1">현장 배차 및 월말 정산 관리</p>
            </div>
          </div>
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent"
          aria-hidden="true"
        />
        <div className="absolute bottom-8 left-8 right-8 sm:bottom-12 sm:left-12 sm:right-12 text-white">
          <p className="text-sm text-slate-200 leading-relaxed max-w-lg">
            핸드폰 홈 화면에 설치하면 현장에서 앱처럼 바로 배차를 등록할 수 있고,
            PC에서도 같은 Google Drive 데이터를 즉시 확인해 엑셀로 정리할 수 있습니다.
          </p>
        </div>
      </div>
    </div>
  );
}
