(function () {
    const L = window.BreedingLocks;
    const $ = id => document.getElementById(id);
    let target = null;
    let editing = "";
    const records = () => window.getBreedingLockRecords(target.kind, target.id);
    function message(text) { $("lockMessage").textContent = text; }
    function reset() {
        editing = "";
        $("lockStart").value = L.localInput();
        $("lockEnd").value = "";
        $("lockSave").textContent = "Save lock";
        $("cancelLockEdit").hidden = true;
        updateDuration();
    }
    function updateDuration() {
        $("lockDuration").textContent = $("lockStart").value
            ? L.duration($("lockStart").value, $("lockEnd").value) + ($("lockEnd").value ? "" : " · ongoing")
            : "";
    }
    function action(label, callback) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "secondary-button";
        button.textContent = label;
        button.onclick = callback;
        return button;
    }
    function render() {
        const list = $("lockList");
        list.replaceChildren();
        const locks = records();
        if (!locks.length) { list.textContent = "No locks recorded."; return; }
        for (const lock of locks.slice().sort((a, b) => String(b.start).localeCompare(String(a.start)))) {
            const entry = document.createElement("div");
            entry.className = "lock-entry";
            const text = document.createElement("p");
            const format = value => new Date(value).toLocaleString();
            text.textContent = format(lock.start) + " – " + (lock.end ? format(lock.end) : "Ongoing")
                + " · " + L.duration(lock.start, lock.end);
            const actions = document.createElement("div");
            actions.className = "lock-entry-actions";
            actions.append(action("Edit", () => {
                editing = lock.id;
                $("lockStart").value = L.localInput(lock.start);
                $("lockEnd").value = lock.end ? L.localInput(lock.end) : "";
                $("lockSave").textContent = "Save changes";
                $("cancelLockEdit").hidden = false;
                message("");
                updateDuration();
            }));
            if (!lock.end) actions.append(action("End now", () => {
                const updated = L.normalizeLock(lock.start, new Date().toISOString());
                if (!updated) { message("End time must be after the start."); return; }
                persist(records().map(item => item.id === lock.id ? { ...item, ...updated } : item));
            }));
            actions.append(action("Remove", () => {
                if (window.confirm("Remove this lock record?")) persist(records().filter(item => item.id !== lock.id));
            }));
            entry.append(text, actions);
            list.append(entry);
        }
    }
    function persist(locks) {
        if (!window.saveBreedingLockRecords(target.kind, target.id, locks)) {
            message("This record is no longer available.");
            return;
        }
        reset();
        render();
        message("Lock records saved.");
    }
    document.addEventListener("click", event => {
        const button = event.target.closest("[data-lock-id]");
        if (!button) return;
        target = { kind: button.dataset.lockKind, id: decodeURIComponent(button.dataset.lockId) };
        $("lockTitle").textContent = "Lock records";
        message("");
        reset();
        render();
        $("lockDialog").showModal();
    });
    $("lockForm").onsubmit = event => {
        event.preventDefault();
        const lock = L.normalizeLock($("lockStart").value, $("lockEnd").value);
        if (!lock) { message("Enter a valid start and an end after the start."); return; }
        if (L.overlaps(records(), lock, editing)) { message("This time overlaps another recorded lock."); return; }
        const id = editing || "lock-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
        const next = records().filter(item => item.id !== id);
        persist([...next, { id, ...lock }]);
    };
    $("lockStart").oninput = updateDuration;
    $("lockEnd").oninput = updateDuration;
    $("cancelLockEdit").onclick = () => { reset(); message(""); };
    $("closeLockDialog").onclick = () => $("lockDialog").close();
})();
