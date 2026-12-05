import { useEffect, useState } from "react";

// Whether CSS shows `element`: false while its own `display` is `none`, as the Log ticker's is at
// 640px and wider (a container query). A ResizeObserver reports its box going to and from
// nothing, the moment to look again. Without one, the element counts as rendered.
export function useRendered(element: HTMLElement | null): boolean {
  const [rendered, setRendered] = useState(true);

  useEffect(() => {
    if (!element || typeof ResizeObserver === "undefined") {
      return undefined;
    }

    const check = () => {
      setRendered(getComputedStyle(element).display !== "none");
    };

    check();

    const observer = new ResizeObserver(check);

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [element]);

  return rendered;
}
