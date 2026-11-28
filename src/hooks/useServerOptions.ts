import { useEffect, useState } from 'react';

/**
 * Choices read from the server -- a route's activities, a field's options -- so
 * a choice offered on the phone is always one the server accepts. Empty until
 * read, and empty if the server cannot be reached.
 */
export function useServerOptions(load: () => Promise<string[]>, key: string): string[] {
  const [options, setOptions] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    load()
      .then((o) => {
        if (live) setOptions(o);
      })
      .catch(() => {
        if (live) setOptions([]);
      });
    return () => {
      live = false;
    };
    // `key` names what is being loaded; the loader itself is recreated each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return options;
}
