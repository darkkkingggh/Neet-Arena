import React from 'react';
import { Check } from 'lucide-react';
import { ProgressCounter } from '../types';

interface CounterBadgeProps {
  counter: ProgressCounter;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Renders attempted/total everywhere in the app:
 * - Turns luminous emerald + check mark ONLY when attempted === total (and total > 0).
 * - Uses crisp IBM Plex Mono tabular numerals.
 */
export const CounterBadge: React.FC<CounterBadgeProps> = ({
  counter,
  size = 'md',
}) => {
  const sizeClass =
    size === 'lg'
      ? 'text-2xl'
      : size === 'sm'
        ? 'text-[14px]'
        : 'text-[18px]';

  return (
    <span
      className={`inline-flex items-center gap-1 font-mono-num font-bold leading-none whitespace-nowrap shrink-0 tracking-tight ${sizeClass} ${
        counter.isComplete
          ? 'text-emerald-700 dark:text-emerald-300'
          : 'text-[#0B1221] dark:text-[#F1F5F9]'
      }`}
      aria-label={`${counter.attempted} of ${counter.total} attempted${counter.isComplete ? ', completed' : ''}`}
    >
      <span>{counter.attempted}</span>
      <span
        className={
          counter.isComplete
            ? 'text-emerald-600/70 dark:text-emerald-400/70 font-medium'
            : 'text-slate-400 dark:text-slate-500 font-medium'
        }
      >
        /
      </span>
      <span
        className={
          counter.isComplete
            ? 'text-emerald-700 dark:text-emerald-300'
            : 'text-slate-500 dark:text-slate-400 font-semibold'
        }
      >
        {counter.total}
      </span>
      {counter.isComplete && (
        <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-[0_2px_8px_rgba(16,185,129,0.45)] ml-0.5">
          <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
        </span>
      )}
    </span>
  );
};
