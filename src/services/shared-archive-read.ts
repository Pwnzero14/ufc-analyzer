/** Share one read-only snapshot and discard it on the next storage change. */
export function createSharedArchiveRead<T>(read: () => Promise<T>) {
  let current: Promise<T> | null = null;
  function get(): Promise<T> {
    if (current) return current;
    const pending: Promise<T> = Promise.resolve().then(read).then(
      value => current === pending ? value : get(),
      error => {
        if (current !== pending) return get();
        current = null;
        throw error;
      },
    );
    current = pending;
    return pending;
  }
  return { get, invalidate: () => { current = null; } };
}
