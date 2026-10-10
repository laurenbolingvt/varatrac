import { useState, useRef, useCallback, useEffect } from "react";

// One transient error message at a time; auto-dismisses.
export function useToast(durationMs = 6000) {
  const [message, setMessage] = useState(null);
  const timer = useRef(null);

  const show = useCallback((msg) => {
    setMessage(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), durationMs);
  }, [durationMs]);

  const dismiss = useCallback(() => setMessage(null), []);
  useEffect(() => () => clearTimeout(timer.current), []);

  return { message, show, dismiss };
}
