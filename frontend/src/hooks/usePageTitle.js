import { useEffect } from 'react';

/** Name the browser tab after the page, and put the old name back on leaving. */
export function usePageTitle(title) {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} | DebateAI`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
