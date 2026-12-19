(function () {
    const V = window.CollectionViews;
    const $ = id => document.getElementById(id);
    let selected = "";
    let mode = "new";
    function renderOptions() {
        const views = V.readViews(localStorage);
        const select = $("savedViewSelect");
        select.replaceChildren(new Option("Choose a saved view", ""));
        views.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach(view => select.add(new Option(view.name, view.id)));
        if (!views.some(view => view.id === selected)) selected = "";
        select.value = selected;
        refreshIndicator();
    }
    function refreshIndicator() {
        const view = V.readViews(localStorage).find(item => item.id === selected);
        $("applySavedView").disabled = !view;
        $("updateSavedView").disabled = !view;
        $("renameSavedView").disabled = !view;
        $("deleteSavedView").disabled = !view;
        $("savedViewState").textContent = view
            ? V.sameView(view, window.getCurrentCollectionView()) ? "Saved view active" : "View modified"
            : "Custom view";
    }
    function openNameDialog(action) {
        mode = action;
        const view = V.readViews(localStorage).find(item => item.id === selected);
        $("savedViewTitle").textContent = action === "rename" ? "Rename view" : "Save current view";
        $("savedViewName").value = action === "rename" && view ? view.name : "";
        $("savedViewError").textContent = "";
        $("savedViewDialog").showModal();
        $("savedViewName").focus();
    }
    const newId = () => "view-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
    $("savedViewSelect").onchange = event => {
        selected = event.target.value;
        const view = V.readViews(localStorage).find(item => item.id === selected);
        if (view) window.applySavedCollectionView(view);
        refreshIndicator();
    };
    $("applySavedView").onclick = () => {
        const view = V.readViews(localStorage).find(item => item.id === selected);
        if (view) window.applySavedCollectionView(view);
    };
    $("saveNewView").onclick = () => openNameDialog("new");
    $("renameSavedView").onclick = () => openNameDialog("rename");
    $("cancelSavedView").onclick = () => $("savedViewDialog").close();
    $("savedViewForm").onsubmit = event => {
        event.preventDefault();
        const name = $("savedViewName").value.trim();
        const views = V.readViews(localStorage);
        if (!name || V.nameTaken(views, name, mode === "rename" ? selected : "")) {
            $("savedViewError").textContent = "Enter a unique view name.";
            return;
        }
        if (mode === "rename") {
            const view = views.find(item => item.id === selected);
            if (!view) { $("savedViewError").textContent = "This view no longer exists."; return; }
            view.name = name;
        } else {
            selected = newId();
            views.push({ id: selected, name, ...window.getCurrentCollectionView() });
        }
        V.saveViews(localStorage, views);
        $("savedViewDialog").close();
        renderOptions();
    };
    $("updateSavedView").onclick = () => {
        const views = V.readViews(localStorage);
        const view = views.find(item => item.id === selected);
        if (!view) return;
        Object.assign(view, window.getCurrentCollectionView());
        V.saveViews(localStorage, views);
        renderOptions();
    };
    $("deleteSavedView").onclick = () => {
        const views = V.readViews(localStorage);
        const view = views.find(item => item.id === selected);
        if (!view || !window.confirm("Delete saved view “" + view.name + "”?")) return;
        V.saveViews(localStorage, views.filter(item => item.id !== selected));
        selected = "";
        renderOptions();
    };
    $("addStarterViews").onclick = () => {
        const views = V.readViews(localStorage);
        let count = 0;
        for (const starter of V.starterViews()) {
            if (V.nameTaken(views, starter.name)) continue;
            views.push({ id: newId(), ...starter });
            count++;
        }
        if (count) V.saveViews(localStorage, views);
        renderOptions();
        $("savedViewState").textContent = count ? count + " starter views added" : "Starter names already exist";
    };
    window.SavedCollectionViews = { refreshIndicator };
    const current = window.getCurrentCollectionView();
    selected = V.readViews(localStorage).find(view => V.sameView(view, current))?.id || "";
    renderOptions();
})();
