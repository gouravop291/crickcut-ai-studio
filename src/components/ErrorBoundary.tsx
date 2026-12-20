import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Download, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
  onEmergencyExport?: () => void;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected rendering error.' };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('CrickCut AI ErrorBoundary:', error, info);
  }

  public render(): ReactNode {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="min-h-screen bg-[#090C12] text-slate-100 flex items-center justify-center p-5">
        <div className="max-w-md w-full rounded-2xl bg-[#111622] border border-rose-500/40 p-6 shadow-2xl space-y-4">
          <div className="flex items-center gap-3 text-rose-400">
            <AlertTriangle className="w-7 h-7 shrink-0" />
            <h1 className="text-lg font-bold">Studio Recovery Mode</h1>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            CrickCut AI caught an unexpected error so your browser tab doesn&apos;t crash. You can export your current
            edit plan JSON before reloading.
          </p>
          <div className="rounded-lg bg-black/40 border border-slate-800 p-3 text-xs font-mono text-rose-300 break-words">
            {this.state.message}
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            {this.props.onEmergencyExport && (
              <button
                onClick={this.props.onEmergencyExport}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm py-2.5 px-4 transition"
              >
                <Download className="w-4 h-4" />
                Export Current Plan JSON
              </button>
            )}
            <button
              onClick={() => window.location.reload()}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm py-2.5 px-4 transition"
            >
              <RotateCcw className="w-4 h-4" />
              Reload App
            </button>
          </div>
        </div>
      </div>
    );
  }
}
