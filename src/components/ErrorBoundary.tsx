import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { FIREBASE_CONSOLE_DATA_URL } from '../lib/firebase';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
  isPermissionError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
    isQuotaError: false,
    isPermissionError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    let message = error.message || '알 수 없는 오류가 발생했습니다.';
    let isQuotaError = false;
    let isPermissionError = false;

    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && typeof parsed.error === 'string') {
        message = parsed.error;
        if (parsed.error.toLowerCase().includes('quota exceeded')) {
          isQuotaError = true;
        }
        if (parsed.error.toLowerCase().includes('permission') || parsed.error.includes('PERMISSION_DENIED')) {
          isPermissionError = true;
        }
      }
    } catch {
      if (message.toLowerCase().includes('quota exceeded')) isQuotaError = true;
      if (message.toLowerCase().includes('permission')) isPermissionError = true;
    }

    return {
      hasError: true,
      message,
      isQuotaError,
      isPermissionError,
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught application error:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '', isQuotaError: false, isPermissionError: false });
    window.location.reload();
  };

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#f4f6f8] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8">
          <div className="flex items-center gap-3 mb-4 text-slate-900">
            <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0" />
            <h1 className="text-lg font-semibold">문제가 발생했습니다</h1>
          </div>

          {this.state.isQuotaError ? (
            <div className="space-y-3 text-sm text-slate-600 leading-relaxed mb-6">
              <p>
                오늘의 무료 데이터베이스 사용량 한도를 초과했습니다. 한도는 태평양 표준시 자정(한국 시간 오후 4~5시경)에 초기화됩니다.
              </p>
              <a
                href={FIREBASE_CONSOLE_DATA_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-amber-800 font-medium underline underline-offset-4 hover:text-amber-900"
              >
                Firebase 콘솔에서 사용량 확인하기
              </a>
            </div>
          ) : this.state.isPermissionError ? (
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              데이터 접근 권한이 없습니다. Google 계정으로 다시 로그인하거나 이메일 인증 상태를 확인해 주세요.
            </p>
          ) : (
            <p className="text-sm text-slate-600 leading-relaxed mb-6 break-words">
              {this.state.message}
            </p>
          )}

          <button
            type="button"
            onClick={this.handleReload}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
            페이지 새로고침
          </button>
        </div>
      </div>
    );
  }
}
