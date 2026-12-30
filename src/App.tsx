import React, { Suspense, useEffect, useState } from 'react';
import { soundEngine } from './utils/soundEngine';
import { parseInitialViewFromSearch, type AppView } from './utils/portfolioLogic';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { GigiMascot } from './components/mascot/GigiMascot';
import { RoomCanvas } from './components/room/RoomCanvas';
import { ErrorBoundary } from './components/common/ErrorBoundary';

// Lazy load secondary portals and full portfolio with automatic retry on transient fetch failures
const LaptopPortal = lazyWithRetry(
  () => import('./components/interactions/LaptopPortal').then((m) => ({ default: m.LaptopPortal })),
  'LaptopPortal'
);
const AsciiPortrait = lazyWithRetry(
  () =>
    import('./components/interactions/AsciiPortrait').then((m) => ({ default: m.AsciiPortrait })),
  'AsciiPortrait'
);
const KeyboardPortal = lazyWithRetry(
  () =>
    import('./components/interactions/KeyboardPortal').then((m) => ({ default: m.KeyboardPortal })),
  'KeyboardPortal'
);
const PortfolioView = lazyWithRetry(
  () => import('./components/portfolio/PortfolioView').then((m) => ({ default: m.PortfolioView })),
  'PortfolioView'
);
const GuestbookView = lazyWithRetry(
  () => import('./components/guestbook/GuestbookView').then((m) => ({ default: m.GuestbookView })),
  'GuestbookView'
);
const AdminModerationView = lazyWithRetry(
  () =>
    import('./components/guestbook/AdminModerationView').then((m) => ({
      default: m.AdminModerationView,
    })),
  'AdminModerationView'
);

function SceneLoader() {
  return (
    <div className="min-h-[100dvh] w-full bg-[#F7EFE5] flex flex-col items-center justify-center gap-3 text-center px-4">
      <div className="w-10 h-10 rounded-full border-2 border-[#E8BFC5] border-t-[#344E41] animate-spin" />
      <p className="text-sm font-semibold text-[#49372D]">Loading K. Geetha Reddy&apos;s Portfolio...</p>
    </div>
  );
}

export default function App() {
  const [view, setView] = useState<AppView>(() =>
    typeof window !== 'undefined' ? parseInitialViewFromSearch(window.location.search) : 'ROOM'
  );
  const [isMuted, setIsMuted] = useState<boolean>(() => soundEngine.isMuted());

  const navigateView = (nextView: AppView) => {
    setView(nextView);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (nextView === 'ROOM') {
        url.searchParams.delete('view');
        url.searchParams.delete('autostart');
      } else {
        url.searchParams.set('view', nextView);
      }
      window.history.pushState({ view: nextView }, '', url.toString());
    }
  };

  useEffect(() => {
    document.body.setAttribute('data-view', view);
  }, [view]);

  useEffect(() => {
    const onPopState = () => {
      setView(parseInitialViewFromSearch(window.location.search));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleToggleMute = () => {
    const nextMuted = soundEngine.toggleMute();
    setIsMuted(nextMuted);
  };

  return (
    <div className="min-h-screen w-full relative">
      <ErrorBoundary onReset={() => navigateView('ROOM')}>
        <Suspense fallback={<SceneLoader />}>
          {view === 'ROOM' && (
            <RoomCanvas
              onOpenMonitor={() => navigateView('LAPTOP_IMAGE_DESKTOP')}
              onOpenPerson={() => navigateView('ASCII_OPEN')}
              onOpenKeyboard={() => navigateView('KEYBOARD_OPEN')}
              onOpenDiary={() => navigateView('GUESTBOOK_OPEN')}
              onOpenPortfolio={() => navigateView('PORTFOLIO_OPEN')}
              isMuted={isMuted}
              onToggleMute={handleToggleMute}
            />
          )}

          {view === 'LAPTOP_IMAGE_DESKTOP' && (
            <LaptopPortal
              onBackToRoom={() => navigateView('ROOM')}
              onOpenPortfolio={() => navigateView('PORTFOLIO_OPEN')}
              onOpenKeyboard={() => navigateView('KEYBOARD_OPEN')}
            />
          )}

          {view === 'ASCII_OPEN' && (
            <AsciiPortrait
              onBackToRoom={() => navigateView('ROOM')}
              isMuted={isMuted}
              onToggleMute={handleToggleMute}
            />
          )}

          {view === 'KEYBOARD_OPEN' && (
            <KeyboardPortal onBackToRoom={() => navigateView('ROOM')} />
          )}

          {view === 'PORTFOLIO_OPEN' && (
            <PortfolioView
              onBackToRoom={() => navigateView('ROOM')}
              onBackToLaptop={() => navigateView('LAPTOP_IMAGE_DESKTOP')}
              isMuted={isMuted}
              onToggleMute={handleToggleMute}
            />
          )}

          {view === 'GUESTBOOK_OPEN' && (
            <GuestbookView
              onBackToRoom={() => navigateView('ROOM')}
              onOpenModeration={() => navigateView('GUESTBOOK_ADMIN')}
            />
          )}

          {view === 'GUESTBOOK_ADMIN' && (
            <AdminModerationView
              onBackToDiary={() => navigateView('GUESTBOOK_OPEN')}
              onBackToRoom={() => navigateView('ROOM')}
            />
          )}
        </Suspense>
      </ErrorBoundary>

      <GigiMascot />
    </div>
  );
}
