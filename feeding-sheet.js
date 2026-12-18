// Feeding-day sheet helpers and phone/print view.
(function (root) {
    function parseWeight(value) {
        if (String(value ?? "").trim() === "") return null;
        const weight = Number(value);
        return Number.isFinite(weight) && weight > 0 ? weight : null;
    }

    function sortRows(items, by = "bin") {
        const compare = (a, b) => String(a ?? "").localeCompare(String(b ?? ""), undefined, {
            numeric: true, sensitivity: "base"
        });
        const field = by === "name" ? "name" : "binNumber";
        const secondary = by === "name" ? "binNumber" : "name";
        return [...items].sort((a, b) => {
            const left = String(a.snake[field] ?? "").trim();
            const right = String(b.snake[field] ?? "").trim();
            if (!left && right) return 1;
            if (left && !right) return -1;
            return compare(left, right)
                || compare(a.snake[secondary], b.snake[secondary])
                || a.originalIndex - b.originalIndex;
        });
    }

    function rangeForSize(size, ranges) {
        const key = String(size || "").trim().toLowerCase();
        const range = (Array.isArray(ranges) ? ranges : []).find(item =>
            item && String(item.size || "").trim().toLowerCase() === key
            && Number(item.min) > 0 && Number(item.max) >= Number(item.min));
        return range ? String(range.min) + "–" + String(range.max) + " g" : "";
    }

    function createView() {
        const rows = document.getElementById("feedingSheetRows");
        const sort = document.getElementById("feedingSheetSort");
        const weights = new Map();
        let items = [];

        function element(tag, text, className) {
            const node = document.createElement(tag);
            if (text != null) node.textContent = text;
            if (className) node.className = className;
            return node;
        }

        function targetFor(snake) {
            return root.FeedingRules.recommend(snake).targetGrams;
        }

        function rangeFor(snake) {
            const raw = snake.feederSize || root.FeedingRules.recommend(snake).size;
            const size = root.SnakeFeeders ? root.SnakeFeeders.parseFeederSize(raw).base : raw;
            return rangeForSize(size, root.FeedingRules.readSettings().ranges);
        }

        function render(nextItems) {
            items = nextItems;
            rows.replaceChildren();
            if (!items.length) {
                rows.append(element("p", "No snakes are due to feed.", "empty-message"));
                return;
            }
            for (const { snake, originalIndex } of sortRows(items, sort.value)) {
                const row = element("div", null, "feeding-sheet-row");
                const bin = element("span", snake.binNumber ?? "—", "feeding-sheet-bin");
                const name = element("span", snake.name || "Unnamed", "feeding-sheet-name");
                const field = element("label", null, "feeding-sheet-weight");
                field.append(element("span", "Prey (g)"));
                const input = element("input");
                input.type = "number";
                input.min = "0.1";
                input.step = "0.1";
                input.inputMode = "decimal";
                input.setAttribute("aria-label", "Prey weight for " + (snake.name || "snake"));
                input.value = weights.get(originalIndex) ?? "";
                const target = targetFor(snake);
                input.placeholder = target === null ? (rangeFor(snake) || "Enter grams") : String(target) + " target";
                input.addEventListener("input", () => {
                    const value = parseWeight(input.value);
                    if (value === null) weights.delete(originalIndex);
                    else weights.set(originalIndex, value);
                });
                field.append(input);
                row.append(bin, name, field);
                rows.append(row);
            }
        }

        function printSheet() {
            const sheet = element("section");
            sheet.id = "feedingDayPrintSheet";
            sheet.append(element("h1", "Feeding record"));
            const date = document.getElementById("bulkFedDateInput").value || root.getTodayText();
            sheet.append(element("p", "Feeding date: " + date));
            const table = element("table");
            const head = element("thead");
            const headings = element("tr");
            ["Bin number", "Name", "Prey weight (g)"].forEach(label => headings.append(element("th", label)));
            head.append(headings);
            const body = element("tbody");
            for (const { snake, originalIndex } of sortRows(items, sort.value)) {
                const row = element("tr");
                const actual = weights.get(originalIndex);
                const target = targetFor(snake);
                const range = rangeFor(snake);
                const weight = actual != null ? String(actual)
                    : target != null ? String(target) + " (target)"
                    : range ? "______ (" + range + " range)" : "____________";
                [snake.binNumber ?? "—", snake.name || "Unnamed", weight].forEach(value =>
                    row.append(element("td", value)));
                body.append(row);
            }
            table.append(head, body);
            sheet.append(table);
            document.body.append(sheet);
            document.body.classList.add("printing-feeding-day");
            const cleanup = () => {
                document.body.classList.remove("printing-feeding-day");
                sheet.remove();
                root.removeEventListener("afterprint", cleanup);
            };
            root.addEventListener("afterprint", cleanup);
            try { root.print(); } catch (error) { cleanup(); throw error; }
        }

        sort.addEventListener("change", () => render(items));
        document.getElementById("printFeedingSheet").addEventListener("click", printSheet);
        return {
            render,
            getWeight: index => weights.get(index) ?? null,
            clearWeight: index => weights.delete(index)
        };
    }

    const api = { parseWeight, sortRows, rangeForSize, createView };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    if (root) root.FeedingSheet = api;
})(typeof window !== "undefined" ? window : null);
