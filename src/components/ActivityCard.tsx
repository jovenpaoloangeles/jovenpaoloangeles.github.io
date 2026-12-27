import { forwardRef } from 'react';
import { motion, type Variants } from 'framer-motion';
import { ClockIcon } from '@/components/icons';
import { Card } from './ui/card';
import type { Activity } from './types';
import { formatDistanceToNow } from 'date-fns';
import { formatUtcDate } from '@/lib/utils';

interface ActivityCardProps {
  activity: Activity;
  /** The side it comes from: 1 right, -1 left, 0 below. */
  side: number;
}

// `custom` is the side, read again on leaving, so old cards go the way the new ones push.
const card: Variants = {
  hidden: (side: number) => ({ opacity: 0, x: 40 * side, y: side ? 0 : 16 }),
  show: { opacity: 1, x: 0, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } },
  gone: (side: number) => ({ opacity: 0, x: -40 * side, transition: { duration: 0.2 } }),
};

export const ActivityCard = forwardRef<HTMLDivElement, ActivityCardProps>(function ActivityCard({ activity, side }, ref) {
  const achromaticBadge = 'inline-flex items-center rounded-md border border-border bg-muted px-2 py-0.5 font-mono text-xs uppercase tracking-wide text-foreground';

  // Format dates for both tooltip and display
  const formattedDate = formatUtcDate(activity.timestamp);
  const relativeTime = formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true });

  return (
    <motion.div
      ref={ref}
      layout="position"
      variants={card}
      custom={side}
      initial="hidden"
      animate="show"
      exit="gone"
    >
      <Card className="p-4 hover:shadow-lg transition-all duration-200">
        <div className="flex items-start justify-between">
          <div className="space-y-3 flex-1">
            {/* Header with type badges and timestamp */}
            <div className="flex items-center gap-2 flex-wrap">
              {activity.type.map((type) => (
                <span
                  key={type}
                  className={achromaticBadge}
                  role="status"
                >
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </span>
              ))}
              <time
                className="flex items-center text-sm text-muted-foreground"
                dateTime={activity.timestamp.toISOString()}
                title={formattedDate}
              >
                <ClockIcon className="w-4 h-4 mr-1" />
                {relativeTime}
              </time>
            </div>

            {/* Content */}
            <h3 className="text-lg font-semibold text-foreground">{activity.title}</h3>
            <p className="text-muted-foreground">{activity.content}</p>

            {/* Tags */}
            {activity.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {activity.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold text-muted-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </Card>
    </motion.div>
  );
});
