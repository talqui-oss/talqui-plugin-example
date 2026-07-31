import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * `cn` — merge Tailwind class strings safely.
 * Combines clsx (conditional classes) with tailwind-merge (dedupes conflicting
 * utilities, e.g. `px-2 px-4` → `px-4`). Standard shadcn-vue helper.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
