import { useEffect, useState } from 'react';

// Returns the value only after it stops changing for `delay` ms.
// Used for search boxes so we don't call the API on every keystroke.
export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}