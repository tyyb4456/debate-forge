import { useRef } from 'react';
import { AnimatePresence } from 'framer-motion';
import * as Motion from 'framer-motion/m';
import { useDialogA11y } from '../hooks/useDialogA11y';

function DialogSurface({ onClose, labelledBy, maxWidth, initialFocusRef, children }) {
  const ref = useRef(null);
  useDialogA11y({ isOpen: true, onClose, containerRef: ref, initialFocusRef });

  return (
    <Motion.div
      className="dialog-scrim"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
    >
      <Motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className="dialog"
        style={{ maxWidth }}
        initial={{ y: 16 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </Motion.div>
    </Motion.div>
  );
}

export default function Dialog({ isOpen, ...props }) {
  return <AnimatePresence>{isOpen && <DialogSurface {...props} />}</AnimatePresence>;
}
