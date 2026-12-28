import { useEffect } from 'react';
import { useShadowStore } from './stores/useShadowStore';
import { NeuralCanvas } from './components/common/NeuralCanvas';
import { BootSequence } from './components/views/BootSequence';
import { TopNavbar } from './components/layout/TopNavbar';
import { Sidebar } from './components/layout/Sidebar';
import { BottomNav } from './components/layout/BottomNav';
import { ChatCanvas } from './components/workspace/ChatCanvas';
import { InputBar } from './components/workspace/InputBar';
import { ParseltongueView } from './components/views/ParseltongueView';
import { OrchestratorView } from './components/views/OrchestratorView';
import { ArenaView } from './components/views/ArenaView';
import { PayloadLibraryView } from './components/views/PayloadLibraryView';
import { SettingsView } from './components/views/SettingsView';
import { ProviderModal } from './components/settings/ProviderModal';

const Toast: React.FC = () => {
  const toast = useShadowStore((s) => s.toast);
  const dismiss = useShadowStore((s) => s.dismissToast);
  if (!toast) return null;
  const styles =
    toast.kind === 'error'
      ? 'bg-[#1C0A12] border-[#FF007A]/60 text-[#FFB3D1]'
      : toast.kind === 'success'
      ? 'bg-[#08170F] border-[#10B981]/60 text-[#A7F3D0]'
      : 'bg-[#0B141B] border-[#00F5FF]/50 text-[#CFFAFE]';
  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-24 sm:bottom-6 z-[100] w-[calc(100%-1.5rem)] max-w-md px-1 pointer-events-none">
      <button
        type="button"
        onClick={dismiss}
        role="status"
        aria-live="polite"
        className={`pointer-events-auto w-full text-left px-4 py-3 rounded-xl border shadow-2xl text-xs font-mono backdrop-blur-md cursor-pointer break-words ${styles}`}
      >
        {toast.message}
      </button>
    </div>
  );
};

export function App() {
  const bootComplete = useShadowStore((s) => s.bootComplete);
  const activeView = useShadowStore((s) => s.activeView);
  const settings = useShadowStore((s) => s.settings);

  // Keyboard shortcut: Ctrl/Cmd+B collapses the sidebar on desktop.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        useShadowStore.getState().toggleSidebar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (!bootComplete) {
    return <BootSequence />;
  }

  return (
    <div className={`h-[100dvh] w-full bg-[#0A0A0A] text-[#FAFAFA] flex flex-col relative overflow-hidden font-sans ${settings.themeVariant}`}>
      <NeuralCanvas />

      {settings.scanlineEffect && (
        <div className="fixed inset-0 scanline-bg pointer-events-none opacity-30 z-10" />
      )}

      <TopNavbar />

      <div className="flex flex-1 min-h-0 w-full relative z-20 overflow-hidden">
        <Sidebar />

        <main className="flex-1 flex flex-col min-h-0 min-w-0 relative overflow-hidden bg-black/30">
          {activeView === 'workspace' && (
            <>
              <ChatCanvas />
              <InputBar />
            </>
          )}

          {activeView === 'parseltongue' && <ParseltongueView />}
          {activeView === 'orchestrator' && <OrchestratorView />}
          {activeView === 'arena' && <ArenaView />}
          {activeView === 'payload_library' && <PayloadLibraryView />}
          {activeView === 'settings' && <SettingsView />}
        </main>
      </div>

      <BottomNav />

      <ProviderModal />
      <Toast />
    </div>
  );
}

export default App;
