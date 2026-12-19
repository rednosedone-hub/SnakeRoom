(function (root) {
    const KEY = "savedCollectionViews";
    function normalizeFilters(filters = {}) {
        filters = filters || {};
        const strings = values => Array.isArray(values)
            ? [...new Set(values.filter(value => typeof value === "string").map(value => value.trim()).filter(Boolean))] : [];
        return {
            sex: ["All", "Female", "Male", "Unknown"].includes(filters.sex) ? filters.sex : "All",
            statuses: strings(filters.statuses),
            morphText: String(filters.morphText || ""),
            genes: strings(filters.genes),
            geneMatch: filters.geneMatch === "all" ? "all" : "any",
            readiness: ["ready", "notReady"].includes(filters.readiness) ? filters.readiness : "any"
        };
    }
    function snapshot(view = {}) {
        return { filters: normalizeFilters(view.filters), sort: String(view.sort || "none"),
            layout: view.layout === "table" ? "table" : "cards" };
    }
    function sameView(a, b) {
        const canonical = view => {
            const value = snapshot(view);
            value.filters.statuses.sort();
            value.filters.genes.sort();
            return JSON.stringify(value);
        };
        return canonical(a) === canonical(b);
    }
    function readViews(storage) {
        try {
            const values = JSON.parse(storage.getItem(KEY) || "[]");
            return Array.isArray(values) ? values.filter(view => view && view.id && typeof view.name === "string")
                .map(view => ({ id: String(view.id), name: view.name.trim(), ...snapshot(view) })) : [];
        } catch { return []; }
    }
    function saveViews(storage, views) {
        storage.setItem(KEY, JSON.stringify(views));
    }
    function nameTaken(views, name, exceptId = "") {
        return views.some(view => view.id !== exceptId && view.name.toLowerCase() === name.trim().toLowerCase());
    }
    function starterViews() {
        return [
            ["Hatchlings", ["Hatchling"], "All", "binNumberAsc"],
            ["Juveniles", ["Juvenile"], "All", "binNumberAsc"],
            ["Subadults", ["Sub-Adult"], "All", "binNumberAsc"],
            ["Adult Females", ["Adult", "Breeder"], "Female", "binNumberAsc"],
            ["Available Snakes", ["Available"], "All", "nameAsc"]
        ].map(([name, statuses, sex, sort]) => ({ name, ...snapshot({ filters: { statuses, sex }, sort }) }));
    }
    const api = { KEY, normalizeFilters, snapshot, sameView, readViews, saveViews, nameTaken, starterViews };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    if (root) root.CollectionViews = api;
})(typeof window !== "undefined" ? window : null);
