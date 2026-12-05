// The browser chrome's colour (`<meta name="theme-color">`) follows the app's theme, not the OS:
// index.html's two `prefers-color-scheme` tags only cover the first paint. From then on one tag
// holds the active `--background` token, rewritten whenever the theme class on <html> changes.

const SELECTOR = 'meta[name="theme-color"]';

function themeColorMeta(): HTMLMetaElement {
  const [first, ...rest] = document.head.querySelectorAll<HTMLMetaElement>(SELECTOR);

  for (const extra of rest) {
    extra.remove();
  }

  if (first !== undefined) {
    first.removeAttribute("media");

    return first;
  }

  const meta = document.createElement("meta");

  meta.name = "theme-color";
  document.head.append(meta);

  return meta;
}

/** Keeps the theme-color tag on the active `--background`; returns a function that stops it. */
export function syncThemeColor(): () => void {
  const meta = themeColorMeta();
  const root = document.documentElement;

  const update = () => {
    const background = getComputedStyle(root).getPropertyValue("--background").trim();

    if (background !== "" && meta.content !== background) {
      meta.content = background;
    }
  };

  update();

  const observer = new MutationObserver(update);

  observer.observe(root, { attributes: true, attributeFilter: ["class"] });

  return () => {
    observer.disconnect();
  };
}
