(function (root) {
    function localInput(value = new Date()) {
        const date = value instanceof Date ? value : new Date(value);
        if (!Number.isFinite(date.getTime())) return "";
        const pad = number => String(number).padStart(2, "0");
        return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate())
            + "T" + pad(date.getHours()) + ":" + pad(date.getMinutes());
    }
    function normalizeLock(start, end) {
        const from = Date.parse(start);
        const to = end ? Date.parse(end) : null;
        if (!Number.isFinite(from) || (end && (!Number.isFinite(to) || to <= from))) return null;
        return { start: new Date(from).toISOString(), end: end ? new Date(to).toISOString() : "" };
    }
    function duration(start, end, now = Date.now()) {
        const from = Date.parse(start);
        const to = end ? Date.parse(end) : now;
        if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return "Unknown duration";
        const minutes = Math.floor((to - from) / 60000);
        const hours = Math.floor(minutes / 60);
        return hours ? hours + " h " + (minutes % 60) + " min" : minutes + " min";
    }
    function overlaps(locks, candidate, editingId) {
        const start = Date.parse(candidate.start);
        const end = candidate.end ? Date.parse(candidate.end) : Infinity;
        return (locks || []).some(lock => {
            if (lock.id === editingId) return false;
            const otherStart = Date.parse(lock.start);
            const otherEnd = lock.end ? Date.parse(lock.end) : Infinity;
            return Number.isFinite(otherStart) && start < otherEnd && otherStart < end;
        });
    }
    const api = { localInput, normalizeLock, duration, overlaps };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    if (root) root.BreedingLocks = api;
})(typeof window !== "undefined" ? window : null);
