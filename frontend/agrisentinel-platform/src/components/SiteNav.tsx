import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AppMode } from '../types/agrisentinel';
import { smoothScrollToId } from '../utils/smoothScroll';

interface SiteNavProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  anyLiveConnected: boolean;
  backendReachable: boolean;
}

const NAV_LINKS = [
  { id: 'act-intro', label: 'Intro' },
  { id: 'act-mission', label: 'Mission' },
  { id: 'act-problem', label: 'Challenge' },
  { id: 'act-solution', label: 'How It Works' },
  { id: 'act-field', label: 'Field View' },
  { id: 'act-risk', label: 'Risk' },
  { id: 'act-voice', label: 'Voice Call' },
  { id: 'act-trust', label: 'Trust' },
  { id: 'act-finale', label: 'Summary' },
];

export const SiteNav: React.FC<SiteNavProps> = ({
  mode,
  onModeChange,
  anyLiveConnected,
  backendReachable,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [activeId, setActiveId] = useState('act-intro');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let rafId = 0;
    const updateNav = () => {
      rafId = 0;
      setScrolled(window.scrollY > 40);
      const anchorY = window.innerHeight * 0.42;
      let current = NAV_LINKS[0].id;
      for (let i = NAV_LINKS.length - 1; i >= 0; i--) {
        const el = document.getElementById(NAV_LINKS[i].id);
        if (el && el.getBoundingClientRect().top <= anchorY) {
          current = NAV_LINKS[i].id;
          break;
        }
      }
      setActiveId(current);
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateNav);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    updateNav();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const statusText = anyLiveConnected
    ? 'Field Live'
    : backendReachable
    ? 'Waiting for Field'
    : mode === 'demo'
    ? 'Preview'
    : 'Offline';

  const statusDotClass = anyLiveConnected
    ? 'bg-[#56b576]'
    : backendReachable
    ? 'bg-[#c89b3c]'
    : 'bg-[#f4efe6]/45';

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-300 ${
        scrolled
          ? 'bg-[#0e1410]/96 border-b border-[#f4efe6]/14'
          : 'bg-gradient-to-b from-[#0e1410]/72 to-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
        <a
          href="#act-intro"
          onClick={(e) => {
            e.preventDefault();
            smoothScrollToId('act-intro');
          }}
          className="flex shrink-0 items-center gap-2.5 text-[#f4efe6] transition-opacity hover:opacity-80"
        >
          <span className="h-2 w-2 rounded-full bg-[#c89b3c]" aria-hidden="true" />
          <span className="font-serif-editorial text-2xl tracking-wide">AgriSentinel</span>
        </a>

        {/* Quick-select links for every major slide */}
        <nav className="hidden items-center gap-5 xl:flex" aria-label="Slide quick select">
          {NAV_LINKS.map((link) => {
            const isActive = activeId === link.id;
            return (
              <a
                key={link.id}
                href={`#${link.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  smoothScrollToId(link.id);
                }}
                aria-current={isActive ? 'true' : undefined}
                className={`eyebrow relative py-1 text-[10px] transition-colors ${
                  isActive
                    ? 'text-[#e7c778]'
                    : 'text-[#f4efe6]/70 hover:text-[#f4efe6]'
                }`}
              >
                {link.label}
                <span
                  className={`absolute right-0 bottom-0 left-0 h-[1px] bg-[#c89b3c] transition-transform duration-300 ${
                    isActive ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </a>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2.5">
          {/* Truthful connectivity pill — NEVER green unless a physical device is actively sending */}
          <a
            href="#act-field"
            onClick={(e) => {
              e.preventDefault();
              smoothScrollToId('act-field');
            }}
            className="hidden items-center gap-2 border border-[#f4efe6]/18 bg-[#0e1410]/70 px-3 py-1.5 text-[10px] text-[#f4efe6]/90 transition-colors hover:border-[#c89b3c]/70 sm:flex"
            title="View field connectivity status"
          >
            <span className={`h-1.5 w-1.5 rounded-full ${statusDotClass}`} />
            <span className="eyebrow text-[10px]">{statusText}</span>
          </a>

          <button
            type="button"
            onClick={() => onModeChange(mode === 'live' ? 'demo' : 'live')}
            className="eyebrow hidden border border-[#f4efe6]/18 px-2.5 py-1.5 text-[10px] text-[#f4efe6]/75 transition-colors hover:border-[#f4efe6]/45 hover:text-[#f4efe6] md:block"
          >
            {mode === 'live' ? 'Live' : 'Demo'}
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="flex h-9 w-9 items-center justify-center border border-[#f4efe6]/20 text-[#f4efe6] xl:hidden"
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-b border-[#f4efe6]/15 bg-[#0e1410]/98 px-6 py-6 xl:hidden">
          <div className="mb-4 flex items-center justify-between border-b border-[#f4efe6]/10 pb-3">
            <span className="eyebrow flex items-center gap-2 text-[10px] text-[#f4efe6]/85">
              <span className={`h-2 w-2 rounded-full ${statusDotClass}`} />
              {statusText}
            </span>
            <button
              type="button"
              onClick={() => onModeChange(mode === 'live' ? 'demo' : 'live')}
              className="eyebrow border border-[#f4efe6]/25 px-3 py-1 text-[10px] text-[#e7c778]"
            >
              Switch to {mode === 'live' ? 'Demo' : 'Live'}
            </button>
          </div>
          <nav className="grid grid-cols-2 gap-x-4 gap-y-2">
            {NAV_LINKS.map((link) => {
              const isActive = activeId === link.id;
              return (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    setMenuOpen(false);
                    smoothScrollToId(link.id);
                  }}
                  className={`eyebrow py-2 text-[11px] ${
                    isActive ? 'text-[#e7c778]' : 'text-[#f4efe6]/80 hover:text-[#e7c778]'
                  }`}
                >
                  {isActive ? `· ${link.label}` : link.label}
                </a>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
};
