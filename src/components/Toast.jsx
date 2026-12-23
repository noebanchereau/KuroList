import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export default function Toast({ toast }) {
  const icons = {
    success: { Icon: CheckCircle2, color: 'text-emerald-400', border: 'border-emerald-400/35' },
    error: { Icon: AlertCircle, color: 'text-rose-400', border: 'border-rose-400/35' },
    info: { Icon: Info, color: 'text-cyan-400', border: 'border-cyan-400/35' },
  };

  return (
    <div className="pointer-events-none fixed bottom-24 left-1/2 z-[120] -translate-x-1/2 px-4 sm:bottom-6">
      <AnimatePresence mode="wait">
        {toast && (() => {
          const cfg = icons[toast.type] || icons.info;
          const Icon = cfg.Icon;
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.94 }}
              transition={{ duration: 0.22 }}
              className={`pointer-events-auto flex items-center gap-2.5 rounded-2xl border ${cfg.border} bg-night-900/95 px-4 py-3 text-sm font-medium text-white shadow-2xl backdrop-blur-xl whitespace-nowrap max-w-[92vw]`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${cfg.color}`} />
              <span className="truncate">{toast.message}</span>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}
