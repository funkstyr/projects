// The API's list endpoints cap `limit` at 20; pages count from 1.
const PAGE_LIMIT = 20;

type Page<T> = { data: Array<T>; meta: { total: number } };

type FetchPage<T> = (page: number, limit: number) => Promise<Page<T>>;

async function collect<T>(
  fetchPage: FetchPage<T>,
  page: number,
  items: Array<T>,
): Promise<Array<T>> {
  const { data, meta } = await fetchPage(page, PAGE_LIMIT);
  const next = [...items, ...data];

  if (data.length === 0 || next.length >= meta.total) {
    return next;
  }

  return collect(fetchPage, page + 1, next);
}

// Every page of a paginated list, in order, concatenated.
export function fetchAllPages<T>(fetchPage: FetchPage<T>): Promise<Array<T>> {
  return collect(fetchPage, 1, []);
}
