import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected error' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F8F5] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E2E6DF] rounded-xl p-8">
            <div className="flex items-center gap-3 text-red-700 mb-4">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-lg font-bold font-display">
                Đã xảy ra lỗi hệ thống / System Error
              </h1>
            </div>
            <p className="text-sm text-[#5A6B5C] mb-4 leading-relaxed">
              Không thể hoàn tất thao tác do lỗi truy cập dữ liệu hoặc kết nối. Vui lòng tải lại trang hoặc liên hệ Quản trị viên.
            </p>
            <pre className="text-xs font-mono-num bg-[#F7F8F5] border border-[#E2E6DF] rounded-lg p-3 overflow-x-auto text-[#172318] mb-6 max-h-40">
              {this.state.message}
            </pre>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#315C32] text-white text-sm font-medium rounded-lg hover:bg-[#244625] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Tải lại cổng quản trị / Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
