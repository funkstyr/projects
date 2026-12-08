import { expect, test } from "@playwright/test";

import { expectNoSeriousA11yViolations } from "./a11y";

// The scan has to see the page at rest. A screen that changes while axe runs (a bot's turn ending
// mid-scan in Royalty) starts a fade the scan reads as half-transparent, low-contrast text. This
// page starts such a fade as axe starts scanning, once.
const PAGE = `<!doctype html>
<html lang="en">
  <head>
    <title>Mid-scan fade</title>
    <style>
      body { background: #1c1917; color: #fafaf9; }
      @keyframes fade-in { from { opacity: 0.2; } }
      .fading { animation: fade-in 400ms both; }
    </style>
  </head>
  <body>
    <main><p id="turn">Your turn</p></main>
    <script>
      // Nothing on this page reads styles, but axe does throughout a scan: the first read starts
      // the fade, once.
      const getComputedStyle = window.getComputedStyle.bind(window);
      let started = false;

      window.getComputedStyle = (...args) => {
        if (!started) {
          started = true;
          document.getElementById("turn").classList.add("fading");
        }

        return getComputedStyle(...args);
      };
    </script>
  </body>
</html>`;

test("a fade that starts during the scan is waited out, and the page scanned again", async ({
  page,
}) => {
  await page.setContent(PAGE);

  await expectNoSeriousA11yViolations(page, "a mid-scan fade");

  await expect(page.locator("#turn")).toHaveClass(/fading/);
});
