import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Sun, Moon } from 'lucide-react';
import { StippleBackground } from './components/StippleBackground';
import { Header } from './components/Header';
import { useTheme } from './hooks/useTheme';
import { reveal } from '@/lib/motion';
import { SITE_CODE, countLinks, countTab } from '@/lib/visits';
import { About } from './components/About';
const Research = lazy(() =>
  import('./components/Research').then((m) => ({ default: m.Research }))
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
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
    </div>
  );
}

// The tab state machine: states are the entries below, in order. Transitions:
// click, ArrowLeft/Right/Up/Down (wrapping), Home/End, and URL hash changes.
// The active tab is mirrored to the hash, so every state is deep-linkable.
// Adding a section = adding one entry here.
const TABS = [
  { value: 'about', label: 'About', Panel: About },
  { value: 'recent-activities', label: 'Recent Activities', Panel: RecentActivities },
  { value: 'research', label: 'Research', Panel: Research },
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

function App() {
  const [activeTab, setActiveTab] = useState<TabValue>(getTabFromHash);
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
      const nextTab = getTabFromHash();
      setActiveTab((current) => (current === nextTab ? current : nextTab));
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const nextHash = `#${activeTab}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
    countTab(activeTab, TABS.find((tab) => tab.value === activeTab)!.label);
  }, [activeTab]);

  useEffect(countLinks, []);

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

  return (
    <>
    <main className="min-h-screen w-full max-w-full overflow-x-hidden bg-background">
      <StippleBackground theme={theme} />
      <div className="container relative see-through px-4 py-12 mx-auto">
        <motion.div
          variants={reveal}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-12%' }}
          className="grid grid-cols-1 gap-6 lg:grid-cols-3"
        >
          <Header />
          <div className="space-y-6 lg:col-span-2">
            <div className="bg-card rounded-lg shadow-sm">
              <div className="border-b border-border">
                <div className="relative">
                  <div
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
                      className={`px-4 py-3 text-sm font-medium whitespace-nowrap focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary ${
                        activeTab === tab.value
                          ? 'border-b-2 border-primary text-primary'
                          : 'text-muted-foreground hover:text-foreground hover:border-muted'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                  <button
                    onClick={toggleTheme}
                    aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                    className="ml-auto px-3.5 py-3 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
                  >
                    {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  </button>
                  {canScrollRight && (
                    <div className="pointer-events-none absolute right-0 top-0 h-full w-8 bg-gradient-to-l from-background to-transparent" />
                  )}
                </div>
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
                    <Suspense fallback={<TabFallback />}>
                      <tab.Panel />
                    </Suspense>
                  )}
                </div>
              ))}
            </div>
            {SITE_CODE && (
              <p className="mt-4 text-center text-xs text-muted-foreground">
                Visits are counted without cookies, using <a href="https://www.goatcounter.com/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">GoatCounter</a>.
              </p>
            )}
          </div>
        </motion.div>
      </div>
    </main>
    <Suspense fallback={null}>
      <ChatbotWidget />
    </Suspense>
    </>
  );
}

export default App;
