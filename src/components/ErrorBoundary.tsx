import React from 'react';

interface ErrorBoundaryState {
  error: Error | null;
}

class ErrorBoundary extends React.Component<React.PropsWithChildren, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Application render error:', error, info);
  }

  render() {
    if (!this.state.error) {
      return this.props.children;
    }

    return (
      <div dir="rtl" className="min-h-screen flex items-center justify-center bg-gray-50 p-6 text-right">
        <div className="max-w-xl rounded-lg bg-white p-6 shadow">
          <h1 className="text-xl font-bold text-gray-900 mb-3">حدث خطأ أثناء تحميل النظام</h1>
          <p className="text-gray-700 mb-4">
            تم التقاط الخطأ بدل ظهور شاشة بيضاء. أعد تحميل الصفحة، ولو استمر الخطأ افتح أدوات المطور وشارك الرسالة.
          </p>
          <pre className="whitespace-pre-wrap rounded bg-gray-100 p-3 text-sm text-red-700">
            {this.state.error.message}
          </pre>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
