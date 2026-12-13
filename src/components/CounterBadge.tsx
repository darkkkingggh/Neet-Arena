import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { ProgressCounter } from '../types';

interface CounterBadgeProps {
  counter: ProgressCounter;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Renders attempted/total everywhere in the app (Section 4):
 * - Both digits turn emerald green + check badge ONLY when attempted === total (and total > 0).
 * - Otherwise neutral ink so completion pops immediately.
 */
export const CounterBadge: React.FC<CounterBadgeProps> = ({
  counter,
  size = 'md',
}) => {
  const sizeClass =
    size === 'lg'
      ? 'text-2xl'
      : size === 'sm'
        ? 'text-base'
        : 'text-xl';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-scoreboard font-bold leading-none whitespace-nowrap shrink-0 ${sizeClass} ${
        counter.isComplete
          ? 'text-emerald-600 dark:text-emerald-400'
          : 'text-slate-900 dark:text-slate-100'
      }`}
      aria-label={`${counter.attempted} of ${counter.total} attempted${counter.isComplete ? ', completed' : ''}`}
    >
      <span>{counter.attempted}</span>
      <span
        className={
          counter.isComplete
            ? 'text-emerald-500/80 dark:text-emerald-400/80'
            : 'text-slate-400 dark:text-slate-500'
        }
      >
        /
      </span>
      <span
        className={
          counter.isComplete
            ? 'text-emerald-600 dark:text-emerald-400'
            : 'text-slate-500 dark:text-slate-400'
        }
      >
        {counter.total}
      </span>
      {counter.isComplete && (
        <CheckCircle2
          className={size === 'lg' ? 'w-5 h-5' : 'w-4 h-4'}
          aria-hidden="true"
        />
      )}
    </span>
  );
};
