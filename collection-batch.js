(function () {
    const E = window.Enclosures;
    const $ = id => document.getElementById(id);
    let editingIds = [];
    function open() {
        const chosen = [...selectedSnakeIndexes].map(index => snakes[index]).filter(Boolean);
        if (!chosen.length) { showCollectionNotice("Select at least one snake first."); return; }
        if (chosen.some(snake => !window.SnakeData.isActiveSnake(snake))) {
            showCollectionNotice("Batch editing is available for active snakes. Edit retired or sold records individually.");
            return;
        }
        editingIds = chosen.map(snake => snake.id);
        $("batchStatus").value = "";
        $("batchMessage").textContent = "";
        const rows = $("batchBins");
        rows.replaceChildren();
        for (const snake of chosen) {
            const label = document.createElement("label");
            label.className = "batch-row";
            const name = document.createElement("span");
            name.textContent = snake.name || snake.id;
            const input = document.createElement("input");
            input.value = snake.binNumber || "";
            input.dataset.id = snake.id;
            label.append(name, input);
            rows.append(label);
        }
        $("batchDialog").showModal();
    }
    $("openBatch").onclick = open;
    $("cancelBatch").onclick = () => $("batchDialog").close();
    $("batchForm").onsubmit = event => {
        event.preventDefault();
        const latest = window.SnakeData.loadSnakesWithIds([]);
        const records = editingIds.map(id => latest.find(snake => snake.id === id));
        if (records.some(snake => !snake || !window.SnakeData.isActiveSnake(snake))) {
            $("batchMessage").textContent = "A selected record changed or is no longer active. Close and select again.";
            return;
        }
        const changes = [...$("batchBins").querySelectorAll("input")].map(input => ({
            id: input.dataset.id, binNumber: input.value.trim()
        }));
        const changedBins = changes.filter(change => {
            const record = records.find(snake => snake.id === change.id);
            return change.binNumber !== String(record.binNumber || "").trim();
        });
        const error = changedBins.length ? E.validateBins(latest, changes) : "";
        if (error) { $("batchMessage").textContent = error; return; }
        const status = $("batchStatus").value;
        const before = records.map(snake => ({ id: snake.id, binNumber: snake.binNumber, status: snake.status }));
        for (const change of changes) {
            const record = records.find(snake => snake.id === change.id);
            if (changedBins.includes(change)) record.binNumber = change.binNumber;
            if (status) record.status = status;
        }
        window.SnakeData.saveStorageArray("snakes", latest);
        snakes = latest;
        $("batchDialog").close();
        clearSelectedSnakes();
        showCollectionNotice("Batch changes saved.", () => {
            const current = window.SnakeData.loadSnakesWithIds([]);
            for (const old of before) {
                const record = current.find(snake => snake.id === old.id);
                if (!record) continue;
                const change = changes.find(item => item.id === old.id);
                if (changedBins.includes(change) && record.binNumber === change.binNumber) record.binNumber = old.binNumber;
                if (status && record.status === status) record.status = old.status;
            }
            window.SnakeData.saveStorageArray("snakes", current);
            snakes = current;
            renderSnakes();
        });
    };
    $("printInventory").onclick = () => {
        const body = $("inventoryPrintRows");
        body.replaceChildren();
        for (const snake of getFilteredAndSortedSnakes()) {
            const row = document.createElement("tr");
            const morph = Array.isArray(snake.genes) && snake.genes.length
                ? window.GeneTools.describeGenes(snake.genes).join(", ") : snake.morph || "";
            for (const value of [snake.binNumber, snake.name, snake.sex, morph, snake.status]) {
                const cell = document.createElement("td");
                cell.textContent = value || "—";
                row.append(cell);
            }
            body.append(row);
        }
        $("inventoryPrintDate").textContent = new Date().toLocaleDateString();
        window.print();
    };
})();
