import { useEffect, useRef } from 'react';

/**
 * Subscribes to a window event for the lifetime of the component.
 * The latest handler is always called, without re-subscribing on every render.
 */
export default function useEventListener(
  eventName: string,
  handler: (event: Event) => void
) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const listener = (event: Event) => handlerRef.current(event);
    window.addEventListener(eventName, listener);
    return () => window.removeEventListener(eventName, listener);
  }, [eventName]);
}
