(function () {
    const E = window.Enclosures;
    const $ = id => document.getElementById(id);
    const snakes = window.SnakeData.loadSnakesWithIds([]).filter(window.SnakeData.isActiveSnake);
    function readLayout() {
        try { return JSON.parse(localStorage.getItem(E.KEY) || "{}") || {}; } catch { return {}; }
    }
    let layout = readLayout();
    let shares = Array.isArray(layout.sharedBins) ? layout.sharedBins : [];
    let racks = layout.racks;
    racks = E.validateRacks(racks).racks || E.inferRacks(snakes);
    if (!racks.length) racks = [{ prefix: "1", rows: 8, columns: 1 }];
    racks = racks.map(rack => ({ ...rack, stage: rack.stage ?? E.suggestedStage(rack.prefix) }));
    let selectedBin = "";
    let shareBin = "";
    function saveShares(next) {
        const latest = readLayout();
        localStorage.setItem(E.KEY, JSON.stringify({ ...latest, sharedBins: next }));
        shares = next;
    }
    function openShare(bin, preferredId = "") {
        shareBin = bin;
        $("shareTitle").textContent = "Share " + bin;
        $("shareMessage").textContent = "";
        const select = $("shareSnake");
        select.replaceChildren(new Option("Choose a second snake", ""));
        snakes.slice().sort((a, b) => String(a.name).localeCompare(String(b.name))).forEach(snake => {
            if (!E.sharedBinError(snakes, shares, bin, snake.id)) {
                select.add(new Option((snake.name || snake.id) + (snake.binNumber ? " · " + snake.binNumber : ""), snake.id));
            }
        });
        if ([...select.options].some(option => option.value === preferredId)) select.value = preferredId;
        $("shareDialog").showModal();
    }
    function endShare(id) {
        const latest = readLayout();
        saveShares((Array.isArray(latest.sharedBins) ? latest.sharedBins : []).filter(share => share.id !== id));
        render();
        $("rackMessage").textContent = "Sharing ended. Recorded bin assignments are unchanged.";
    }
    function endButton(share) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "secondary-button";
        button.textContent = "End sharing";
        button.onclick = () => endShare(share.id);
        return button;
    }
    function editor(rack, expanded = false) {
        const row = document.createElement("details");
        row.className = "rack-editor";
        row.open = expanded;
        const heading = document.createElement("summary");
        heading.textContent = rack.prefix ? "Rack " + rack.prefix : "New rack";
        const fields = document.createElement("div");
        fields.className = "rack-editor-fields";
        row.append(heading, fields);
        for (const [field, label, type, min, max] of [
            ["prefix", "Rack name / prefix", "text"], ["rows", "Height (rows)", "number", 1, 50],
            ["columns", "Width (columns)", "number", 1, 20]
        ]) {
            const wrapper = document.createElement("label");
            wrapper.className = "form-field";
            const caption = document.createElement("span");
            caption.textContent = label;
            const input = document.createElement("input");
            input.type = type;
            input.value = rack[field];
            input.dataset.field = field;
            input.required = true;
            if (field === "prefix") input.oninput = () => {
                heading.textContent = input.value.trim() ? "Rack " + input.value.trim() : "New rack";
            };
            if (type === "number") { input.min = min; input.max = max; input.step = 1; }
            wrapper.append(caption, input);
            fields.append(wrapper);
        }
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "secondary-button";
        remove.textContent = "Remove";
        remove.onclick = () => row.remove();
        fields.append(remove);
        const stageLabel = document.createElement("label");
        stageLabel.className = "form-field rack-stage";
        const stageCaption = document.createElement("span");
        stageCaption.textContent = "Life-stage group (optional)";
        const stage = document.createElement("input");
        stage.dataset.field = "stage";
        stage.value = rack.stage || "";
        stage.setAttribute("list", "stageOptions");
        stageLabel.append(stageCaption, stage);
        fields.append(stageLabel);
        const details = document.createElement("details");
        details.className = "rack-labels";
        const summary = document.createElement("summary");
        summary.textContent = "Custom bin labels";
        const hint = document.createElement("p");
        hint.textContent = "Optional. Enter one label per slot, left to right and top to bottom. Leave blank for automatic numbering.";
        const labels = document.createElement("textarea");
        labels.dataset.field = "labels";
        labels.rows = 4;
        labels.value = (rack.labels || []).join("\n");
        labels.setAttribute("aria-label", "Custom bin labels");
        details.append(summary, hint, labels);
        fields.append(details);
        $("rackEditors").append(row);
    }
    function renderEditors() {
        $("rackEditors").replaceChildren();
        E.sortRacks(racks).forEach(rack => editor(rack));
    }
    function assign(bin) {
        selectedBin = bin;
        $("assignTitle").textContent = "Assign " + bin;
        $("assignMessage").textContent = "";
        const select = $("assignSnake");
        select.replaceChildren(new Option("Choose a snake", ""));
        snakes.slice().sort((a, b) => String(a.name).localeCompare(String(b.name))).forEach(snake => {
            select.add(new Option((snake.name || snake.id) + (snake.binNumber ? " · " + snake.binNumber : ""), snake.id));
        });
        $("assignDialog").showModal();
    }
    function render() {
        const maps = $("rackMaps");
        maps.replaceChildren();
        const mapped = new Set();
        const groups = new Map();
        for (const rack of E.sortRacks(racks)) {
            const section = document.createElement("section");
            section.className = "rack-map";
            const title = document.createElement("h3");
            title.textContent = "Rack " + rack.prefix;
            const grid = document.createElement("div");
            grid.className = "rack-grid";
            grid.style.setProperty("--rack-columns", rack.columns);
            for (let index = 0; index < rack.rows * rack.columns; index++) {
                const bin = E.slotBin(rack, index);
                mapped.add(E.binKey(bin));
                const found = E.occupants(snakes, bin);
                const share = shares.find(item => E.binKey(item.bin) === E.binKey(bin));
                const away = found.length === 1 && shares.find(item => item.visitorId === found[0].id);
                const slot = document.createElement("div");
                slot.className = "rack-slot" + (found.length ? "" : " is-empty")
                    + (share || found.length > 1 ? " is-shared" : away ? " is-away" : "");
                const label = document.createElement("strong");
                label.textContent = bin;
                slot.append(label);
                if (away && !share) {
                    const note = document.createElement("small");
                    note.textContent = (found[0].name || found[0].id) + " temporarily in " + away.bin;
                    slot.append(note);
                } else if (found.length || share) {
                    const displayed = share
                        ? [share.residentId, share.visitorId].map(id => snakes.find(snake => snake.id === id)).filter(Boolean)
                        : found;
                    for (const snake of displayed) {
                        const link = document.createElement("a");
                        link.href = "snake-form.html?uid=" + encodeURIComponent(snake.id);
                        link.textContent = snake.name || snake.id;
                        slot.append(link);
                    }
                    if (share || found.length > 1) {
                        const warning = document.createElement("small");
                        warning.textContent = share ? "Temporarily shared" : "Multiple recorded occupants";
                        slot.append(warning);
                    }
                    if (share) slot.append(endButton(share));
                    else if (found.length === 1) {
                        const button = document.createElement("button");
                        button.type = "button";
                        button.className = "secondary-button";
                        button.textContent = "Share bin";
                        button.disabled = Boolean(E.sharedBinError(snakes, shares, bin,
                            snakes.find(snake => !shares.some(item => item.residentId === snake.id || item.visitorId === snake.id)
                                && snake.id !== found[0].id)?.id));
                        button.onclick = () => openShare(bin);
                        slot.append(button);
                    }
                } else {
                    const button = document.createElement("button");
                    button.type = "button";
                    button.className = "secondary-button";
                    button.textContent = "Assign";
                    button.onclick = () => assign(bin);
                    slot.append(button);
                }
                grid.append(slot);
            }
            section.append(title, grid);
            const stage = rack.stage || "Other racks";
            if (!groups.has(stage)) {
                const group = document.createElement("div");
                group.className = "rack-group";
                const heading = document.createElement("h3");
                heading.textContent = stage;
                group.append(heading);
                groups.set(stage, group);
                maps.append(group);
            }
            groups.get(stage).append(section);
        }
        const orphaned = $("unmappedShares");
        orphaned.replaceChildren();
        for (const share of shares.filter(item => !mapped.has(E.binKey(item.bin)))) {
            const line = document.createElement("p");
            line.textContent = "Shared bin outside this layout: " + share.bin + " ";
            line.append(endButton(share));
            orphaned.append(line);
        }
        const unmapped = $("unmapped");
        unmapped.replaceChildren();
        const remaining = snakes.filter(snake => !mapped.has(E.binKey(snake.binNumber)));
        if (remaining.length) {
            const title = document.createElement("h3");
            title.textContent = "Outside this layout";
            unmapped.append(title);
            for (const snake of remaining) {
                const link = document.createElement("a");
                link.href = "snake-form.html?uid=" + encodeURIComponent(snake.id);
                link.textContent = (snake.name || snake.id) + " · " + (snake.binNumber || "No bin");
                const line = document.createElement("p");
                line.append(link);
                unmapped.append(line);
            }
        }
    }
    $("addRack").onclick = () => editor({ prefix: "", rows: 8, columns: 1, stage: "" }, true);
    $("rangeForm").onsubmit = event => {
        event.preventDefault();
        const first = Number($("rangeFirst").value);
        const last = Number($("rangeLast").value);
        const rows = Number($("rangeRows").value);
        const columns = Number($("rangeColumns").value);
        if (!Number.isInteger(first) || !Number.isInteger(last) || last < first || last - first >= 50
            || !E.normalizeRack({ prefix: "test", rows, columns })) {
            $("rackMessage").textContent = "Choose an ascending range of up to 50 racks and valid dimensions.";
            return;
        }
        const existing = new Set([...$("rackEditors").querySelectorAll('[data-field="prefix"]')].map(input => E.binKey(input.value)));
        let added = 0;
        for (let number = first; number <= last; number++) {
            const prefix = String(number);
            if (existing.has(E.binKey(prefix))) continue;
            editor({ prefix, rows, columns, stage: $("rangeStage").value.trim() });
            added++;
        }
        $("rackMessage").textContent = added + " racks added to the editor. Existing racks were kept. Save layout to apply.";
    };
    $("rackForm").onsubmit = event => {
        event.preventDefault();
        const draft = [...$("rackEditors").children].map(row => {
            const values = Object.fromEntries([...row.querySelectorAll("input, textarea")]
                .map(input => [input.dataset.field, input.value]));
            const labels = values.labels.trim();
            if (labels) values.labels = labels.split(/\r?\n/).map(label => label.trim());
            else delete values.labels;
            return values;
        });
        const result = E.validateRacks(draft);
        if (result.error) { $("rackMessage").textContent = result.error; return; }
        racks = result.racks;
        localStorage.setItem(E.KEY, JSON.stringify({ ...readLayout(),
            racks: racks.map(rack => ({ ...rack, id: E.binKey(rack.prefix) }))
        }));
        $("rackMessage").textContent = "Layout saved. Snake bin assignments were unchanged.";
        renderEditors();
        render();
    };
    $("rackForm").addEventListener("invalid", event => {
        const rack = event.target.closest(".rack-editor");
        if (rack) rack.open = true;
    }, true);
    $("assignForm").onsubmit = event => {
        event.preventDefault();
        const snake = snakes.find(item => item.id === $("assignSnake").value);
        if (!snake) return;
        const latest = window.SnakeData.loadSnakesWithIds([]);
        const error = E.validateBins(latest, [{ id: snake.id, binNumber: selectedBin }]);
        if (error) { $("assignMessage").textContent = error; return; }
        if (snake.binNumber && !window.confirm("Move " + (snake.name || snake.id) + " from " + snake.binNumber + " to " + selectedBin + "?")) return;
        const record = latest.find(item => item.id === snake.id);
        if (!record) { $("assignMessage").textContent = "This record is no longer available."; return; }
        record.binNumber = selectedBin;
        window.SnakeData.saveStorageArray("snakes", latest);
        snake.binNumber = selectedBin;
        $("assignDialog").close();
        render();
        $("rackMessage").textContent = "Bin assignment saved.";
    };
    $("cancelAssign").onclick = () => $("assignDialog").close();
    $("shareForm").onsubmit = event => {
        event.preventDefault();
        const latest = readLayout();
        const currentShares = Array.isArray(latest.sharedBins) ? latest.sharedBins : [];
        const currentSnakes = window.SnakeData.loadSnakesWithIds([]).filter(window.SnakeData.isActiveSnake);
        const visitorId = $("shareSnake").value;
        const error = E.sharedBinError(currentSnakes, currentShares, shareBin, visitorId);
        if (error) { $("shareMessage").textContent = error; return; }
        const residentId = E.occupants(currentSnakes, shareBin)[0].id;
        saveShares([...currentShares, {
            id: "share-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8),
            bin: shareBin, residentId, visitorId, startedAt: new Date().toISOString()
        }]);
        $("shareDialog").close();
        render();
        $("rackMessage").textContent = "Sharing started. Usual bins remain recorded.";
    };
    $("cancelShare").onclick = () => $("shareDialog").close();
    $("printMap").onclick = () => window.print();
    renderEditors();
    render();
    const params = new URLSearchParams(location.search);
    const resident = snakes.find(snake => snake.id === params.get("resident"));
    const visitorId = params.get("visitor");
    if (resident?.binNumber && visitorId && !E.sharedBinError(snakes, shares, resident.binNumber, visitorId)) {
        openShare(resident.binNumber, visitorId);
    }
})();
