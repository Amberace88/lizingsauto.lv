'use client';
// Režģis, kas sākumā rāda daļu kartīšu un ar pogu atver pārējās (ar animāciju).
import { Children, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';

export function ShowMoreGrid({ children, initial = 8, step = 8, className = '', noun = ['auto', 'auto'] }: { children: ReactNode; initial?: number; step?: number; className?: string; noun?: [string, string] }) {
  const items = Children.toArray(children);
  const [shown, setShown] = useState(initial);
  const rest = items.length - shown;
  return (
    <>
      <div className={className}>
        {items.slice(0, initial)}
        <AnimatePresence initial={false}>
          {items.slice(initial, shown).map((el, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: (i % step) * 0.04 }}>
              {el}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      {rest > 0 && (
        <div className="mt-8 flex flex-col items-center gap-2">
          <button type="button" onClick={() => setShown((s) => s + step)} className="btn btn-ghost min-w-56 text-base">
            Rādīt vēl {Math.min(step, rest)} <ChevronDown className="h-4 w-4" />
          </button>
          <p className="num text-sm text-mute">
            Redzami {shown} no {items.length} {items.length === 1 ? noun[0] : noun[1]}
          </p>
        </div>
      )}
    </>
  );
}
