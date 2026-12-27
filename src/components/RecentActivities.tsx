import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MagnifyingGlassIcon, CaretLeftIcon, CaretRightIcon } from '@/components/icons';
import { Input } from './ui/input';
import { ActivityCard } from './ActivityCard';
import { Activity } from './types';
import { loadActivities } from '@/lib/content';
import { reveal } from '@/lib/motion';
import { useAsync } from '@/hooks/useAsync';
import { Skeleton } from './Skeleton';

const ITEMS_PER_PAGE = 5;

export function RecentActivities() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<Activity['type'][number] | 'all'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  // Which side the next cards come from: 1 right, -1 left, 0 when searching or filtering.
  const [side, setSide] = useState(0);
  const topRef = useRef<HTMLDivElement>(null);

  const loaded = useAsync(loadActivities);
  const status = loaded.status;

  const filteredActivities = useMemo(() => {
    if (loaded.status !== 'success') return [];
    return loaded.data
      .filter((activity) => {
        const matchesSearch = (
          activity.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          activity.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
          activity.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()))
        );
        const matchesType = selectedType === 'all' || activity.type.includes(selectedType);
        return matchesSearch && matchesType;
      })
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }, [loaded, searchQuery, selectedType]);

  const totalPages = Math.ceil(filteredActivities.length / ITEMS_PER_PAGE);
  const paginatedActivities = filteredActivities.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handlePageChange = (page: number) => {
    setSide(Math.sign(page - currentPage));
    setCurrentPage(page);
    topRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <motion.div
      ref={topRef}
      variants={reveal}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-12%' }}
      className="space-y-6"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-display tracking-tight leading-[1.05] text-[length:var(--step-h2)] text-foreground">Recent Activities</h2>
      </div>

      {status === 'loading' && <Skeleton label="Loading activities…" />}
      {status === 'error' && (
        <div className="p-4 rounded-md border border-dashed border-border text-sm text-muted-foreground">
          Unable to load activities. Please try again later.
        </div>
      )}
      <div className="space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row">
          <div className="flex-1">
            <div className="act-host relative">
              <MagnifyingGlassIcon className="act-look absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                type="text"
                placeholder="Search activities..."
                aria-label="Search activities"
                value={searchQuery}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  setSearchQuery(e.target.value);
                  setSide(0);
                  setCurrentPage(1); // Reset to first page on search
                }}
                className="pl-10"
              />
            </div>
          </div>
          <select
            aria-label="Filter by type"
            value={selectedType}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
              setSelectedType(e.target.value as Activity['type'][number] | 'all');
              setSide(0);
              setCurrentPage(1); // Reset to first page on filter change
            }}
            disabled={status !== 'success'}
            className="h-10 w-full sm:w-[200px] rounded-md border border-input bg-background text-foreground px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 [&>option]:bg-background [&>option]:text-foreground"
          >
            <option value="all">All Types</option>
            <option value="blog">Blog Posts</option>
            <option value="research">Research Updates</option>
            <option value="achievement">Achievements</option>
            <option value="photography">Photography</option>
          </select>
        </div>

        {status === 'success' && filteredActivities.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <p>No activities found. Try adjusting your search or filter.</p>
          </div>
        ) : status === 'success' ? (
          <>
            <div className="relative space-y-4 overflow-x-clip">
              <AnimatePresence mode="popLayout" custom={side}>
              {paginatedActivities.map((activity) => (
                <ActivityCard
                  key={`${activity.timestamp.toISOString()}-${activity.title}`}
                  activity={activity}
                  side={side}
                />
              ))}
              </AnimatePresence>
            </div>
            
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-6">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  aria-label="Previous page"
                  className="inline-flex items-center justify-center rounded-md p-3 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
                >
                  <CaretLeftIcon className="w-4 h-4" />
                </button>
                
                <div className="flex flex-wrap justify-center gap-2">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      aria-label={`Page ${page}`}
                      aria-current={currentPage === page ? 'page' : undefined}
                      onClick={() => handlePageChange(page)}
                      className={`inline-flex h-10 min-w-[2.5rem] items-center justify-center rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 ${
                        currentPage === page
                          ? 'bg-primary text-primary-foreground'
                          : 'hover:bg-accent hover:text-accent-foreground'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  aria-label="Next page"
                  className="inline-flex items-center justify-center rounded-md p-3 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
                >
                  <CaretRightIcon className="w-4 h-4" />
                </button>
              </div>
            )}
          </>
        ) : null}
      </div>
    </motion.div>
  );
}
