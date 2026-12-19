(function (root) {
    const KEY = "enclosureLayout";
    const binKey = value => String(value || "").trim().toLowerCase()
        .replace(/-(\d+)$/, (_, number) => "-" + Number(number));
    const naturalOrder = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
    function compareBinNumbers(a, b, direction = 1) {
        const left = String(a ?? "").trim();
        const right = String(b ?? "").trim();
        if (!left && !right) return 0;
        if (!left) return 1;
        if (!right) return -1;
        return naturalOrder.compare(left, right) * direction;
    }
    function sortRacks(racks) {
        return (racks || []).slice().sort((a, b) => compareBinNumbers(a.prefix, b.prefix));
    }
    function suggestedStage(prefix) {
        if (!/^\d{2}$/.test(String(prefix))) return "";
        const number = Number(prefix);
        if (number >= 11 && number <= 19) return "Hatchlings";
        if (number >= 21 && number <= 29) return "Juveniles";
        if (number >= 31 && number <= 39) return "Subadults";
        if (number >= 41 && number <= 49) return "Adults";
        return "";
    }
    function normalizeRack(rack) {
        const prefix = String(rack?.prefix || "").trim();
        const rows = Number(rack?.rows);
        const columns = Number(rack?.columns);
        if (!prefix || !Number.isInteger(rows) || !Number.isInteger(columns)
            || rows < 1 || rows > 50 || columns < 1 || columns > 20 || rows * columns > 200) return null;
        const result = { prefix, rows, columns };
        if (Object.prototype.hasOwnProperty.call(rack, "stage")) result.stage = String(rack.stage || "").trim();
        if (Array.isArray(rack.labels) && rack.labels.length) {
            const labels = rack.labels.map(label => String(label || "").trim());
            if (labels.length !== rows * columns || labels.some(label => !label)) return null;
            result.labels = labels;
        }
        return result;
    }
    function slotBin(rack, index) {
        return rack.labels?.[index] || rack.prefix + "-" + String(index + 1).padStart(2, "0");
    }
    function inferRacks(snakes) {
        const prefixes = new Map();
        for (const snake of snakes || []) {
            const match = String(snake.binNumber || "").trim().match(/^(.+)-(\d+)$/);
            if (!match) continue;
            const slot = Number(match[2]);
            if (slot < 1 || slot > 200) continue;
            const key = binKey(match[1]);
            const entry = prefixes.get(key) || { prefix: match[1], max: 0 };
            entry.max = Math.max(entry.max, slot);
            prefixes.set(key, entry);
        }
        return sortRacks([...prefixes.values()].map(({ prefix, max }) => {
            const columns = Math.ceil(max / 50);
            return { prefix, rows: Math.max(8, Math.ceil(max / columns)), columns };
        }));
    }
    function validateRacks(racks) {
        const normalized = (racks || []).map(normalizeRack);
        if (!normalized.length || normalized.some(rack => !rack)) return { error: "Enter a rack name, valid dimensions (up to 200 bins), and one custom label per slot if used." };
        if (new Set(normalized.map(rack => binKey(rack.prefix))).size !== normalized.length) {
            return { error: "Each rack needs a unique prefix." };
        }
        const labels = new Set();
        for (const rack of normalized) {
            for (let index = 0; index < rack.rows * rack.columns; index++) {
                const key = binKey(slotBin(rack, index));
                if (labels.has(key)) return { error: "Bin labels must be unique across all racks." };
                labels.add(key);
            }
        }
        return { racks: normalized };
    }
    function occupants(snakes, bin) {
        return (snakes || []).filter(snake => binKey(snake.binNumber) === binKey(bin));
    }
    function sharedBinError(snakes, shares, bin, visitorId) {
        const residents = occupants(snakes, bin);
        if (residents.length !== 1) return "Choose a bin with exactly one resident.";
        const resident = residents[0];
        if (!visitorId || visitorId === resident.id || !snakes.some(snake => snake.id === visitorId)) {
            return "Choose a different active snake.";
        }
        if ((shares || []).some(share => binKey(share.bin) === binKey(bin)
            || [share.residentId, share.visitorId].some(id => id === resident.id || id === visitorId))) {
            return "One of these snakes or this bin is already shared.";
        }
        return "";
    }
    function validateBins(snakes, changes) {
        const proposed = new Map(changes.map(change => [change.id, String(change.binNumber || "").trim()]));
        const used = new Map();
        for (const snake of snakes || []) {
            if (["Sold", "Archived", "Deceased"].includes(snake.status)) continue;
            const bin = proposed.has(snake.id) ? proposed.get(snake.id) : snake.binNumber;
            const key = binKey(bin);
            if (!key) continue;
            if (used.has(key) && (proposed.has(snake.id) || proposed.has(used.get(key)))) {
                return "Bin " + bin + " is assigned more than once.";
            }
            used.set(key, snake.id);
        }
        return "";
    }
    const api = { KEY, binKey, compareBinNumbers, sortRacks, suggestedStage, normalizeRack, slotBin, inferRacks, validateRacks, occupants, sharedBinError, validateBins };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    if (root) root.Enclosures = api;
})(typeof window !== "undefined" ? window : null);
