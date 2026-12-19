(function (root) {
    const TYPES = {
        all: "All transactions",
        purchases: "Snake purchases",
        sales: "Snake sales and deposits",
        expenses: "Expenses",
        shows: "Show transactions"
    };

    function selectEvents(events, type = "all") {
        return (events || []).filter(event => {
            if (type === "purchases") return event.category === "snake-purchase";
            if (type === "sales") return ["snake-sale", "hold-deposit", "hold-refund"].includes(event.category);
            if (type === "shows") return Boolean(event.expoId) || ["show-cost", "show-revenue"].includes(event.category);
            if (type === "expenses") return event.direction === "out"
                && !["snake-purchase", "show-cost", "hold-refund"].includes(event.category);
            return type === "all";
        });
    }

    function csvCell(value) {
        const text = String(value ?? "");
        return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
    }

    function toCsv(events, currency) {
        const rows = [["Date", "Direction", "Category", "Description", "Detail", "Amount", "Currency"]];
        for (const event of events || []) {
            rows.push([event.date, event.direction, event.category, event.label, event.detail,
                Number(event.amount || 0).toFixed(2), currency]);
        }
        return rows.map(row => row.map(csvCell).join(",")).join("\r\n");
    }

    const api = { TYPES, selectEvents, csvCell, toCsv };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    if (root) root.FinanceCsv = api;
})(typeof window !== "undefined" ? window : null);
