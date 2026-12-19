(function (root) {
    const KEY = "feedingRuleSettings";
    const text = value => String(value ?? "").trim();

    function normalizeQuote(raw) {
        const supplier = text(raw?.supplier);
        const size = text(raw?.size);
        const min = Number(raw?.min);
        const max = Number(raw?.max);
        const price = Number(raw?.price);
        if (!supplier || !size || !Number.isFinite(min) || !Number.isFinite(max)
            || min <= 0 || max < min || !Number.isFinite(price) || price <= 0) return null;
        return { id: text(raw.id), supplier, size, min, max, price: Math.round(price * 100) / 100,
            date: text(raw.date).slice(0, 10) };
    }

    function compareQuotes(quotes) {
        return (Array.isArray(quotes) ? quotes : []).map(normalizeQuote).filter(Boolean)
            .map(quote => ({ ...quote, pricePer100g: quote.price / ((quote.min + quote.max) / 2) * 100 }))
            .sort((a, b) => a.size.localeCompare(b.size) || a.price - b.price || a.supplier.localeCompare(b.supplier));
    }

    function readQuotes(storage) {
        try {
            const quotes = JSON.parse(storage.getItem(KEY) || "{}").supplierQuotes;
            return Array.isArray(quotes) ? quotes.map(normalizeQuote).filter(Boolean) : [];
        } catch { return []; }
    }

    function saveQuotes(storage, quotes) {
        let settings = {};
        try { settings = JSON.parse(storage.getItem(KEY) || "{}") || {}; } catch {}
        storage.setItem(KEY, JSON.stringify({ ...settings, supplierQuotes: quotes.map(normalizeQuote).filter(Boolean) }));
    }

    const api = { normalizeQuote, compareQuotes, readQuotes, saveQuotes };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    if (root) root.SupplierComparison = api;
})(typeof window !== "undefined" ? window : null);
