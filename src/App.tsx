import { lazy, Suspense, useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { motion, MotionConfig } from 'framer-motion';
import { SunIcon, MoonIcon } from '@/components/icons';
import { StippleBackground } from './components/StippleBackground';
import { Background, Header } from './components/Header';
import { useTheme } from './hooks/useTheme';
import { LogoLoader } from './components/LogoLoader';
import { EASE, reducedMotion, reveal } from '@/lib/motion';
import { About } from './components/About';
const Research = lazy(() =>
  import('./components/Research').then((m) => ({ default: m.Research }))
);
const Experience = lazy(() =>
  import('./components/Experience').then((m) => ({ default: m.Experience }))
);
const TechStack = lazy(() =>
  import('./components/TechStack').then((m) => ({ default: m.TechStack }))
);
const CreativeCoding = lazy(() =>
  import('./components/CreativeCoding').then((m) => ({
    default: m.CreativeCoding,
  }))
);
const Projects = lazy(() =>
  import('./components/Projects').then((m) => ({ default: m.Projects }))
);
const Photography = lazy(() =>
  import('./components/Photography').then((m) => ({
    default: m.Photography,
  }))
);
const Awards = lazy(() =>
  import('./components/Awards').then((m) => ({ default: m.Awards }))
);
const RecentActivities = lazy(() =>
  import('./components/RecentActivities').then((m) => ({
    default: m.RecentActivities,
  }))
);

const ChatbotWidget = lazy(() =>
  import('./components/ChatbotWidget').then((m) => ({
    default: m.ChatbotWidget,
  }))
);

function TabFallback() {
  // Full height, so a link from the chat can scroll the tab to the top while it loads.
  return (
    <div className="flex min-h-screen items-start justify-center py-12">
      <LogoLoader />
    </div>
  );
}

// The tab state machine: states are the entries below, in order. Transitions:
// click, ArrowLeft/Right/Up/Down (wrapping), Home/End, and URL hash changes.
// The active tab is mirrored to the hash, so every state is deep-linkable.
// Adding a section = adding one entry here.
const TABS = [
  { value: 'about', label: 'About', Panel: About },
  { value: 'experience', label: 'Experience', Panel: Experience },
  { value: 'research', label: 'Research', Panel: Research },
  // Short, so all nine tabs fit on a wide screen.
  { value: 'recent-activities', label: 'Activities', Panel: RecentActivities },
  { value: 'tech-stack', label: 'Tech Stack', Panel: TechStack },
  { value: 'projects', label: 'Projects', Panel: Projects },
  { value: 'creative-coding', label: 'Creative Coding', Panel: CreativeCoding },
  { value: 'photography', label: 'Photography', Panel: Photography },
  { value: 'awards', label: 'Awards', Panel: Awards },
] as const;

type TabValue = (typeof TABS)[number]['value'];
const DEFAULT_TAB: TabValue = 'about';

const isTab = (v: string): v is TabValue => TABS.some((tab) => tab.value === v);

const getTabFromHash = (): TabValue => {
  if (typeof window === 'undefined') {
    return DEFAULT_TAB;
  }

  const hash = window.location.hash.replace('#', '');
  return isTab(hash) ? hash : DEFAULT_TAB;
};

/** The open tab, and which side it lies on from the last one: 1 right, -1 left, 0 on arrival. */
type Place = { tab: TabValue; side: -1 | 0 | 1 };
const indexOfTab = (value: TabValue) => TABS.findIndex((tab) => tab.value === value);

function App() {
  const [{ tab: activeTab, side }, setPlace] = useState<Place>(() => ({ tab: getTabFromHash(), side: 0 }));
  const setActiveTab = useCallback((tab: TabValue) => {
    setPlace((now) => (now.tab === tab ? now : { tab, side: indexOfTab(tab) > indexOfTab(now.tab) ? 1 : -1 }));
  }, []);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const tabListRef = useRef<HTMLDivElement>(null);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const { theme, toggleTheme } = useTheme();

  const checkScrollOverflow = useCallback(() => {
    const el = tabListRef.current;
    if (!el) return;
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }, []);

  useEffect(() => {
    const el = tabListRef.current;
    if (!el) return;
    checkScrollOverflow();
    el.addEventListener('scroll', checkScrollOverflow, { passive: true });
    window.addEventListener('resize', checkScrollOverflow);
    return () => {
      el.removeEventListener('scroll', checkScrollOverflow);
      window.removeEventListener('resize', checkScrollOverflow);
    };
  }, [checkScrollOverflow]);

  useEffect(() => {
    const handleHashChange = () => {
      setActiveTab(getTabFromHash());
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [setActiveTab]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const nextHash = `#${activeTab}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
  }, [activeTab]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (!target.closest('[role="tab"]')) {
      return; // theme toggle & other non-tab children keep their keys
    }
    const currentIndex = TABS.findIndex((tab) => tab.value === activeTab);
    if (currentIndex === -1) {
      return;
    }

    let nextIndex = currentIndex;
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        nextIndex = (currentIndex + 1) % TABS.length;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = TABS.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.value);
    tabRefs.current[nextTab.value]?.focus();
  };

  const handleTabClick = (value: TabValue) => {
    setActiveTab(value);
    tabRefs.current[value]?.focus();
  };

  // The new theme opens as a circle from the button. Browsers without view transitions just switch.
  const switchTheme = (event: MouseEvent<HTMLButtonElement>) => {
    if (!document.startViewTransition || reducedMotion()) return toggleTheme();
    const box = event.currentTarget.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const reach = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const root = document.documentElement;
    root.classList.add('theme-wipe');
    const change = document.startViewTransition(() => flushSync(toggleTheme));
    change.ready.then(() => root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
      { duration: 450, easing: EASE, pseudoElement: '::view-transition-new(root)' },
    )).catch(() => {}); // skipped, for example by a second press
    change.finished.finally(() => root.classList.remove('theme-wipe'));
  };

  return (
    <MotionConfig reducedMotion="user">
    <main className="min-h-screen w-full max-w-full overflow-x-hidden bg-background">
      <StippleBackground theme={theme} tab={activeTab} />
      <div className="container relative see-through px-4 py-12 mx-auto">
        <motion.div
          variants={reveal}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-12%' }}
          className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:grid-rows-[auto_1fr]"
        >
          <Header />
          <div className="min-w-0 space-y-6 lg:col-span-2 lg:row-span-2">
            <div className="bg-card rounded-lg shadow-sm">
              <div className="border-b border-border">
                <div className="relative">
                  <motion.div
                    layoutScroll
                    ref={tabListRef}
                    className="flex overflow-x-auto scrollbar-none"
                    role="tablist"
                    aria-label="Main sections"
                    onKeyDown={handleKeyDown}
                  >
                  {TABS.map((tab) => (
                    <button
                      key={tab.value}
                      ref={(node) => {
                        tabRefs.current[tab.value] = node;
                      }}
                      id={`tab-${tab.value}`}
                      role="tab"
                      aria-selected={activeTab === tab.value}
                      aria-controls={`panel-${tab.value}`}
                      tabIndex={activeTab === tab.value ? 0 : -1}
                      onClick={() => handleTabClick(tab.value)}
                      className={`relative px-3.5 py-3 text-sm font-medium whitespace-nowrap focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary ${
                        activeTab === tab.value
                          ? 'text-primary'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {tab.label}
                      {activeTab === tab.value && (
                        <motion.span layoutId="tab-line" transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" />
                      )}
                    </button>
                  ))}
                  <button
                    onClick={switchTheme}
                    aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                    className="ml-auto px-3.5 py-3 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
                  >
                    {theme === 'dark' ? <SunIcon className="act-spin w-4 h-4" /> : <MoonIcon className="act-shake w-4 h-4" />}
                  </button>
                  {canScrollRight && (
                    <div className="pointer-events-none absolute right-0 top-0 h-full w-8 bg-gradient-to-l from-background to-transparent" />
                  )}
                </motion.div>
              </div>
              </div>
              {TABS.map((tab) => (
                <div
                  key={tab.value}
                  id={`panel-${tab.value}`}
                  role="tabpanel"
                  aria-labelledby={`tab-${tab.value}`}
                  tabIndex={activeTab === tab.value ? 0 : -1}
                  hidden={activeTab !== tab.value}
                  className="p-6"
                >
                  {activeTab === tab.value && (
                    <motion.div initial={side !== 0 && { opacity: 0, x: 24 * side }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
                      <Suspense fallback={<TabFallback />}>
                        <tab.Panel />
                      </Suspense>
                    </motion.div>
                  )}
                </div>
              ))}
            </div>
          </div>
          <Background />
        </motion.div>
      </div>
    </main>
    <Suspense fallback={null}>
      <ChatbotWidget />
    </Suspense>
    </MotionConfig>
  );
}

export default App;
