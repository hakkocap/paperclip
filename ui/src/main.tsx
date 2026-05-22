import * as React from "react";
import { StrictMode, Component, type ReactNode } from "react";
import * as ReactDOM from "react-dom";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "@/lib/router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App } from "./App";
import { CompanyProvider, useCompany } from "./context/CompanyContext";
import { LiveUpdatesProvider } from "./context/LiveUpdatesProvider";
import { BreadcrumbProvider } from "./context/BreadcrumbContext";
import { PanelProvider } from "./context/PanelContext";
import { SidebarProvider } from "./context/SidebarContext";
import { DialogProvider } from "./context/DialogContext";
import { EditorAutocompleteProvider } from "./context/EditorAutocompleteContext";
import { ToastProvider } from "./context/ToastContext";
import { ThemeProvider } from "./context/ThemeContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import { initPluginBridge } from "./plugins/bridge-init";
import { PluginLauncherProvider } from "./plugins/launchers";
import "./i18n"; // i18n 초기화 (한글화)
import "@mdxeditor/editor/style.css";
import "./index.css";

// ===== 글로벌 에러 핸들러 (빈 화면 방지) =====
// Grok 기술자문 기반: silent crash를 캐치하여 콘솔에 로깅
window.onerror = (msg, src, line, col, error) => {
  console.error("[GlobalError]", { msg, src, line, col, stack: error?.stack || "(no stack)", toString: error?.toString() });
  return false;
};
window.addEventListener("unhandledrejection", (e) => {
  console.error("[UnhandledRejection]", { reason: e.reason, stack: e.reason?.stack });
});

// React Error Boundary — 렌더링 크래시를 잡아서 화면에 표시
class RootErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error: Error | null }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error) {
    console.error("[RootErrorBoundary] Caught:", error?.message || "(empty)", error?.stack || "(no stack)");
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, info: { componentStack?: string }) {
    console.error("[RootErrorBoundary] componentDidCatch:", error?.message || "(empty)", "stack:", info?.componentStack || "(none)");
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: "40px", fontFamily: "sans-serif", color: "#fff", background: "#18181b", minHeight: "100vh" }}>
          <h1 style={{ fontSize: "24px", marginBottom: "16px" }}>⚠️ Render Error</h1>
          <p style={{ marginBottom: "12px", color: "#ef4444" }}>
            {this.state.error?.message || "(empty error message — see console for details)"}
          </p>
          <pre style={{ fontSize: "12px", opacity: 0.7, whiteSpace: "pre-wrap", maxHeight: "400px", overflow: "auto" }}>
            {this.state.error?.stack || "No stack trace available"}
          </pre>
          <button
            onClick={() => window.location.reload()}
            style={{ marginTop: "20px", padding: "8px 24px", background: "#3b82f6", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer" }}
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
// =====

initPluginBridge(React, ReactDOM);

// Dev 모드에서는 ServiceWorker 미등록 (HMR/핫리로드 충돌 방지)
if ("serviceWorker" in navigator && !window.location.hostname.startsWith("dev.")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js");
  });
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: true,
    },
  },
});

function CompanyAwareBreadcrumbProvider({ children }: { children: React.ReactNode }) {
  const { selectedCompany } = useCompany();
  return <BreadcrumbProvider companyName={selectedCompany?.name ?? null}>{children}</BreadcrumbProvider>;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RootErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <BrowserRouter>
            <CompanyProvider>
              <EditorAutocompleteProvider>
                <ToastProvider>
                  <LiveUpdatesProvider>
                    <TooltipProvider>
                      <CompanyAwareBreadcrumbProvider>
                        <SidebarProvider>
                          <PanelProvider>
                            <PluginLauncherProvider>
                              <DialogProvider>
                                <App />
                              </DialogProvider>
                            </PluginLauncherProvider>
                          </PanelProvider>
                        </SidebarProvider>
                      </CompanyAwareBreadcrumbProvider>
                    </TooltipProvider>
                  </LiveUpdatesProvider>
                </ToastProvider>
              </EditorAutocompleteProvider>
            </CompanyProvider>
          </BrowserRouter>
        </ThemeProvider>
      </QueryClientProvider>
    </RootErrorBoundary>
  </StrictMode>
);
