import React, { useEffect, useState } from 'react';
import { ArrowDown } from 'lucide-react';

export function ScrollToBottomButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const updateVisibility = () => {
      const doc = document.documentElement;
      const scrollHeight = Math.max(doc.scrollHeight, document.body.scrollHeight);
      const viewportHeight = window.innerHeight;
      const distanceToBottom = scrollHeight - (window.scrollY + viewportHeight);
      const isScrollable = scrollHeight > viewportHeight + 160;
      setVisible(isScrollable && distanceToBottom > 120);
    };

    updateVisibility();
    window.addEventListener('scroll', updateVisibility, { passive: true });
    window.addEventListener('resize', updateVisibility, { passive: true });

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateVisibility);
      observer.observe(document.body);
    }

    return () => {
      window.removeEventListener('scroll', updateVisibility);
      window.removeEventListener('resize', updateVisibility);
      observer?.disconnect();
    };
  }, []);

  const handleScrollBottom = () => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scrollHeight = Math.max(
      document.documentElement.scrollHeight,
      document.body.scrollHeight
    );
    window.scrollTo({
      top: scrollHeight,
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
  };

  return (
    <button
      type="button"
      onClick={handleScrollBottom}
      aria-label="Scroll to bottom"
      title="Scroll to bottom"
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      className={`fixed bottom-[4.5rem] right-5 sm:bottom-[5.25rem] sm:right-7 z-30 w-11 h-11 rounded-full shadow-lg flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer ${
        visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-3 pointer-events-none'
      }`}
      style={{
        backgroundColor: 'var(--accent-primary)',
        color: 'var(--accent-contrast)',
      }}
    >
      <ArrowDown className="w-5 h-5" aria-hidden="true" />
    </button>
  );
}
