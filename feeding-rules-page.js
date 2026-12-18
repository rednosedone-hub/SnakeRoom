(function () {
    const rules = window.FeedingRules;
    const settings = rules.readSettings();
    const defaultRule = document.getElementById("defaultRule");
    const rows = document.getElementById("rangeRows");
    const message = document.getElementById("rulesMessage");
    const sizes = ["Rat Fuzzy", "Rat Pup", "Weaned Rat", "Small Rat", "Medium Rat", "Large Rat"];

    for (const [id, label] of Object.entries(rules.RULES)) {
        defaultRule.add(new Option(label, id));
    }
    defaultRule.value = settings.defaultRule;
    document.getElementById("weightPercent").value = settings.weightPercent;

    function addRange(range = {}) {
        const row = document.createElement("div");
        row.className = "form-grid";
        const size = document.createElement("select");
        size.className = "range-size";
        size.setAttribute("aria-label", "Feeder size");
        sizes.forEach(name => size.add(new Option(name, name)));
        size.value = range.size || "Small Rat";
        const min = document.createElement("input");
        const max = document.createElement("input");
        for (const [input, label, value] of [[min, "Minimum grams", range.min], [max, "Maximum grams", range.max]]) {
            input.type = "number";
            input.min = "0.1";
            input.step = "0.1";
            input.placeholder = label;
            input.setAttribute("aria-label", label);
            input.value = value || "";
        }
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "secondary-button";
        remove.textContent = "Remove range";
        remove.onclick = () => row.remove();
        row.append(size, min, max, remove);
        rows.append(row);
    }

    (settings.ranges.length ? settings.ranges : [{}]).forEach(addRange);
    document.getElementById("addRange").onclick = () => addRange();
    document.getElementById("loadSupplierRanges").onclick = () => {
        if (rows.children.length && !window.confirm("Replace the displayed ranges with your supplier ranges?")) return;
        rows.replaceChildren();
        rules.SUPPLIER_RANGES.forEach(addRange);
        message.textContent = "Supplier ranges loaded. Save feeding rules to keep them.";
    };
    document.getElementById("setTwoWeeks").onclick = () => {
        const snakes = window.SnakeData.readStorageArray("snakes", []);
        const active = snakes.filter(snake => snake && window.SnakeData.isActiveSnake(snake));
        if (!active.length) {
            message.textContent = "No active snakes found.";
            return;
        }
        if (!window.confirm("Set the feeding interval to 14 days for " + active.length + " active snakes?")) return;
        active.forEach(snake => { snake.feedingIntervalDays = 14; });
        window.SnakeData.saveStorageArray("snakes", snakes);
        message.textContent = "Updated " + active.length + " feeding intervals.";
    };
    document.getElementById("saveRules").onclick = () => {
        const weightPercent = Number(document.getElementById("weightPercent").value);
        if (!Number.isFinite(weightPercent) || weightPercent <= 0 || weightPercent > 100) {
            message.textContent = "Enter a percentage greater than 0 and at most 100.";
            return;
        }
        const ranges = [...rows.children].map(row => ({
            size: row.querySelector(".range-size").value,
            min: row.querySelectorAll("input")[0].value,
            max: row.querySelectorAll("input")[1].value
        })).filter(range => range.min || range.max);
        const errors = rules.validateRanges(ranges);
        if (errors.length) {
            message.textContent = errors.join(" ");
            return;
        }
        rules.saveSettings({ defaultRule: defaultRule.value, weightPercent, ranges, rangesConfigured: true });
        message.textContent = "Feeding rules saved.";
    };
})();
