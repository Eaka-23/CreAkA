import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'เกิดข้อผิดพลาดที่ไม่คาดคิด',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white text-[#101010] flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-[#101010] p-8 space-y-4">
            <p className="font-mono text-xs text-[#FF4026]">SYSTEM NOTICE</p>
            <h1 className="font-display text-2xl font-bold tracking-tight">
              เกิดข้อผิดพลาดในการเชื่อมต่อหรือแสดงผล
            </h1>
            <p className="text-sm text-[#333333] break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-xs font-semibold bg-[#101010] text-white hover:bg-[#FF4026] transition-colors"
            >
              รีโหลดหน้าเว็บ
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
