import React, { useEffect, useRef, useState } from 'react';

interface PresenceOverlayProps {
  show: boolean;
  /** Keep content identity so switching directly between two items re-triggers enter */
  contentKey?: string | number | null;
  enterClass: string;
  exitClass: string;
  exitMs?: number;
  className?: string;
  children: React.ReactNode;
}

/**
 * Lightweight, zero-dependency GPU presence wrapper that plays smooth enter
 * and exit CSS animations before unmounting the exiting view.
 */
export const PresenceOverlay: React.FC<PresenceOverlayProps> = ({
  show,
  contentKey,
  enterClass,
  exitClass,
  exitMs = 190,
  className = '',
  children,
}) => {
  const [rendered, setRendered] = useState(show);
  const [exiting, setExiting] = useState(false);
  const lastChildrenRef = useRef<React.ReactNode>(children);

  if (show) {
    lastChildrenRef.current = children;
  }

  useEffect(() => {
    if (show) {
      setRendered(true);
      setExiting(false);
      return;
    }
    if (!rendered) return;
    setExiting(true);
    const timer = window.setTimeout(() => {
      setRendered(false);
      setExiting(false);
    }, exitMs);
    return () => window.clearTimeout(timer);
  }, [show, rendered, exitMs]);

  if (!rendered) return null;

  return (
    <div
      key={show ? String(contentKey ?? 'open') : 'exiting'}
      className={`${className} ${exiting ? `${exitClass} pointer-events-none` : enterClass}`}
    >
      {show ? children : lastChildrenRef.current}
    </div>
  );
};
