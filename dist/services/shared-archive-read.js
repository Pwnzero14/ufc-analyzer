/** Share one read-only snapshot and discard it on the next storage change. */
export function createSharedArchiveRead(read) {
    let current = null;
    function get() {
        if (current)
            return current;
        const pending = Promise.resolve().then(read).then(value => current === pending ? value : get(), error => {
            if (current !== pending)
                return get();
            current = null;
            throw error;
        });
        current = pending;
        return pending;
    }
    return { get, invalidate: () => { current = null; } };
}
//# sourceMappingURL=shared-archive-read.js.map