import { useCallback } from "react";
import type { ReactElement } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { Button } from "@projects/core-ui/button";

const PAGER_BUTTON = "pointer-coarse:min-h-11 pointer-coarse:min-w-11";

type TablePagerProps = { page: number; pageCount: number; onPage: (page: number) => void };

// Previous / Next and "Page 2 of 5" (pages from 1).
export function TablePager({ page, pageCount, onPage }: TablePagerProps): ReactElement {
  const previous = useCallback(() => onPage(page - 1), [onPage, page]);

  const next = useCallback(() => onPage(page + 1), [onPage, page]);

  return (
    <nav aria-label="Pages" className="flex items-center gap-2 text-xs">
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label="Previous page"
        disabled={page <= 1}
        className={PAGER_BUTTON}
        onClick={previous}
      >
        <ChevronLeftIcon aria-hidden="true" />
        Previous
      </Button>

      <span className="tabular-nums">
        Page {page} of {pageCount}
      </span>

      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label="Next page"
        disabled={page >= pageCount}
        className={PAGER_BUTTON}
        onClick={next}
      >
        Next
        <ChevronRightIcon aria-hidden="true" />
      </Button>
    </nav>
  );
}
