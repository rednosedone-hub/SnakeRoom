(function () {
    const C = window.SupplierComparison;
    const $ = id => document.getElementById(id);
    let quotes = C.readQuotes(localStorage);
    let editing = "";
    const money = value => window.SnakeFinance.formatMoney(value);
    const status = message => { $("quoteStatus").textContent = message; };
    function reset() {
        editing = "";
        $("quoteForm").reset();
        $("cancelQuote").hidden = true;
    }
    function render() {
        const body = $("quoteRows");
        body.replaceChildren();
        for (const quote of C.compareQuotes(quotes)) {
            const row = document.createElement("tr");
            for (const value of [quote.size, quote.supplier, quote.min + "–" + quote.max,
                money(quote.price), money(quote.pricePer100g), quote.date || "—"]) {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.append(cell);
            }
            const actions = document.createElement("td");
            for (const action of ["Edit", "Remove"]) {
                const button = document.createElement("button");
                button.type = "button";
                button.className = "small-link-button";
                button.textContent = action;
                button.onclick = () => {
                    if (action === "Remove") {
                        if (!window.confirm("Remove this supplier quote?")) return;
                        quotes = quotes.filter(item => item.id !== quote.id);
                        C.saveQuotes(localStorage, quotes);
                        reset();
                        render();
                        status("Quote removed.");
                        return;
                    }
                    editing = quote.id;
                    for (const [id, value] of Object.entries({ quoteSupplier: quote.supplier, quoteSize: quote.size,
                        quoteMin: quote.min, quoteMax: quote.max, quotePrice: quote.price, quoteDate: quote.date })) {
                        $(id).value = value;
                    }
                    $("cancelQuote").hidden = false;
                    $("quoteSupplier").focus();
                };
                actions.append(button);
            }
            row.append(actions);
            body.append(row);
        }
    }
    $("quoteForm").onsubmit = event => {
        event.preventDefault();
        const quote = C.normalizeQuote({ id: editing || String(Date.now()) + "-" + Math.random().toString(36).slice(2, 8),
            supplier: $("quoteSupplier").value, size: $("quoteSize").value, min: $("quoteMin").value,
            max: $("quoteMax").value, price: $("quotePrice").value, date: $("quoteDate").value });
        if (!quote) { status("Enter a valid range and price."); return; }
        quotes = [...quotes.filter(item => item.id !== quote.id), quote];
        C.saveQuotes(localStorage, quotes);
        reset();
        render();
        status("Quote saved.");
    };
    $("cancelQuote").onclick = reset;
    render();
})();
