let snakes = loadSnakes();
let currentGenes = [];
let currentWeightHistory = [];
let currentFeedingHistory = [];
let currentShedHistory = [];
let currentHealthHistory = [];
// Set when a refusal reason means the snake should leave the feeding schedule.
let pendingFeedingHold = null;

const editingIndex = getEditingIndex();
const requestedUid = new URLSearchParams(window.location.search).get("uid") || null;
// Set by a scan from the scan session, so saving goes back to the scanner
// instead of dropping the keeper into the collection mid-weighing.
const returnToScanAfterSave = new URLSearchParams(window.location.search).get("from") === "scan";
const requestedUidMissing = requestedUid !== null && editingIndex === null;

const feederRules = {
    Female: [
        { maxWeight: 200, feederSize: "Rat Fuzzy" },
        { maxWeight: 350, feederSize: "Rat Pup" },
        { maxWeight: 500, feederSize: "Weaned Rat" },
        { maxWeight: 1000, feederSize: "Small Rat" },
        { maxWeight: Infinity, feederSize: "Medium Rat" }
    ],
    Male: [
        { maxWeight: 200, feederSize: "Rat Fuzzy" },
        { maxWeight: 350, feederSize: "Rat Pup" },
        { maxWeight: 500, feederSize: "Weaned Rat" },
        { maxWeight: Infinity, feederSize: "Small Rat" }
    ],
    Unknown: [
        { maxWeight: 200, feederSize: "Rat Fuzzy" },
        { maxWeight: 350, feederSize: "Rat Pup" },
        { maxWeight: 500, feederSize: "Weaned Rat" },
        { maxWeight: Infinity, feederSize: "Small Rat" }
    ]
};

function loadSnakes() {
    return window.SnakeData.loadSnakesWithIds([]);
}

function saveSnakes() {
    localStorage.setItem("snakes", JSON.stringify(snakes));
}

function getEditingIndex() {
    const params = new URLSearchParams(window.location.search);

    if (params.has("uid")) {
        const index = window.SnakeData.findSnakeIndexById(snakes, params.get("uid"));
        return index >= 0 ? index : null;
    }

    if (!params.has("index")) {
        return null;
    }

    const index = Number(params.get("index"));

    if (Number.isInteger(index) && index >= 0) {
        return index;
    }

    return null;
}

function getSuggestedFeederSize(weight, sex) {
    const numericWeight = Number(weight);

    if (!numericWeight || numericWeight <= 0) {
        return "";
    }

    const rules = feederRules[sex] || feederRules.Unknown;
    const matchedRule = rules.find(rule => numericWeight <= rule.maxWeight);

    return matchedRule ? matchedRule.feederSize : "";
}

function updateFeederSuggestion() {
    const suggestionText = document.getElementById("feederSuggestionText");
    if (!suggestionText) return;

    const weight = document.getElementById("weightInput").value;
    const sex = document.getElementById("sexInput").value;
    const suggestedFeederSize = getSuggestedFeederSize(weight, sex);

    if (!suggestedFeederSize) {
        suggestionText.textContent = "Enter weight to suggest feeder size.";
        return;
    }

    // The marker decides whether the meal comes out of the freezer, so say
    // when it will be kept and mention it when there is none.
    const currentKind = window.SnakeFeeders
        ? window.SnakeFeeders.parseFeederSize(document.getElementById("feederSizeInput").value).kind
        : "";
    const kindNote = currentKind === "frozen"
        ? " · F/T will be kept"
        : currentKind === "live"
            ? " · live marker will be kept"
            : " · add F/T for a frozen feeder";

    suggestionText.textContent = `Suggested feeder: ${suggestedFeederSize}${kindNote}`;
}

function useSuggestedFeederSize() {
    const weight = document.getElementById("weightInput").value;
    const sex = document.getElementById("sexInput").value;
    const suggestedFeederSize = getSuggestedFeederSize(weight, sex);

    if (!suggestedFeederSize) {
        alert("Enter a weight first.");
        return;
    }

    const feederSizeInput = document.getElementById("feederSizeInput");

    // Keep an existing F/T (or live) marker: the suggestion is a size, not a
    // change in how the snake is fed.
    feederSizeInput.value = window.SnakeFeeders
        ? window.SnakeFeeders.withFeederMarker(feederSizeInput.value, suggestedFeederSize)
        : suggestedFeederSize;
}

function setupGeneOptions() {
    const geneOptions = document.getElementById("geneOptions");

    if (!geneOptions || !window.GeneTools) {
        return;
    }

    // Shortcuts are offered next to the full names, so typing "YB" completes
    // to Yellow Belly instead of needing to know the whole name.
    const aliasOptions = window.GeneTools.getGeneAliasEntries
        ? window.GeneTools.getGeneAliasEntries().map(entry => `
            <option value="${entry.alias}">${entry.gene}</option>
        `).join("")
        : "";

    geneOptions.innerHTML = window.GeneTools.catalog.map(gene => `
        <option value="${gene.name}"></option>
    `).join("") + aliasOptions;
}

// ---- Your own gene shortcuts -------------------------------------------
// The editor writes to customGeneAliases, which genes.js merges ahead of the
// built-in shortcuts. Every gene input reads that one lookup, so a shortcut
// saved here is also understood by the calculator and the goal planner.

let editingGeneShortcut = "";

function setGeneShortcutStatus(message, isError) {
    const status = document.getElementById("geneShortcutStatus");

    if (!status) {
        return;
    }

    status.textContent = message || "";
    status.classList.toggle("gene-shortcut-error", Boolean(isError));
}

function resetGeneShortcutForm() {
    editingGeneShortcut = "";

    const aliasInput = document.getElementById("geneShortcutInput");
    const geneInput = document.getElementById("geneShortcutGeneInput");
    const saveButton = document.getElementById("geneShortcutSaveButton");
    const cancelButton = document.getElementById("geneShortcutCancelButton");

    if (aliasInput) aliasInput.value = "";
    if (geneInput) geneInput.value = "";
    if (saveButton) saveButton.textContent = "Add Shortcut";
    if (cancelButton) cancelButton.style.display = "none";
}

function renderGeneShortcuts() {
    const list = document.getElementById("geneShortcutList");

    if (!list || !window.GeneTools || !window.GeneTools.getCustomGeneAliases) {
        return;
    }

    const entries = window.GeneTools.getCustomGeneAliases();

    if (entries.length === 0) {
        list.innerHTML = `
            <p class="gene-help">No shortcuts of your own yet.</p>
        `;
        return;
    }

    // encodeURIComponent keeps the alias safe inside the onclick attribute; the
    // editor only accepts letters, numbers and spaces, so no quote can appear.
    list.innerHTML = entries.map(entry => `
        <div class="gene-shortcut-row">
            <span class="gene-shortcut-alias">${escapeMoneyText(entry.alias)}</span>
            <span class="gene-shortcut-gene">${escapeMoneyText(entry.gene)}</span>
            <button
                type="button"
                class="gene-action-button"
                onclick="editGeneShortcut('${encodeURIComponent(entry.alias)}')">
                Edit
            </button>
            <button
                type="button"
                class="gene-remove-button"
                title="Delete shortcut"
                onclick="deleteGeneShortcut('${encodeURIComponent(entry.alias)}')">
                &#10005;
            </button>
        </div>
    `).join("");
}

function editGeneShortcut(encodedAlias) {
    const alias = decodeURIComponent(encodedAlias);
    const entry = window.GeneTools.getCustomGeneAliases()
        .find(item => item.alias === alias);

    if (!entry) {
        return;
    }

    editingGeneShortcut = entry.alias;
    document.getElementById("geneShortcutInput").value = entry.alias;
    document.getElementById("geneShortcutGeneInput").value = entry.gene;
    document.getElementById("geneShortcutSaveButton").textContent = "Save Changes";
    document.getElementById("geneShortcutCancelButton").style.display = "inline-block";
    setGeneShortcutStatus(`Editing ${entry.alias} \u2192 ${entry.gene}.`, false);
    document.getElementById("geneShortcutInput").focus();
}

function cancelGeneShortcutEdit() {
    resetGeneShortcutForm();
    setGeneShortcutStatus("", false);
}

function saveGeneShortcut() {
    if (!window.GeneTools || !window.GeneTools.setGeneAlias) {
        return;
    }

    const alias = document.getElementById("geneShortcutInput").value;
    const geneName = document.getElementById("geneShortcutGeneInput").value;
    const result = window.GeneTools.setGeneAlias(alias, geneName, editingGeneShortcut);

    if (!result.ok) {
        setGeneShortcutStatus(result.error, true);
        return;
    }

    resetGeneShortcutForm();
    setupGeneOptions();
    renderGeneShortcuts();
    updateGeneButtons();
    setGeneShortcutStatus(
        result.replacedBuiltIn
            ? `Saved: ${result.alias} \u2192 ${result.gene} (replaces the built-in ${result.replacedBuiltIn}).`
            : `Saved: ${result.alias} \u2192 ${result.gene}.`,
        false
    );
}

function deleteGeneShortcut(encodedAlias) {
    const alias = decodeURIComponent(encodedAlias);

    if (!window.confirm(`Delete the shortcut "${alias}"?`)) {
        return;
    }

    window.GeneTools.removeGeneAlias(alias);
    setupGeneOptions();
    renderGeneShortcuts();
    updateGeneButtons();

    if (editingGeneShortcut === alias) {
        resetGeneShortcutForm();
    }

    setGeneShortcutStatus(`Deleted the shortcut ${alias}.`, false);
}

// Enter in either field saves, the way the gene box itself behaves.
function setupGeneShortcutEditor() {
    renderGeneShortcuts();

    ["geneShortcutInput", "geneShortcutGeneInput"].forEach(id => {
        const input = document.getElementById(id);

        if (!input) {
            return;
        }

        input.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                event.preventDefault();
                saveGeneShortcut();
            }
        });
    });
}

function getGeneDescription(geneRecord) {
    return window.GeneTools.describeGene(geneRecord);
}

function hideCustomGenePanel() {
    const panel = document.getElementById("customGenePanel");
    if (panel) panel.style.display = "none";
}

function showCustomGenePanel() {
    const panel = document.getElementById("customGenePanel");
    if (panel) panel.style.display = "grid";
}

function updateGeneButtons() {
    const geneName = document.getElementById("geneInput").value.trim();
    const geneButtonRow = document.getElementById("geneButtonRow");
    const geneHelp = document.getElementById("geneHelp");

    geneButtonRow.innerHTML = "";
    hideCustomGenePanel();

    if (geneName === "") {
        geneHelp.textContent = "Type a gene name or a shortcut (YB, OD, SN). Add several at once: YB OD SN.";
        return;
    }

    const gene = window.GeneTools.findGene(geneName);
    const parsed = window.GeneTools.parseGeneInput
        ? window.GeneTools.parseGeneInput(geneName)
        : { genes: [], unknown: [] };
    const unknownNote = parsed.unknown.length > 0
        ? ` Not recognised: ${parsed.unknown.join(", ")}.`
        : "";

    if (!gene) {
        // "YB OD SN" is not one gene name, so the whole entry is read as a
        // genotype and added in one go.
        if (parsed.genes.length > 0) {
            geneHelp.textContent = `Will add ${parsed.genes.length} gene${parsed.genes.length === 1 ? "" : "s"}: ${parsed.genes.map(item => item.label).join(", ")}.${unknownNote}`;
            geneButtonRow.innerHTML = `
                <button type="button" class="gene-action-button" onclick="addParsedGenes()">
                    Add ${parsed.genes.length} Gene${parsed.genes.length === 1 ? "" : "s"}
                </button>
            `;
            return;
        }

        geneHelp.textContent = "This gene is not in the catalog yet.";
        showCustomGenePanel();
        geneButtonRow.innerHTML = `
            <button type="button" class="gene-action-button" onclick="addCustomGene()">
                Save And Add Gene
            </button>
        `;
        return;
    }

    if (gene.type === "recessive") {
        geneHelp.textContent = `${gene.name} is recessive. Add Het for a proven carrier, 66% Het or 50% Het while it is still unproven; a plain Add is the visual form.`;
        geneButtonRow.innerHTML = `
            <button type="button" class="gene-action-button" onclick="addGene('het')">
                Add Het
            </button>
            <button type="button" class="gene-action-button" onclick="addGene('possible66')">
                Add 66% Het
            </button>
            <button type="button" class="gene-action-button" onclick="addGene('possible50')">
                Add 50% Het
            </button>
            <button type="button" class="gene-action-button" onclick="addGene('visual')">
                Add
            </button>
        `;
        return;
    }

    geneHelp.textContent = `${gene.name} is co-dom. One copy is visual.`;
    geneButtonRow.innerHTML = `
        <button type="button" class="gene-action-button" onclick="addGene('single')">
            Add
        </button>
    `;

    if (gene.superType === "viable") {
        geneButtonRow.innerHTML += `
            <button type="button" class="gene-action-button" onclick="addGene('super')">
                Add Super
            </button>
        `;
    }

    if (gene.superType === "lethal") {
        geneHelp.textContent += " The super form is lethal, so it is saved for calculator logic but not added as a living snake.";
    }
}

function addGene(mode) {
    const geneInput = document.getElementById("geneInput");
    const gene = window.GeneTools.findGene(geneInput.value);

    if (!gene) {
        alert("That gene is not in the catalog yet.");
        return;
    }

    const copies = mode === "visual" || mode === "super" ? 2 : 1;
    const hetOdds = getPossibleHetOddsForMode(mode);

    currentGenes = currentGenes.filter(currentGene => currentGene.name !== gene.name);
    currentGenes.push({
        name: gene.name,
        type: gene.type,
        copies: copies,
        ...(hetOdds ? { hetOdds: hetOdds } : {})
    });

    geneInput.value = "";
    renderGeneList();
    updateGeneButtons();
}

// Adds every gene read from one entry. Repeating a gene replaces it, and the
// parser has already worked out copies and het odds, so "Super Pastel, 66% Het
// Clown" lands as Super Pastel plus a 66% het Clown.
function addParsedGenes() {
    const geneInput = document.getElementById("geneInput");
    const parsed = window.GeneTools.parseGeneInput
        ? window.GeneTools.parseGeneInput(geneInput.value)
        : { genes: [] };

    if (parsed.genes.length === 0) {
        return;
    }

    parsed.genes.forEach(parsedGene => {
        currentGenes = currentGenes.filter(currentGene => currentGene.name !== parsedGene.name);
        currentGenes.push({
            name: parsedGene.name,
            type: parsedGene.type,
            copies: parsedGene.copies,
            ...(parsedGene.hetOdds ? { hetOdds: parsedGene.hetOdds } : {})
        });
    });

    geneInput.value = "";
    renderGeneList();
    updateGeneButtons();
}

// Possible hets are unproven carriers: the odds are stored on the record so the
// calculator and the goal planner can weigh them instead of guessing.
function getPossibleHetOddsForMode(mode) {
    if (mode === "possible66") {
        return 0.66;
    }

    if (mode === "possible50") {
        return 0.5;
    }

    return null;
}

function addCustomGene() {
    const geneInput = document.getElementById("geneInput");
    const geneName = geneInput.value.trim();
    const geneType = document.getElementById("customGeneType").value;
    const superType = document.getElementById("customSuperType").value;
    const allelicGroup = document.getElementById("customAllelicGroup").value.trim();

    if (geneName === "") {
        return;
    }

    const savedGene = window.GeneTools.addCustomGeneToCatalog({
        name: geneName,
        type: geneType,
        superType: geneType === "recessive" ? "visual" : superType,
        allelicGroup: allelicGroup
    });

    currentGenes = currentGenes.filter(currentGene =>
        currentGene.name.toLowerCase() !== savedGene.name.toLowerCase()
    );

    currentGenes.push({
        name: savedGene.name,
        type: savedGene.type,
        copies: 1
    });

    geneInput.value = "";
    document.getElementById("customAllelicGroup").value = "";
    setupGeneOptions();
    renderGeneList();
    updateGeneButtons();
}

function removeGene(index) {
    currentGenes.splice(index, 1);
    renderGeneList();
}

// Once a possible het proves out it becomes an ordinary het: the odds tag goes
// away but the gene stays, so no retyping is needed.
function proveGene(index) {
    const gene = currentGenes[index];

    if (!gene) {
        return;
    }

    const { hetOdds, ...provenGene } = gene;
    currentGenes[index] = provenGene;
    renderGeneList();
}

function renderGeneList() {
    const geneList = document.getElementById("geneList");

    if (currentGenes.length === 0) {
        geneList.innerHTML = `
            <span class="gene-pill">No genes entered</span>
        `;
        renderPhotoGallery();
        updateBananaMakerField();
        return;
    }

    geneList.innerHTML = currentGenes
        .map((gene, index) => ({ gene, index }))
        .sort((left, right) => window.GeneTools.compareGenesForDisplay(left.gene, right.gene))
        .map(({ gene, index }) => {
            const possibleHet = Boolean(window.GeneTools.getPossibleHetOdds(gene));

            return `
        <span class="gene-pill ${window.GeneTools.getStoredGenePillClass(gene)}">
            ${getGeneDescription(gene)}
            ${possibleHet
                ? `<button type="button" class="gene-remove-button" onclick="proveGene(${index})" title="Mark as a proven het">
                Proven
            </button>`
                : ""}
            <button type="button" class="gene-remove-button" onclick="removeGene(${index})">
                x
            </button>
        </span>
    `;
        }).join("");

    // The gallery files photos by genotype, so adding or removing a gene
    // changes whether each thumbnail can be published.
    renderPhotoGallery();
    updateBananaMakerField();
}

// ---- Banana / Coral Glow maker -------------------------------------------
//
// The maker is not a gene of its own: a male Banana or Coral Glow throws mostly
// one sex, and which one follows his own parents. The form fills it in from the
// dam and sire and still lets the keeper override it, because a keeper who has
// bred the animal knows better than a rule.

let bananaMakerChosen = false;
let bananaMakerAutoFilled = false;

function getFormParentSnake(selectId) {
    const select = document.getElementById(selectId);

    if (!select || !select.value) {
        return null;
    }

    return snakes.find(candidate => candidate && candidate.id === select.value) || null;
}

function getParentSelectLabel(selectId) {
    const select = document.getElementById(selectId);

    if (!select || !select.value || select.selectedIndex < 0) {
        return "";
    }

    return select.options[select.selectedIndex]?.textContent || "";
}

function getFormBananaMakerState() {
    if (!window.BananaMaker) {
        return null;
    }

    return window.BananaMaker.deriveMaker({
        sex: document.getElementById("sexInput")?.value || "Unknown",
        genes: currentGenes,
        morph: document.getElementById("snakeIDInput")?.value || "",
        dam: getFormParentSnake("damInput"),
        sire: getFormParentSnake("sireInput"),
        damLabel: getParentSelectLabel("damInput"),
        sireLabel: getParentSelectLabel("sireInput")
    });
}

function useParentageMaker() {
    const state = getFormBananaMakerState();
    const select = document.getElementById("bananaMakerInput");

    if (!state || !state.maker || !select) {
        return;
    }

    select.value = state.maker;
    bananaMakerChosen = true;
    bananaMakerAutoFilled = false;
    updateBananaMakerField();
}

function setBananaMakerChoice(value) {
    const select = document.getElementById("bananaMakerInput");

    if (select && select.value !== value) {
        select.value = value;
    }

    bananaMakerChosen = true;
    bananaMakerAutoFilled = false;
    updateBananaMakerField();
}

function updateBananaMakerField() {
    const block = document.getElementById("bananaMakerBlock");
    const select = document.getElementById("bananaMakerInput");
    const hint = document.getElementById("bananaMakerHint");

    if (!block || !select || !hint || !window.BananaMaker) {
        return;
    }

    const isBananaMale = window.BananaMaker.isMaleBanana({
        sex: document.getElementById("sexInput")?.value || "Unknown",
        genes: currentGenes,
        morph: document.getElementById("snakeIDInput")?.value || ""
    });

    block.hidden = !isBananaMale;

    if (!isBananaMale) {
        hint.textContent = "";
        return;
    }

    const state = getFormBananaMakerState();
    const derivedMaker = state ? state.maker : "";

    // A value the form filled in follows the parents when they change (including
    // back to no maker); a value the keeper picked is never overwritten.
    if (!bananaMakerChosen && bananaMakerAutoFilled && select.value !== derivedMaker) {
        select.value = derivedMaker;
    }

    if (!bananaMakerChosen && !select.value && derivedMaker) {
        select.value = derivedMaker;
        bananaMakerAutoFilled = true;
    }

    const current = window.BananaMaker.normalizeMaker(select.value);
    const description = window.BananaMaker.describeMaker(current);
    const pieces = [];

    if (current && current === derivedMaker) {
        pieces.push(state.note);
        pieces.push(description.offspring);
    } else if (current) {
        pieces.push(`Recorded as a ${description.label.toLowerCase()}.`);
        pieces.push(description.offspring);

        if (derivedMaker) {
            pieces.push(`Its parents point to a ${window.BananaMaker.describeMaker(derivedMaker).label.toLowerCase()} instead.`);
        }
    } else if (derivedMaker) {
        pieces.push(`No maker recorded; its parents point to a ${window.BananaMaker.describeMaker(derivedMaker).label.toLowerCase()}.`);
    } else if (state && state.note) {
        pieces.push(state.note);
    } else {
        pieces.push("Only a male Banana or Coral Glow is a maker: a Banana dam makes him a female maker, a Banana sire a male maker. Record the parents, or pick one by hand.");
    }

    hint.textContent = pieces.filter(Boolean).join(" ");

    if (derivedMaker && derivedMaker !== current) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "gene-action-button maker-use-parentage";
        button.textContent = "Use parentage";
        button.addEventListener("click", useParentageMaker);
        hint.appendChild(document.createTextNode(" "));
        hint.appendChild(button);
    }
}

// Runs after the parent selects are filled, so a saved record can show the
// maker its own parents point to without the keeper opening the money section.
function initBananaMakerField() {
    const select = document.getElementById("bananaMakerInput");

    if (!select || !window.BananaMaker) {
        return;
    }

    const snake = editingIndex !== null && snakes[editingIndex] ? snakes[editingIndex] : null;

    select.value = window.BananaMaker.normalizeMaker(snake ? snake.bananaMaker : "");
    bananaMakerChosen = false;
    bananaMakerAutoFilled = false;
    updateBananaMakerField();
}

function updateImagePreview() {
    const imageInput = document.getElementById("imageInput");
    const imagePreview = document.getElementById("imagePreview");
    imagePreview.src = imageInput.value || "Images/TheSnakeRoom.jpg";
}

// ---- Photo gallery ---------------------------------------------------------

const DEFAULT_PHOTO_HINT = "Pick a photo from this device, or use Take Photo on a phone. Photos are shrunk, uploaded to your cloud storage, and added to the gallery below.";

let currentPhotos = [];

function setPhotoStatus(message, isError = false) {
    const status = document.getElementById("photoUploadStatus");

    if (!status) return;

    status.textContent = message;
    status.classList.toggle("import-error", isError);
}

async function compressFileToDataUrl(file) {
    let blob = file;

    if (window.CloudSync && typeof window.CloudSync.compressImageToJpeg === "function") {
        try {
            blob = await window.CloudSync.compressImageToJpeg(file);
        } catch (error) {
            blob = file;
        }
    }

    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Could not read that file."));
        reader.readAsDataURL(blob);
    });
}

async function savePhotoAsDataUrl(file, reason) {
    const keepLocal = confirm(
        reason + "\n\n" +
        "Keep this photo on this device only? It will not be in your cloud backup " +
        "until you're signed in and online - the app syncs automatically."
    );

    if (!keepLocal) {
        setPhotoStatus("Photo not added.");
        return;
    }

    setPhotoStatus("Preparing photo for this device\u2026");

    const dataUrl = await compressFileToDataUrl(file);

    currentPhotos.push({ url: dataUrl, addedAt: new Date().toISOString() });
    syncMainPhotoField();
    setPhotoStatus("Photo saved on this device only. Photos added while signed in and online are uploaded to the cloud automatically.");
}

function renderPhotoGallery() {
    const gallery = document.getElementById("photoGallery");

    if (!gallery) return;

    if (currentPhotos.length === 0) {
        gallery.innerHTML = `<p class="empty-message">No photos yet. Add one above.</p>`;
        return;
    }

    const states = photoStates();

    gallery.innerHTML = currentPhotos.map((photo, index) => {
        const added = photo.addedAt ? new Date(photo.addedAt).toLocaleDateString() : "Date unknown";
        const isMain = index === 0;
        const state = states[index] || { cloud: true, published: false, canPublish: false, reason: "" };

        // Publish, take the photo out again, or (for a photo that never made it
        // to the cloud) upload it — one honest action per picture.
        const shareAction = state.published
            ? `<button type="button" class="gene-remove-button" onclick="unpublishPhotoFromForm(${index})">Unpublish</button>`
            : state.cloud
                ? `<button type="button" class="gene-action-button" onclick="publishPhotoFromForm(${index})" ${state.canPublish ? "" : "disabled"}>Publish</button>`
                : `<button type="button" class="gene-action-button" onclick="uploadPhotoFromForm(${index})">Upload</button>`;
        const note = state.reason && state.cloud ? `<span class="photo-note">${state.reason}</span>` : "";

        return `
            <div class="photo-gallery-item${isMain ? " main" : ""}">
                <img src="${photo.url}" alt="Snake photo ${index + 1}" loading="lazy"
                    onerror="this.onerror=null;this.src='Images/TheSnakeRoom.jpg'">
                <div class="photo-badges">
                    ${isMain ? `<span class="photo-main-badge">Main</span>` : ""}
                    ${state.published ? `<span class="photo-gallery-badge is-published">In gallery</span>` : ""}
                    ${state.cloud ? "" : `<span class="photo-gallery-badge is-local">Device only</span>`}
                </div>
                <span class="photo-date">${added}</span>
                <div class="photo-thumb-actions">
                    ${shareAction}
                    ${isMain ? "" : `<button type="button" class="gene-action-button" onclick="makePhotoMain(${index})">Make Main</button>`}
                    <button type="button" class="gene-remove-button" onclick="removePhoto(${index})">Remove</button>
                </div>
                ${note}
            </div>
        `;
    }).join("");
}

function syncMainPhotoField() {
    const imageInput = document.getElementById("imageInput");

    imageInput.value = currentPhotos.length > 0 ? currentPhotos[0].url : "";
    updateImagePreview();
    renderPhotoGallery();
}

function seedPhotosFromSnake(snake) {
    if (Array.isArray(snake.photos)) {
        currentPhotos = snake.photos
            .filter(photo => photo && photo.url)
            .map(photo => ({ url: photo.url, addedAt: photo.addedAt || null }));
        return;
    }

    // Older records keep a single image string. Treat it as the main photo.
    currentPhotos = snake.image ? [{ url: snake.image, addedAt: null }] : [];
}

function makePhotoMain(index) {
    if (index <= 0 || index >= currentPhotos.length) return;

    const [photo] = currentPhotos.splice(index, 1);
    currentPhotos.unshift(photo);
    syncMainPhotoField();
}

function removePhoto(index) {
    const photo = currentPhotos[index];

    if (!photo) return;

    const stillShared = publishedPhotoRows.has(photo.url);
    const question = stillShared
        ? "Remove this photo from the snake? It stays in the shared Morph Gallery \u2014 press Unpublish first if you want it gone from there too."
        : "Remove this photo from the snake?";

    if (!confirm(question)) return;

    currentPhotos.splice(index, 1);

    // Best effort: delete the file from cloud storage too (skipped when
    // another snake still points at the same photo).
    if (window.CloudSync && typeof window.CloudSync.deleteSnakePhoto === "function") {
        window.CloudSync.deleteSnakePhoto(photo.url);
    }

    syncMainPhotoField();
}

// A camera upload on a phone can take a while. Saving used to refuse while one
// was in flight and leave the keeper with a photo that never arrived, so the
// upload is tracked and the save waits for it instead.
const pendingPhotoUploads = new Set();

function trackPhotoUpload(work) {
    pendingPhotoUploads.add(work);

    const done = () => pendingPhotoUploads.delete(work);

    work.then(done, done);

    return work;
}

async function waitForPhotoUploads() {
    if (pendingPhotoUploads.size === 0) return;

    setPhotoStatus("Waiting for the photo to finish uploading\u2026");
    await Promise.allSettled([...pendingPhotoUploads]);
}

function handlePhotoFileChange(event) {
    const input = event.target;
    const file = input.files && input.files[0];

    if (!file) return;

    // Reset so picking the exact same file again still fires a change event.
    input.value = "";

    trackPhotoUpload(processPhotoFile(file));
}

async function processPhotoFile(file) {
    if (window.SnakePlans && window.SnakePlans.ready) {
        await window.SnakePlans.ready;
    }
    const limit = (window.CloudSync && typeof window.CloudSync.getPhotoLimit === "function")
        ? window.CloudSync.getPhotoLimit()
        : Infinity;

    if (currentPhotos.length >= limit) {
        alert(`Your plan allows ${limit} photo${limit === 1 ? "" : "s"} per snake. Upgrading the plan adds more photo slots.`);
        return;
    }

    const imageInput = document.getElementById("imageInput");
    const objectUrl = URL.createObjectURL(file);

    imageInput.value = objectUrl;
    updateImagePreview();

    if (!window.CloudSync || typeof window.CloudSync.uploadSnakePhotoFile !== "function") {
        await savePhotoAsDataUrl(file, "The cloud sync helper did not load on this page.");
        return;
    }

    setPhotoStatus("Shrinking and uploading photo\u2026");

    try {
        const url = await window.CloudSync.uploadSnakePhotoFile(file);

        URL.revokeObjectURL(objectUrl);
        currentPhotos.push({ url, addedAt: new Date().toISOString() });
        syncMainPhotoField();
        setPhotoStatus("Photo added to the gallery. Press Save Snake to keep it.");
    } catch (error) {
        const message = error && error.message ? error.message : String(error);

        if (message === "Not signed in." || message.includes("No Supabase connection")) {
            await savePhotoAsDataUrl(file, message);
            return;
        }

        URL.revokeObjectURL(objectUrl);

        // The upload failed for some other reason (storage not set up, bad
        // connection). The photo itself is fine, so keep it on the device
        // instead of throwing away the only copy the keeper has.
        const cleanMessage = message.replace(/\.+$/, "");
        let deviceUrl = "";

        try {
            deviceUrl = await compressFileToDataUrl(file);
        } catch (readError) {
            deviceUrl = "";
        }

        if (deviceUrl) {
            currentPhotos.push({ url: deviceUrl, addedAt: new Date().toISOString() });
            syncMainPhotoField();
            setPhotoStatus(`Photo kept on this device only: ${cleanMessage}. Press Upload on the photo when that is fixed.`, true);
            return;
        }

        syncMainPhotoField();
        setPhotoStatus(`Photo upload failed: ${cleanMessage}. The photo was not added.`, true);
    }
}

// ---- Publish / upload each photo -------------------------------------------
// The shared gallery is optional and additive: a snake saves whether or not a
// photo goes with it. Each thumbnail carries its own action, because the photo
// a keeper wants to share is not always the main one.

// url -> gallery row id, for the photos this keeper has already published.
const publishedPhotoRows = new Map();

function formSnakeForPublish() {
    return {
        name: document.getElementById("nameInput").value.trim(),
        genes: currentGenes
    };
}

function photoStates() {
    if (!window.MorphGallery || typeof window.MorphGallery.photoPublishStates !== "function") {
        return currentPhotos.map(photo => ({
            url: photo.url,
            cloud: /^https?:\/\//i.test(photo.url),
            published: false,
            canPublish: false,
            reason: ""
        }));
    }

    return window.MorphGallery.photoPublishStates({
        urls: currentPhotos.map(photo => photo.url),
        genes: currentGenes,
        publishedUrls: new Set(publishedPhotoRows.keys())
    });
}

// The gallery remembers who published what; asking once keeps every thumbnail
// honest about Publish vs Unpublish without a request per photo.
async function loadPublishedPhotoRows() {
    if (!window.MorphGallery || typeof window.MorphGallery.fetchMine !== "function") {
        return;
    }

    try {
        const rows = await window.MorphGallery.fetchMine();

        publishedPhotoRows.clear();
        (rows || []).forEach(row => {
            if (row && row.photoUrl && row.id) {
                publishedPhotoRows.set(row.photoUrl, row.id);
            }
        });
        renderPhotoGallery();
    } catch (error) {
        // Offline, or the gallery is not set up: the photos are still fine.
    }
}

async function publishPhotoFromForm(index) {
    const photo = currentPhotos[index];

    if (!photo) return;

    if (!window.MorphGallery || typeof window.MorphGallery.publish !== "function") {
        setPhotoStatus("The morph gallery helper did not load on this page.", true);
        return;
    }

    setPhotoStatus("Publishing photo to the shared gallery\u2026");

    try {
        const saved = await window.MorphGallery.publish({
            snake: formSnakeForPublish(),
            photoUrl: photo.url
        });

        if (saved && saved.id) {
            publishedPhotoRows.set(photo.url, saved.id);
        }

        setPhotoStatus("Published. Every keeper's calculator can use this photo now.");
    } catch (error) {
        setPhotoStatus(error && error.message ? error.message : String(error), true);
    }

    renderPhotoGallery();
}

// A snake marked Available is stock, and stock photos belong in the shared
// Morph Gallery so a buyer browsing that morph finds a picture of it. Only the
// genotype travels: the gallery row carries the morph and the photo, never the
// animal's name or any other record. Signed out, offline or an unpublished
// gallery simply skips; the listing still saves.
async function publishListingPhotos(snake) {
    if (!snake || snake.status !== "Available") {
        return;
    }

    if (!window.MorphGallery || typeof window.MorphGallery.publish !== "function") {
        return;
    }

    const urls = typeof window.MorphGallery.photoUrlsForSnake === "function"
        ? window.MorphGallery.photoUrlsForSnake(snake)
        : [];

    for (const photoUrl of urls) {
        if (!/^https?:\/\//i.test(photoUrl)) {
            continue;
        }

        try {
            await window.MorphGallery.publish({ snake, photoUrl });
        } catch (error) {
            // Not signed in, offline, or the gallery table is not created yet.
        }
    }
}

async function unpublishPhotoFromForm(index) {
    const photo = currentPhotos[index];
    const rowId = photo ? publishedPhotoRows.get(photo.url) : "";

    if (!photo) return;

    if (!rowId) {
        setPhotoStatus("That photo is not in the shared gallery.", true);
        renderPhotoGallery();
        return;
    }

    if (!confirm("Take this photo out of the shared gallery? It stays on this snake.")) {
        return;
    }

    setPhotoStatus("Removing the photo from the shared gallery\u2026");

    try {
        await window.MorphGallery.remove(rowId);
        publishedPhotoRows.delete(photo.url);
        setPhotoStatus("Removed from the shared gallery. The photo stays on this snake.");
    } catch (error) {
        setPhotoStatus(error && error.message ? error.message : String(error), true);
    }

    renderPhotoGallery();
}

// A photo taken while signed out, or whose upload failed, is saved on this
// device as a data URL. This is the way back: upload it now and swap the record
// over to the cloud URL, keeping its place in the gallery.
async function uploadPhotoFromForm(index) {
    const photo = currentPhotos[index];

    if (!photo) return;

    if (!window.CloudSync || typeof window.CloudSync.uploadSnakePhotoDataUrl !== "function") {
        setPhotoStatus("Cloud upload is not available on this page.", true);
        return;
    }

    setPhotoStatus("Uploading the photo to your cloud storage\u2026");

    try {
        const url = await window.CloudSync.uploadSnakePhotoDataUrl(photo.url);

        photo.url = url;
        photo.addedAt = photo.addedAt || new Date().toISOString();
        syncMainPhotoField();
        setPhotoStatus("Photo uploaded to the cloud. Press Save Snake to keep the change.");
    } catch (error) {
        setPhotoStatus(`Photo upload failed: ${error && error.message ? error.message : String(error)}`, true);
    }
}

// Saving is the last chance to get device-only photos into the cloud, so a
// phone photo that never uploaded heals itself the next time the keeper saves
// while signed in. A failure here leaves the photo exactly as it was.
async function uploadDeviceOnlyPhotos() {
    if (!window.CloudSync || typeof window.CloudSync.uploadSnakePhotoDataUrl !== "function") {
        return;
    }

    const pending = currentPhotos.filter(photo => /^data:/i.test(photo.url));

    if (pending.length === 0) {
        return;
    }

    const session = window.CloudSync.getSession ? await window.CloudSync.getSession() : null;

    if (!session) {
        return;
    }

    setPhotoStatus(`Uploading ${pending.length} photo${pending.length === 1 ? "" : "s"} saved on this device\u2026`);

    let uploaded = 0;

    for (const photo of pending) {
        try {
            photo.url = await window.CloudSync.uploadSnakePhotoDataUrl(photo.url);
            uploaded += 1;
        } catch (error) {
            // It stays a device photo; the thumbnail keeps saying so.
        }
    }

    if (uploaded > 0) {
        syncMainPhotoField();
        setPhotoStatus(`${uploaded} photo${uploaded === 1 ? "" : "s"} uploaded to the cloud.`);
    }
}

// ---- QR deep-link recovery -------------------------------------------------
// Bin-card QRs open snake-form.html?uid=... . If this device does not hold
// that snake (fresh phone, or it has not pulled recently), offer to pull the
// collection from the cloud and reopen the snake instead of showing Add mode.

function showQrSnakeReport(html) {
    const report = document.getElementById("qrSnakeReport");

    if (!report) return;

    report.innerHTML = html;
    report.style.display = "block";
}

function bindQrPullButton() {
    const button = document.getElementById("qrPullButton");

    if (button) {
        button.addEventListener("click", pullAndOpenRequestedSnake);
    }
}

// Kept for the QR deep-link flow: recovery now just needs the auto-sync pull.
async function pullFreshDataAndReload() {
    const result = await window.CloudSync.pullCore({ silent: true });

    if (result === "pulled" && requestedUid &&
        window.SnakeData.findSnakeIndexById(window.SnakeData.loadSnakesWithIds([]), requestedUid) >= 0) {
        window.location.reload();
        return true;
    }

    return false;
}

async function pullAndOpenRequestedSnake() {
    showQrSnakeReport("Pulling your collection from the cloud\u2026");

    try {
        await window.CloudSync.pullSnapshot();

        const freshSnakes = window.SnakeData.loadSnakesWithIds([]);

        if (requestedUid && window.SnakeData.findSnakeIndexById(freshSnakes, requestedUid) >= 0) {
            window.location.reload();
            return;
        }

        showQrSnakeReport(
            "Pull finished, but that snake is still not on this device. Either you were offline, " +
            "or the card is old and the snake was re-created. " +
            "<a href=\"snakes.html\">Open the Collection</a> to find the right snake, then print fresh cards."
        );
    } catch (error) {
        showQrSnakeReport(
            `Pull failed: ${error.message}. Reconnect to the internet, then scan the card again.`
        );
    }
}

async function recoverMissingUidSnake() {
    const title = document.getElementById("formPageTitle");

    if (title) {
        title.textContent = "Snake Not On This Device";
    }

    try {
        if (!window.CloudSync || typeof window.CloudSync.getSession !== "function") {
            showQrSnakeReport(`This snake is not in this device's data yet, and the cloud sync helper did not load. Reload the page once you're online, then scan the card again.`);
            return;
        }

        const settings = window.CloudSync.readSettings();

        if (!settings.supabaseUrl || !settings.supabaseKey) {
            showQrSnakeReport(`This snake is not in this device's data yet, and no cloud connection is saved. Connect to the internet to sync automatically. If it still does not appear, open the login page and sign in once.`);
            return;
        }

        const session = await window.CloudSync.getSession();

        if (!session) {
            showQrSnakeReport(`This snake is not in this device's data yet. Sign in once on the login page (reached from Home), then scan the card again \u2014 recovery will pull it automatically.`);
            return;
        }

        showQrSnakeReport(`This snake lives in your cloud backup but is not on this device yet. Pulling your collection now\u2026`);

        const recovered = await pullFreshDataAndReload();

        if (!recovered) {
            showQrSnakeReport(`Pull finished, but that snake is still not on this device. The card may be old, or the snake was re-created. <a href="snakes.html">Open the Collection</a> to find the right snake.`);
        }
    } catch (error) {
        showQrSnakeReport(`Could not reach the cloud to look for this snake: ${error.message}. Reconnect to the internet, then scan again.`);
    }
}

// ---- Collapsible sections -------------------------------------------------
//
// The record is long, so every top-level section folds away. The folded state
// is remembered on this device only: it is a reading preference, not collection
// data, so it does not ride along in the cloud snapshot.

const SECTION_STATE_KEY = "snakeFormSectionState";
const collapsedSectionRefs = new Map();

function sectionKeyFromTitle(title) {
    return String(title || "section")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "section";
}

function readCollapsedSections() {
    try {
        const parsed = JSON.parse(localStorage.getItem(SECTION_STATE_KEY));
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (error) {
        return {};
    }
}

function saveCollapsedSections(state) {
    try {
        localStorage.setItem(SECTION_STATE_KEY, JSON.stringify(state));
    } catch (error) {
        // Private mode: the sections simply open next visit.
    }
}

function setSectionCollapsed(ref, collapsed) {
    ref.section.classList.toggle("is-collapsed", collapsed);
    ref.button.setAttribute("aria-expanded", collapsed ? "false" : "true");
    ref.body.hidden = collapsed;

    const state = readCollapsedSections();

    if (collapsed) {
        state[ref.key] = true;
    } else {
        delete state[ref.key];
    }

    saveCollapsedSections(state);
}

function setAllSnakeSectionsCollapsed(collapsed) {
    collapsedSectionRefs.forEach(ref => setSectionCollapsed(ref, collapsed));
}

function expandSectionContaining(element) {
    if (!element) {
        return;
    }

    const section = element.closest(".form-section");

    if (!section) {
        return;
    }

    collapsedSectionRefs.forEach(ref => {
        if (ref.section === section) {
            setSectionCollapsed(ref, false);
        }
    });
}

function expandSnakeSectionFromHash() {
    const hash = window.location.hash.replace("#", "");

    if (!hash) {
        return;
    }

    expandSectionContaining(document.getElementById(hash));
}

function setupCollapsibleSections() {
    const savedState = readCollapsedSections();

    document.querySelectorAll(".snake-form-page > .form-section").forEach(section => {
        const heading = section.querySelector("h3");

        if (!heading) {
            return;
        }

        const title = heading.textContent.trim();
        const key = sectionKeyFromTitle(title);
        const body = document.createElement("div");
        body.className = "form-section-body";
        body.id = `sectionBody-${key}`;

        // Move everything after the heading into the collapsible body.
        const nodes = [];
        let node = heading.nextSibling;

        while (node) {
            nodes.push(node);
            node = node.nextSibling;
        }

        nodes.forEach(item => body.appendChild(item));

        const button = document.createElement("button");
        button.type = "button";
        button.className = "form-section-toggle";
        button.id = `sectionToggle-${key}`;
        button.setAttribute("aria-controls", body.id);
        button.setAttribute("aria-expanded", "true");
        button.innerHTML = `
            <span class="form-section-title"></span>
            <span class="form-section-chevron" aria-hidden="true">\u25be</span>
        `;
        button.querySelector(".form-section-title").textContent = title;

        section.insertBefore(button, heading);
        heading.remove();
        section.appendChild(body);

        const ref = { key, section, button, body };
        collapsedSectionRefs.set(key, ref);
        button.addEventListener("click", () => setSectionCollapsed(ref, !section.classList.contains("is-collapsed")));

        if (savedState[key]) {
            setSectionCollapsed(ref, true);
        }
    });
}

window.expandAllSnakeSections = function () {
    setAllSnakeSectionsCollapsed(false);
};

window.collapseAllSnakeSections = function () {
    setAllSnakeSectionsCollapsed(true);
};

// The retirement block only exists for the two retired statuses. Filling the
// date on the first selection saves a step without inventing a date for records
// that were already archived before this field existed.
function updateRetirementFields(fillDate = false) {
    const statusInput = document.getElementById("statusInput");
    const block = document.getElementById("retirementFields");

    if (!statusInput || !block) {
        return;
    }

    const isRetired = window.SnakeData.isRetiredStatus(statusInput.value);
    block.hidden = !isRetired;

    if (isRetired && fillDate) {
        const dateInput = document.getElementById("retiredDateInput");

        if (dateInput && !dateInput.value) {
            dateInput.value = window.getTodayText();
        }
    }
}

// ---- Physical defects -----------------------------------------------------
//
// The catalog lives in defect-helpers.js so the snake form, the hatchling
// editor and the scorecard agree on the names. Ticking a box is how a defect is
// recorded, so an animal with no tick is treated as clean.

function setupDefectOptions() {
    const container = document.getElementById("defectOptions");

    if (!container || !window.SnakeDefects) {
        return;
    }

    container.innerHTML = window.SnakeDefects.DEFECTS.map(defect => `
        <label class="defect-option" title="${escapeMoneyText(defect.note)}">
            <input type="checkbox" value="${defect.key}">
            <span>${escapeMoneyText(defect.label)}</span>
        </label>
    `).join("");
}

function setSelectedDefects(snake) {
    const selected = window.SnakeDefects ? window.SnakeDefects.keys(snake || {}) : [];

    document.querySelectorAll("#defectOptions input[type=\"checkbox\"]").forEach(input => {
        input.checked = selected.includes(input.value);
    });

    const noteInput = document.getElementById("defectNoteInput");

    if (noteInput) {
        noteInput.value = (snake && snake.defectNote) || "";
    }
}

function getSelectedDefects() {
    return [...document.querySelectorAll("#defectOptions input[type=\"checkbox\"]:checked")]
        .map(input => input.value)
        .filter(Boolean);
}

function fillFormForEdit() {
    const photoFileInput = document.getElementById("photoFileInput");

    if (photoFileInput) {
        photoFileInput.value = "";
    }

    setPhotoStatus(DEFAULT_PHOTO_HINT);
    pendingFeedingHold = null;

    if (editingIndex === null || !snakes[editingIndex]) {
        document.getElementById("formPageTitle").textContent = "Add Snake";

        if (requestedUidMissing) {
            recoverMissingUidSnake();
        }

        document.getElementById("feedingIntervalInput").value = "14";
        document.getElementById("binNumberInput").value = "";
        document.getElementById("retiredDateInput").value = "";
        document.getElementById("retiredReasonInput").value = "";
        document.getElementById("retiredNoteInput").value = "";
        setSelectedDefects({});
        currentGenes = [];
        currentWeightHistory = [];
        currentFeedingHistory = [];
        currentShedHistory = [];
        currentHealthHistory = [];
        currentPhotos = [];
        [
            "quarantineStartInput",
            "quarantineEndInput",
            "quarantineReasonInput",
            "quarantineNotesInput",
            "quarantineReleasedDateInput"
        ].forEach(id => {
            const input = document.getElementById(id);
            if (input) input.value = "";
        });
        const releasedInput = document.getElementById("quarantineReleasedInput");
        if (releasedInput) releasedInput.checked = false;
        const healthDateInput = document.getElementById("healthDateInput");
        if (healthDateInput && window.SnakeHealth) healthDateInput.value = window.SnakeHealth.todayText();
        renderGeneList();
        updateFeederSuggestion();
        updateImagePreview();
        renderPhotoGallery();
        renderWeightHistory({ weight: "", weightHistory: [] });
        renderFeedingHistory({ feedingHistory: [] });
        renderShedHistory({ shedHistory: [] });
        renderHealthHistory({ healthHistory: [] });
        renderQuarantineStatus();
        renderFeedingHoldNotice();
        renderBreedingHistory(null);
        updateFeedingReasonVisibility(document.getElementById("feedingResultInput").value);
        updateWeightClutchLink(null);
        return;
    }

    const snake = snakes[editingIndex];

    document.getElementById("formPageTitle").textContent = `Edit ${snake.name}`;
    document.getElementById("nameInput").value = snake.name || "";
    document.getElementById("snakeIDInput").value = window.SnakeData.getSnakeCollectionId(snake);
    document.getElementById("binNumberInput").value = snake.binNumber || "";
    document.getElementById("sexInput").value = snake.sex || "Unknown";
    document.getElementById("statusInput").value = snake.status || "Holdback";
    document.getElementById("weightInput").value = snake.weight || "";
    document.getElementById("hatchDateInput").value = snake.hatchDate || "";
    document.getElementById("hatchYearInput").value = snake.hatchYear || "";
    document.getElementById("acquiredDateInput").value = snake.acquiredDate || "";
    document.getElementById("lastFedInput").value = snake.lastFed || "";
    document.getElementById("feedingIntervalInput").value = snake.feedingIntervalDays || "7";
    document.getElementById("feederSizeInput").value = snake.feederSize || "";
    document.getElementById("imageInput").value = snake.image || "";
    document.getElementById("retiredDateInput").value = snake.retiredDate || "";
    document.getElementById("retiredReasonInput").value = snake.retiredReason || "";
    document.getElementById("retiredNoteInput").value = snake.retiredNote || "";
    setSelectedDefects(snake);

    currentGenes = Array.isArray(snake.genes) ? [...snake.genes] : [];
    currentWeightHistory = Array.isArray(snake.weightHistory) ? [...snake.weightHistory] : [];
    currentFeedingHistory = Array.isArray(snake.feedingHistory) ? [...snake.feedingHistory] : [];
    currentShedHistory = Array.isArray(snake.shedHistory) ? [...snake.shedHistory] : [];
    currentHealthHistory = Array.isArray(snake.healthHistory) ? [...snake.healthHistory] : [];
    document.getElementById("quarantineStartInput").value = snake.quarantineStart || "";
    document.getElementById("quarantineEndInput").value = snake.quarantineEnd || "";
    document.getElementById("quarantineReasonInput").value = snake.quarantineReason || "";
    document.getElementById("quarantineNotesInput").value = snake.quarantineNotes || "";
    document.getElementById("quarantineReleasedInput").checked = Boolean(snake.quarantineReleased);
    document.getElementById("quarantineReleasedDateInput").value = snake.quarantineReleasedDate || "";
    if (window.SnakeHealth) {
        document.getElementById("healthDateInput").value = window.SnakeHealth.todayText();
    }
    seedPhotosFromSnake(snake);

    renderGeneList();
    updateFeederSuggestion();
    updateImagePreview();
    renderPhotoGallery();
    renderFeedingHistory({ feedingHistory: currentFeedingHistory });
    renderWeightHistory({ weight: snake.weight, weightHistory: currentWeightHistory });
    renderShedHistory({ shedHistory: currentShedHistory });
    renderHealthHistory({ healthHistory: currentHealthHistory });
    renderQuarantineStatus();
    renderFeedingHoldNotice();
    renderBreedingHistory(snake);
    updateFeedingReasonVisibility(document.getElementById("feedingResultInput").value);
    updateWeightClutchLink(snake);
}

// ---- Breeding history -----------------------------------------------------
//
// A record page is where the keeper looks at one animal, so show every pair it
// has been part of, including closed pairs and pairs already converted to a
// clutch. A converted pair is still a pair record: it holds the pairing dates,
// while the clutch owns the egg count and hatch results. Both are listed.

function getBreedingSnake(referenceId, fallbackIndex) {
    const directMatch = referenceId
        ? window.SnakeData.getSnakeByReference(snakes, referenceId)
        : null;

    if (directMatch) {
        return directMatch;
    }

    const index = Number(fallbackIndex);

    return Number.isInteger(index) && index >= 0 ? snakes[index] || null : null;
}

function getBreedingSnakeId(referenceId, fallbackIndex) {
    const directId = String(referenceId || "").trim();
    const directMatch = directId
        ? window.SnakeData.getSnakeByReference(snakes, directId)
        : null;

    if (directMatch && directMatch.id) {
        return directMatch.id;
    }

    const fallbackSnake = getBreedingSnake("", fallbackIndex);

    return fallbackSnake && fallbackSnake.id ? fallbackSnake.id : directId;
}

function recordIncludesSnake(record, snakeId) {
    return getBreedingSnakeId(record.femaleSnakeId, record.femaleIndex) === snakeId
        || getBreedingSnakeId(record.maleSnakeId, record.maleIndex) === snakeId;
}

function getBreedingPairingDates(record) {
    const entries = Array.isArray(record.pairings) ? record.pairings : [];
    const dates = entries
        .map(entry => typeof entry === "string" ? entry : entry && entry.date)
        .filter(Boolean);

    if (dates.length === 0 && record.pairingDate) {
        dates.push(record.pairingDate);
    }

    return [...new Set(dates)].sort();
}

function getBreedingPartnerInfo(record, snakeId) {
    const femaleId = getBreedingSnakeId(record.femaleSnakeId, record.femaleIndex);
    const isDam = femaleId === snakeId;

    return {
        role: isDam ? "Dam" : "Sire",
        partner: isDam
            ? getBreedingSnake(record.maleSnakeId, record.maleIndex)
            : getBreedingSnake(record.femaleSnakeId, record.femaleIndex)
    };
}

function getBreedingPairStatus(pair) {
    if (pair.clutchId) {
        return { key: "converted", label: `Converted to ${pair.clutchId}` };
    }

    if (pair.closedAt) {
        return { key: "closed", label: `Closed ${pair.closedAt}` };
    }

    if (pair.eggsLaidDate) {
        return { key: "active", label: "Active \u00b7 eggs laid" };
    }

    if (pair.ovulationObserved || pair.ovulationDate) {
        return { key: "active", label: "Active \u00b7 ovulated" };
    }

    return { key: "active", label: "Active" };
}

function getBreedingPairSortDate(pair) {
    const pairingDates = getBreedingPairingDates(pair);

    return pair.closedAt
        || pair.eggsLaidDate
        || pair.ovulationDate
        || pair.preLayShedDate
        || pairingDates[pairingDates.length - 1]
        || "";
}

function getClutchSortDate(clutch) {
    return clutch.hatchedDate || clutch.laidDate || "";
}

function breedingHistoryFact(label, value) {
    return `
        <p class="breeding-history-fact">
            <span>${escapeMoneyText(label)}</span>
            <strong>${escapeMoneyText(value || "Not recorded")}</strong>
        </p>
    `;
}

function breedingHistoryPartnerText(info) {
    const partner = info.partner;

    if (!partner) {
        return "Unknown snake (no longer in the collection)";
    }

    return `${partner.name || "Unnamed"} - ${window.SnakeData.getSnakeIdentityText(partner)}`;
}

// The partner is another animal on file, so its name opens that record.
function breedingHistoryPartnerHtml(info) {
    if (!info.partner) {
        return escapeMoneyText(breedingHistoryPartnerText(info));
    }

    return window.SnakeData.getSnakeLinkHtml(info.partner, { label: breedingHistoryPartnerText(info) });
}

function breedingHistoryPairCard(pair, snakeId) {
    const partnerInfo = getBreedingPartnerInfo(pair, snakeId);
    const status = getBreedingPairStatus(pair);
    const pairingDates = getBreedingPairingDates(pair);
    const partnerRetired = partnerInfo.partner && window.SnakeData.isRetiredSnake(partnerInfo.partner);
    const facts = [
        breedingHistoryFact(
            "Pairings",
            pairingDates.length > 0
                ? `${pairingDates.length} (${pairingDates.join(", ")})`
                : "None recorded"
        )
    ];

    if (pair.ovulationObserved || pair.ovulationDate) {
        facts.push(breedingHistoryFact(
            "Ovulation",
            pair.ovulationDate
                ? `${pair.ovulationObserved ? "Observed \u00b7 " : ""}${pair.ovulationDate}`
                : "Observed (date not recorded)"
        ));
    }

    if (pair.preLayShedDate) {
        facts.push(breedingHistoryFact("Pre-lay shed", pair.preLayShedDate));
    }

    if (pair.eggsLaidDate) {
        facts.push(breedingHistoryFact("Eggs laid", pair.eggsLaidDate));
    }

    if (pair.eggCount) {
        facts.push(breedingHistoryFact("Egg count", pair.eggCount));
    }

    if (pair.closedAt) {
        facts.push(breedingHistoryFact("Closed on", pair.closedAt));
        facts.push(breedingHistoryFact("Reason", pair.closedReason || "Not recorded"));
    }

    const warning = status.key === "active" && partnerRetired
        ? `
            <p class="pair-warning">
                <strong>Partner retired:</strong> ${breedingHistoryPartnerHtml(partnerInfo)}
                is ${escapeMoneyText(partnerInfo.partner.status)}. This pair is still marked active.
            </p>
        `
        : "";

    const clutchLink = pair.clutchId
        ? `
            <div class="breeding-history-links">
                <a class="secondary-button small-action-button"
                    href="breedingOutcomes.html#clutch-${encodeURIComponent(pair.clutchId)}">
                    View Clutch ${escapeMoneyText(pair.clutchId)}
                </a>
            </div>
        `
        : "";

    return `
        <article class="breeding-history-card">
            <div class="breeding-history-card-header">
                <div>
                    <h4>${breedingHistoryPartnerHtml(partnerInfo)}</h4>
                    <p class="breeding-history-role">This snake is the ${partnerInfo.role.toLowerCase()}</p>
                </div>
                <span class="breeding-history-status is-${status.key}">${escapeMoneyText(status.label)}</span>
            </div>

            <div class="breeding-history-facts">
                ${facts.join("")}
            </div>

            ${warning}
            ${clutchLink}
        </article>
    `;
}

function breedingHistoryClutchCard(clutch, snakeId) {
    const partnerInfo = getBreedingPartnerInfo(clutch, snakeId);
    const isHatched = Boolean(clutch.convertedToSnakes);
    const statusKey = isHatched ? "converted" : "active";
    const statusLabel = isHatched ? "Hatched" : "Waiting to hatch";
    const pairingDates = getBreedingPairingDates(clutch);
    const offspring = snakes.filter(snake => snake && snake.clutchId === clutch.id);
    const facts = [
        breedingHistoryFact("Laid", clutch.laidDate || "Not recorded"),
        breedingHistoryFact("Egg count", clutch.eggCount || "Not recorded")
    ];

    if (pairingDates.length > 0) {
        facts.push(breedingHistoryFact(
            "Pairings",
            `${pairingDates.length} (${pairingDates.join(", ")})`
        ));
    }

    facts.push(isHatched
        ? breedingHistoryFact(
            "Hatched",
            `${clutch.hatchlingCount || 0} on ${clutch.hatchedDate || "date not recorded"}`
        )
        : breedingHistoryFact("Hatched", "Not yet"));

    const offspringText = offspring.length > 0
        ? `
            <p class="breeding-history-offspring">
                <span>Offspring on file:</span>
                ${offspring.map(snake => window.SnakeData.getSnakeLinkHtml(snake, {
                    label: `${snake.name || "Unnamed"} (${window.SnakeData.getSnakeIdentityText(snake)})`
                })).join(", ")}
            </p>
        `
        : "";

    return `
        <article class="breeding-history-card">
            <div class="breeding-history-card-header">
                <div>
                    <h4>${escapeMoneyText(clutch.id || "Clutch without an ID")}</h4>
                    <p class="breeding-history-role">
                        With ${breedingHistoryPartnerHtml(partnerInfo)} \u00b7
                        this snake is the ${partnerInfo.role.toLowerCase()}
                    </p>
                </div>
                <span class="breeding-history-status is-${statusKey}">${statusLabel}</span>
            </div>

            <div class="breeding-history-facts">
                ${facts.join("")}
            </div>

            ${offspringText}

            ${clutch.id ? `
                <div class="breeding-history-links">
                    <a class="secondary-button small-action-button"
                        href="breedingOutcomes.html#clutch-${encodeURIComponent(clutch.id)}">
                        View Clutch Outcomes
                    </a>
                </div>
            ` : ""}
        </article>
    `;
}

function renderBreedingHistory(snake) {
    const section = document.getElementById("breedingHistorySection");
    const summary = document.getElementById("breedingHistorySummary");
    const list = document.getElementById("breedingHistoryList");

    if (!section || !summary || !list) {
        return;
    }

    if (!snake || !snake.id) {
        section.hidden = true;
        return;
    }

    section.hidden = false;

    const pairs = window.SnakeData.readStorageArray("breedingPairs", [])
        .filter(pair => pair && recordIncludesSnake(pair, snake.id))
        .sort((a, b) => getBreedingPairSortDate(b).localeCompare(getBreedingPairSortDate(a)));
    const clutches = window.SnakeData.readStorageArray("clutches", [])
        .filter(clutch => clutch && recordIncludesSnake(clutch, snake.id))
        .sort((a, b) => getClutchSortDate(b).localeCompare(getClutchSortDate(a)));

    summary.innerHTML = `
        <span class="history-count">
            ${pairs.length} pair record${pairs.length === 1 ? "" : "s"} \u00b7
            ${clutches.length} clutch${clutches.length === 1 ? "" : "es"}
        </span>
        <a class="secondary-button small-action-button" href="breeding.html">Open Breeding</a>
    `;

    if (pairs.length === 0 && clutches.length === 0) {
        list.innerHTML = `
            <p class="empty-message">
                No breeding pairs or clutches are linked to this snake yet. Pairs and
                clutches recorded on the <a href="breeding.html">Breeding page</a> will
                appear here.
            </p>
        `;
        return;
    }

    const pairsHtml = pairs.length > 0
        ? pairs.map(pair => breedingHistoryPairCard(pair, snake.id)).join("")
        : `<p class="empty-message">No pair records on file for this snake.</p>`;
    const clutchesHtml = clutches.length > 0
        ? clutches.map(clutch => breedingHistoryClutchCard(clutch, snake.id)).join("")
        : `<p class="empty-message">No clutches on file for this snake.</p>`;

    list.innerHTML = `
        <div class="breeding-history-group">
            <h4 class="breeding-history-group-title">Pairs</h4>
            ${pairsHtml}
        </div>
        <div class="breeding-history-group">
            <h4 class="breeding-history-group-title">Clutches</h4>
            ${clutchesHtml}
        </div>
    `;
}

function getCurrentWeightHistory() {
    return Array.isArray(currentWeightHistory) ? currentWeightHistory : [];
}

function getCurrentFeedingHistory() {
    return Array.isArray(currentFeedingHistory) ? currentFeedingHistory : [];
}

function getCurrentShedHistory() {
    return Array.isArray(currentShedHistory) ? currentShedHistory : [];
}

function getCurrentHealthHistory() {
    return Array.isArray(currentHealthHistory) ? currentHealthHistory : [];
}

function getQuarantineFormValues() {
    const released = Boolean(document.getElementById("quarantineReleasedInput")?.checked);
    const releasedDateInput = document.getElementById("quarantineReleasedDateInput");

    return {
        quarantineStart: document.getElementById("quarantineStartInput")?.value || "",
        quarantineEnd: document.getElementById("quarantineEndInput")?.value || "",
        quarantineReason: document.getElementById("quarantineReasonInput")?.value.trim() || "",
        quarantineNotes: document.getElementById("quarantineNotesInput")?.value.trim() || "",
        quarantineReleased: released,
        quarantineReleasedDate: released
            ? releasedDateInput?.value || window.SnakeHealth.todayText()
            : ""
    };
}

// ---- Pairing readiness panel ---------------------------------------------
//
// The readiness check is only useful while the keeper is editing the record.
// This panel reads the form, not just the saved snake, so a new weight or hatch
// date changes the answer immediately. Every failed check points at the field
// or section that fixes it.

const READINESS_ACTIONS = {
    sex: { label: "Set sex", target: "sexInput" },
    active: { label: "Change status", target: "statusInput" },
    status: { label: "Update status", target: "statusInput" },
    age: { label: "Add hatch date/year", target: "hatchYearInput" },
    weight: { label: "Update weight", target: "weightInput" },
    "post-lay-hold": { label: "Review clutches", target: "breedingHistorySection" },
    quarantine: { label: "Review health", target: "healthSection" },
    "follow-up": { label: "Review health", target: "healthSection" },
    severe: { label: "Review health", target: "healthSection" },
    regurgitation: { label: "Review health", target: "healthSection" },
    "weight-loss": { label: "Review weight", target: "weightSection" },
    refusals: { label: "Review feeding", target: "feedingSection" },
    "feeding-hold": { label: "Review feeding", target: "feedingSection" }
};

let readinessRenderTimer = null;

function getFormReadinessContext() {
    return {
        snakes,
        breedingPairs: window.SnakeData.readStorageArray("breedingPairs", []),
        clutches: window.SnakeData.readStorageArray("clutches", [])
    };
}

function getFormReadinessSnake() {
    const existing = editingIndex !== null && snakes[editingIndex] ? snakes[editingIndex] : {};
    const weightInput = document.getElementById("weightInput");
    const hatchDateInput = document.getElementById("hatchDateInput");
    const hatchYearInput = document.getElementById("hatchYearInput");

    return {
        ...existing,
        name: document.getElementById("nameInput")?.value.trim() || existing.name || "This snake",
        sex: document.getElementById("sexInput")?.value || existing.sex || "Unknown",
        status: document.getElementById("statusInput")?.value || existing.status || "",
        weight: weightInput ? weightInput.value : existing.weight,
        hatchDate: hatchDateInput ? hatchDateInput.value : existing.hatchDate,
        hatchYear: hatchYearInput ? hatchYearInput.value : existing.hatchYear,
        weightHistory: [...getCurrentWeightHistory()],
        feedingHistory: [...getCurrentFeedingHistory()],
        healthHistory: [...getCurrentHealthHistory()],
        feedingHold: pendingFeedingHold || existing.feedingHold || null,
        ...getQuarantineFormValues()
    };
}

function getFormReadinessCheckHtml(check) {
    const detail = check.detail
        ? `<span class="readiness-check-detail">${escapeMoneyText(check.detail)}</span>`
        : "";

    return `
        <li class="readiness-check is-${escapeMoneyText(check.state)}">
            <span class="readiness-check-label">${escapeMoneyText(check.label)}</span>
            ${detail}
        </li>
    `;
}

function getFormReadinessActionsHtml(readiness) {
    const seenTargets = new Set();
    const buttons = [];

    [...readiness.blockers, ...readiness.warnings].some(check => {
        const action = READINESS_ACTIONS[check.code];

        if (!action || seenTargets.has(action.target)) {
            return false;
        }

        const target = document.getElementById(action.target);

        if (!target || target.hidden) {
            return false;
        }

        seenTargets.add(action.target);
        buttons.push(`
            <button type="button" class="gene-action-button"
                onclick="focusReadinessTarget('${action.target}')">
                ${escapeMoneyText(action.label)}
            </button>
        `);

        return buttons.length >= 3;
    });

    return buttons.join("");
}

function renderPairingReadiness() {
    const panel = document.getElementById("snakeReadinessPanel");
    const summary = document.getElementById("snakeReadinessSummary");
    const badge = document.getElementById("snakeReadinessBadge");
    const checks = document.getElementById("snakeReadinessChecks");
    const actions = document.getElementById("snakeReadinessActions");
    const allChecks = document.getElementById("snakeReadinessAllChecks");
    const weightTrendLine = document.getElementById("snakeReadinessWeightTrend");

    if (!panel || !summary || !badge || !checks || !actions || !allChecks) {
        return;
    }

    if (!window.SnakeReadiness) {
        panel.hidden = true;
        return;
    }

    const readiness = window.SnakeReadiness.getPairingReadiness(
        getFormReadinessSnake(),
        getFormReadinessContext()
    );
    const attention = readiness.checks.filter(check => check.state !== "pass");
    const warningCount = readiness.warnings.length;
    const warningText = warningCount > 0
        ? ` ${warningCount} note${warningCount === 1 ? "" : "s"} to review.`
        : "";

    panel.hidden = false;
    summary.textContent = readiness.ready
        ? `This snake meets the core pairing checks.${warningText} Readiness is guidance; the breeding page still allows an override.`
        : `${readiness.summary}. Fix the items below before pairing, or review them with your own judgment.`;
    badge.textContent = readiness.ready ? "Ready to pair" : "Not ready";
    badge.className = `readiness-badge ${readiness.ready ? "readiness-badge-ready" : "readiness-badge-not"}`;
    badge.title = [...readiness.blockers, ...readiness.warnings]
        .map(check => [check.label, check.detail].filter(Boolean).join(": "))
        .join(" · ") || readiness.summary;
    checks.innerHTML = attention.length > 0
        ? `<ul class="readiness-attention-list">${attention.map(getFormReadinessCheckHtml).join("")}</ul>`
        : `<p class="readiness-clear">All readiness checks pass.</p>`;
    actions.innerHTML = getFormReadinessActionsHtml(readiness);
    allChecks.innerHTML = readiness.checks.map(getFormReadinessCheckHtml).join("");

    // The follicular rise belongs next to the badge, not in a collapsed list.
    if (weightTrendLine) {
        weightTrendLine.hidden = !readiness.weightGain;
        weightTrendLine.innerHTML = readiness.weightGain
            ? `<strong>${escapeMoneyText(readiness.weightGain.summary)}</strong> \u00b7 ${escapeMoneyText(readiness.weightGain.detail)}`
            : "";
    }
}

function schedulePairingReadinessRender() {
    clearTimeout(readinessRenderTimer);
    readinessRenderTimer = setTimeout(renderPairingReadiness, 80);
}

function setupPairingReadinessPanel() {
    const page = document.querySelector(".snake-form-page");

    if (page) {
        page.addEventListener("input", schedulePairingReadinessRender);
        page.addEventListener("change", schedulePairingReadinessRender);
    }

    renderPairingReadiness();
}

function focusReadinessTarget(targetId) {
    const target = document.getElementById(targetId);

    if (!target) {
        return;
    }

    expandSectionContaining(target);
    target.scrollIntoView({ behavior: "smooth", block: "center" });

    if (target.matches("input, select, textarea")) {
        setTimeout(() => target.focus({ preventScroll: true }), 250);
    }
}

window.focusReadinessTarget = focusReadinessTarget;

function persistCurrentHistories() {
    if (editingIndex === null || !snakes[editingIndex]) {
        renderPairingReadiness();
        return;
    }

    snakes[editingIndex].weight = document.getElementById("weightInput").value;
    snakes[editingIndex].weightHistory = [...getCurrentWeightHistory()];
    snakes[editingIndex].lastFed = document.getElementById("lastFedInput").value;
    snakes[editingIndex].feedingHistory = [...getCurrentFeedingHistory()];
    snakes[editingIndex].shedHistory = [...getCurrentShedHistory()];
    snakes[editingIndex].healthHistory = [...getCurrentHealthHistory()];
    Object.assign(snakes[editingIndex], getQuarantineFormValues());

    if (pendingFeedingHold) {
        snakes[editingIndex].feedingHold = { ...pendingFeedingHold };
        pendingFeedingHold = null;
    }

    saveSnakes();
    renderPairingReadiness();
}

function addWeightHistoryEntry() {
    const weightValue = document.getElementById("weightInput").value.trim();
    const weightDate = document.getElementById("weightDateInput").value;

    if (!weightValue || !weightDate) {
        alert("Enter both a weight and a date before adding a record.");
        return;
    }

    currentWeightHistory.push({
        date: weightDate,
        weight: Number(weightValue)
    });
    currentWeightHistory.sort((a, b) => new Date(a.date) - new Date(b.date));

    // The field above the history is the animal's current weight, so it follows
    // the newest weigh-in: a backdated record must not drag it backwards.
    const weightInput = document.getElementById("weightInput");
    const currentWeight = window.SnakeData.currentWeightOf({
        weight: weightValue,
        weightHistory: getCurrentWeightHistory()
    });

    if (currentWeight !== "" && weightInput.value !== String(currentWeight)) {
        weightInput.value = String(currentWeight);
        updateFeederSuggestion();
    }

    renderWeightHistory({ weight: weightInput.value, weightHistory: getCurrentWeightHistory() });
    document.getElementById("weightDateInput").value = "";
    persistCurrentHistories();
}

function setupFeedingReasonOptions() {
    const select = document.getElementById("feedingReasonInput");

    if (!select) {
        return;
    }

    const reasons = window.FEEDING_REFUSAL_REASONS || [];

    select.innerHTML = `<option value="">Select reason</option>` +
        reasons.map(reason => `<option value="${reason}">${reason}</option>`).join("");
}

function updateFeedingReasonVisibility(value) {
    const field = document.getElementById("feedingReasonField");
    const select = document.getElementById("feedingReasonInput");

    if (field) {
        field.style.display = value === "Refused" ? "" : "none";
    }

    if (select && value !== "Refused") {
        select.value = "";
    }
}

function renderFeedingHoldNotice() {
    const row = document.getElementById("feedingHoldRow");
    const text = document.getElementById("feedingHoldText");

    if (!row || !text) {
        return;
    }

    const snake = editingIndex !== null && snakes[editingIndex] ? snakes[editingIndex] : null;
    const hold = pendingFeedingHold || (snake && snake.feedingHold) || null;

    if (!hold) {
        row.style.display = "none";
        text.textContent = "";
        return;
    }

    row.style.display = "";
    text.textContent = `Feeding hold: ${hold.reason} since ${hold.since || "unknown date"} \u2014 not on the feeding due list.`;
}

function endFeedingHoldFromForm() {
    pendingFeedingHold = null;

    if (editingIndex !== null && snakes[editingIndex]) {
        delete snakes[editingIndex].feedingHold;
        saveSnakes();
    }

    renderFeedingHoldNotice();
    renderPairingReadiness();
    alert("Feeding hold ended. The snake is back on the normal feeding schedule.");
}

function addFeedingHistoryEntry() {
    const fedDate = document.getElementById("lastFedInput").value;
    const feederSize = document.getElementById("feederSizeInput").value.trim();
    const resultInput = document.getElementById("feedingResultInput");
    const result = resultInput ? resultInput.value : "";
    const reasonInput = document.getElementById("feedingReasonInput");
    const reason = result === "Refused" && reasonInput ? reasonInput.value : "";

    if (!fedDate) {
        alert("Enter a feeding date before adding a record.");
        return;
    }

    const entry = {
        date: fedDate,
        feederSize: feederSize,
        result: result
    };

    if (typeof window !== "undefined" && window.SnakeFinance) {
        window.SnakeFinance.priceFeedingEntry(entry);
    }

    if (reason) {
        entry.reason = reason;
    }

    // Frozen stock is a real count: a meal that came out of the freezer takes
    // one away. The flag on the entry lets deleting the record put it back.
    if (result !== "Refused" && feederSize && editingIndex !== null && window.SnakeFeeders
        && window.SnakeFeeders.consumeFeeder(feederSize)) {
        entry.stockCounted = true;
    }

    currentFeedingHistory.push(entry);
    currentFeedingHistory.sort((a, b) => new Date(a.date) - new Date(b.date));

    if (result === "Refused") {
        // A refusal is not a meal, so this must not move the last fed date.
        const lastMeal = editingIndex !== null && snakes[editingIndex]
            ? snakes[editingIndex].lastFed || ""
            : "";

        document.getElementById("lastFedInput").value = lastMeal;

        if (reason === "Ovulation") {
            pendingFeedingHold = { reason, since: fedDate };
        }
    }

    renderFeedingHistory({ feedingHistory: getCurrentFeedingHistory() });
    persistCurrentHistories();
    renderFeedingHoldNotice();
}

function addShedHistoryEntry() {
    const shedDate = document.getElementById("shedDateInput").value;
    const quality = document.getElementById("shedQualityInput").value;
    const notes = document.getElementById("shedNotesInput").value.trim();

    if (!shedDate) {
        alert("Enter a shed date before adding a record.");
        return;
    }

    currentShedHistory.push({
        date: shedDate,
        quality: quality,
        notes: notes
    });
    currentShedHistory.sort((a, b) => new Date(a.date) - new Date(b.date));
    renderShedHistory({ shedHistory: getCurrentShedHistory() });
    document.getElementById("shedDateInput").value = "";
    document.getElementById("shedQualityInput").value = "";
    document.getElementById("shedNotesInput").value = "";
    persistCurrentHistories();
}

function setupHealthOptions() {
    const typeSelect = document.getElementById("healthTypeInput");
    const severitySelect = document.getElementById("healthSeverityInput");

    if (typeSelect && window.SnakeHealth) {
        typeSelect.innerHTML = window.SnakeHealth.HEALTH_EVENT_TYPES
            .map(type => `<option value="${type}">${type}</option>`)
            .join("");
    }

    if (severitySelect && window.SnakeHealth) {
        severitySelect.innerHTML = window.SnakeHealth.HEALTH_SEVERITIES
            .map(severity => `<option value="${severity}">${severity}</option>`)
            .join("");
    }
}

function updateQuarantineReleaseFields() {
    const released = Boolean(document.getElementById("quarantineReleasedInput")?.checked);
    const dateInput = document.getElementById("quarantineReleasedDateInput");

    if (dateInput && released && !dateInput.value && window.SnakeHealth) {
        dateInput.value = window.SnakeHealth.todayText();
    }

    if (dateInput && !released) {
        dateInput.value = "";
    }

    renderQuarantineStatus();
}

function renderQuarantineStatus() {
    const target = document.getElementById("quarantineStatus");

    if (!target || !window.SnakeHealth) {
        return;
    }

    const values = getQuarantineFormValues();
    const status = window.SnakeHealth.getQuarantineStatus(values);
    const active = status.active;

    target.className = `health-status-line${active ? " is-active" : ""}`;
    target.textContent = active
        ? `Quarantine: ${status.label}${status.end ? ` (expected release ${status.end})` : ""}`
        : status.state === "released"
            ? `Quarantine released${status.releasedDate ? ` on ${status.releasedDate}` : ""}.`
            : "No active quarantine.";
}

function renderHealthHistory(snake) {
    const list = document.getElementById("healthHistoryList");

    if (!list) {
        return;
    }

    const history = Array.isArray(snake.healthHistory) ? snake.healthHistory : getCurrentHealthHistory();

    if (history.length === 0) {
        list.innerHTML = `<p class="empty-message">No health records yet.</p>`;
        return;
    }

    list.innerHTML = history
        .map((entry, index) => ({ entry, index }))
        .sort((left, right) => String(right.entry.date || "").localeCompare(String(left.entry.date || "")))
        .map(({ entry, index }) => {
            const status = window.SnakeHealth
                ? window.SnakeHealth.getFollowUpStatus(entry)
                : { label: entry.resolvedDate ? `Resolved ${entry.resolvedDate}` : "Open" };
            const statusLabel = entry.resolvedDate
                ? `Resolved ${entry.resolvedDate}`
                : entry.followUpDate
                    ? status.label || "Follow-up"
                    : "No follow-up";
            const details = [entry.description, entry.treatment].filter(Boolean).join(" · ");
            const severity = entry.severity || "Mild";

            return `
                <div class="health-list-item">
                    <div class="health-list-main">
                        <strong>${escapeMoneyText(entry.date || "No date")} · ${escapeMoneyText(entry.type || "Health event")}</strong>
                        <span class="health-severity health-severity-${severity.toLowerCase().replace(/[^a-z]+/g, "-")}">${escapeMoneyText(severity)}</span>
                        ${details ? `<p>${escapeMoneyText(details)}</p>` : ""}
                        <span class="health-follow-up${status.state === "overdue" ? " is-overdue" : ""}">${escapeMoneyText(statusLabel)}</span>
                    </div>
                    <div class="health-list-actions">
                        ${entry.resolvedDate ? "" : `<button type="button" class="gene-action-button" onclick="resolveHealthFollowUp(${index})">Resolve</button>`}
                        <button type="button" class="gene-action-button" onclick="removeHealthHistoryEntry(${index})">Remove</button>
                    </div>
                </div>
            `;
        })
        .join("");
}

function addHealthHistoryEntry() {
    const date = document.getElementById("healthDateInput").value;
    const type = document.getElementById("healthTypeInput").value;
    const severity = document.getElementById("healthSeverityInput").value;
    const description = document.getElementById("healthDescriptionInput").value.trim();
    const treatment = document.getElementById("healthTreatmentInput").value.trim();
    const followUpDate = document.getElementById("healthFollowUpInput").value;

    if (!date) {
        alert("Enter a date before adding a health record.");
        return;
    }

    if (!description) {
        alert("Describe the health event before adding it.");
        return;
    }

    currentHealthHistory.push({
        id: `health-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        date,
        type,
        severity,
        description,
        ...(treatment ? { treatment } : {}),
        ...(followUpDate ? { followUpDate } : {})
    });
    currentHealthHistory.sort((left, right) => String(left.date || "").localeCompare(String(right.date || "")));

    renderHealthHistory({ healthHistory: getCurrentHealthHistory() });
    document.getElementById("healthDescriptionInput").value = "";
    document.getElementById("healthTreatmentInput").value = "";
    document.getElementById("healthFollowUpInput").value = "";
    persistCurrentHistories();
}

function removeHealthHistoryEntry(index) {
    const history = getCurrentHealthHistory();

    if (index < 0 || index >= history.length) {
        return;
    }

    history.splice(index, 1);
    renderHealthHistory({ healthHistory: history });
    persistCurrentHistories();
}

function resolveHealthFollowUp(index) {
    const history = getCurrentHealthHistory();
    const entry = history[index];

    if (!entry) {
        return;
    }

    entry.resolvedDate = window.SnakeHealth.todayText();
    renderHealthHistory({ healthHistory: history });
    persistCurrentHistories();
}

function formatSignedGrams(value) {
    const rounded = Math.abs(value) >= 100 ? Math.round(value) : Math.round(value * 10) / 10;

    if (rounded === 0) {
        return "0";
    }

    return `${rounded > 0 ? "+" : "−"}${Math.abs(rounded)}`;
}

// ---- Growth chart range --------------------------------------------------
//
// A whole year of weigh-ins flattens the weeks that matter. The keeper picks a
// window — usually the run-up to a clutch, when follicular growth is the thing
// worth watching — and the chart, its gain-per-week line and its summary all
// follow that window. The choice is remembered per snake, so reopening her
// record during the season lands on the same weeks.

const WEIGHT_RANGE_STORAGE_PREFIX = "weightChartRange:";

const WEIGHT_RANGE_PRESETS = [
    { value: "all", label: "All weigh-ins" },
    { value: "30", label: "Last 30 days", days: 30 },
    { value: "90", label: "Last 90 days", days: 90 },
    { value: "180", label: "Last 6 months", days: 182 },
    { value: "365", label: "Last 12 months", days: 365 },
    { value: "custom", label: "Custom range" }
];

let weightChartRange = null;

function weightRangePreset(value) {
    return WEIGHT_RANGE_PRESETS.find(item => item.value === value) || WEIGHT_RANGE_PRESETS[0];
}

function weightRangeStorageKey() {
    const snake = editingIndex === null ? null : snakes[editingIndex];

    return snake && snake.id ? `${WEIGHT_RANGE_STORAGE_PREFIX}${snake.id}` : "";
}

function cleanRangeDate(value) {
    const chart = window.WeightChart;
    const clean = String(value || "").slice(0, 10);

    return chart && chart.parseDate(clean) ? clean : "";
}

function getWeightChartRange() {
    if (weightChartRange) {
        return weightChartRange;
    }

    weightChartRange = { preset: "all", from: "", to: "" };

    const key = weightRangeStorageKey();

    if (!key) {
        return weightChartRange;
    }

    try {
        const stored = JSON.parse(localStorage.getItem(key) || "null");

        if (stored && typeof stored === "object" && weightRangePreset(stored.preset).value === stored.preset) {
            weightChartRange = {
                preset: stored.preset,
                from: cleanRangeDate(stored.from),
                to: cleanRangeDate(stored.to)
            };
        }
    } catch (error) {
        // An unreadable preference simply means "show everything".
    }

    return weightChartRange;
}

function saveWeightChartRange() {
    const key = weightRangeStorageKey();

    if (!key) {
        return;
    }

    try {
        localStorage.setItem(key, JSON.stringify(getWeightChartRange()));
    } catch (error) {
        // A full disk must not stop the chart drawing.
    }
}

function weightPresetWindow(days) {
    const chart = window.WeightChart;
    const end = new Date();

    end.setHours(0, 0, 0, 0);

    const start = new Date(end);
    start.setDate(start.getDate() - (days - 1));

    return {
        from: chart ? chart.dateText(start) : "",
        to: chart ? chart.dateText(end) : ""
    };
}

function getWeightChartHistory() {
    const history = getCurrentWeightHistory();

    if (history.length > 0) {
        return history;
    }

    const weight = document.getElementById("weightInput")?.value || "";

    return weight
        ? [{ date: new Date().toISOString().slice(0, 10), weight: Number(weight) }]
        : [];
}

function syncWeightChartControls() {
    const select = document.getElementById("weightRangePreset");
    const fromInput = document.getElementById("weightRangeFrom");
    const toInput = document.getElementById("weightRangeTo");

    if (!select) {
        return;
    }

    if (select.options.length === 0) {
        select.innerHTML = WEIGHT_RANGE_PRESETS
            .map(item => `<option value="${item.value}">${item.label}</option>`)
            .join("");
    }

    const range = getWeightChartRange();

    select.value = weightRangePreset(range.preset).value;

    if (fromInput) {
        fromInput.value = range.from;
    }

    if (toInput) {
        toInput.value = range.to;
    }
}

function refreshWeightChart() {
    renderWeightChart(getWeightChartHistory());
}

function setWeightChartPreset(value) {
    const preset = weightRangePreset(value);
    const range = getWeightChartRange();

    range.preset = preset.value;

    if (preset.value === "all") {
        range.from = "";
        range.to = "";
    } else if (preset.days) {
        const presetWindow = weightPresetWindow(preset.days);

        range.from = presetWindow.from;
        range.to = presetWindow.to;
    } else if (!range.from && !range.to) {
        // Custom with nothing chosen yet starts on the latest weigh-in, so the
        // date boxes are not blank the moment they matter.
        const series = window.WeightChart
            ? window.WeightChart.buildSeries(getCurrentWeightHistory())
            : [];

        if (series.length > 0) {
            range.from = series[series.length - 1].date;
            range.to = series[series.length - 1].date;
        }
    }

    saveWeightChartRange();
    refreshWeightChart();
}

function setWeightChartRangeDate(edge, value) {
    const range = getWeightChartRange();
    const field = edge === "to" ? "to" : "from";

    range[field] = cleanRangeDate(value);
    range.preset = "custom";

    // Typing the dates the wrong way round should not produce an empty chart.
    if (range.from && range.to && range.from > range.to) {
        const swap = range.from;

        range.from = range.to;
        range.to = swap;
    }

    saveWeightChartRange();
    refreshWeightChart();
}

window.setWeightChartPreset = setWeightChartPreset;
window.setWeightChartRangeDate = setWeightChartRangeDate;

// ---- Chart comparison -----------------------------------------------------
//
// A season only means something beside another one. The overlay shares the
// chart's dates and grams, so a second snake or last year's run is read on the
// same scale instead of a second axis nobody would trust.

const weightCompare = { mode: "", snakeId: "" };

function getComparableSnakes() {
    const current = editingIndex === null ? null : snakes[editingIndex];

    return snakes.filter(snake => snake && snake !== current && (snake.name || snake.ID));
}

function syncWeightCompareControls() {
    const modeSelect = document.getElementById("weightCompareMode");
    const snakeSelect = document.getElementById("weightCompareSnake");
    const snakeField = document.getElementById("weightCompareSnakeField");

    if (!modeSelect) {
        return;
    }

    modeSelect.value = weightCompare.mode;

    if (!snakeSelect) {
        return;
    }

    const options = getComparableSnakes();

    if (!options.some(snake => snake.id === weightCompare.snakeId)) {
        weightCompare.snakeId = "";

        if (weightCompare.mode === "snake") {
            weightCompare.mode = "";
        }
    }

    snakeSelect.innerHTML = options
        .map(snake => `<option value="${escapeMoneyText(snake.id || "")}">${escapeMoneyText(snake.name || snake.ID || "Unnamed")}</option>`)
        .join("");
    snakeSelect.value = weightCompare.snakeId;

    if (snakeField) {
        const showSnakePicker = weightCompare.mode === "snake";

        // .form-field sets its own display, which beats the hidden attribute.
        snakeField.hidden = !showSnakePicker;
        snakeField.style.display = showSnakePicker ? "" : "none";
    }
}

function getWeightComparison(series, visible, range) {
    const chart = window.WeightChart;

    if (!chart || !weightCompare.mode) {
        return null;
    }

    const from = range.from || (visible[0] ? visible[0].date : "");
    const to = range.to || (visible[visible.length - 1] ? visible[visible.length - 1].date : "");
    const chartWindow = { from, to };

    if (weightCompare.mode === "snake") {
        const other = snakes.find(snake => snake && snake.id === weightCompare.snakeId);

        if (!other) {
            return null;
        }

        const points = chart.filterSeries(chart.buildSeries(other.weightHistory), chartWindow);
        const latest = points[points.length - 1];

        return {
            label: other.name || other.ID || "Other snake",
            note: latest ? `${latest.weight} g` : "no weigh-ins in this range",
            points
        };
    }

    if (weightCompare.mode === "last-year") {
        // Last season moves forward a year; this season's own points land in
        // next year's dates and fall outside the window, so only the old run
        // remains on the chart.
        const points = chart.filterSeries(chart.shiftSeries(series, 364), chartWindow);
        const latest = points[points.length - 1];
        const year = from ? Number(from.slice(0, 4)) - 1 : new Date().getFullYear() - 1;

        return {
            label: `Last year (${year})`,
            note: latest ? `${latest.weight} g` : "no weigh-ins in this range",
            points
        };
    }

    return null;
}

function setWeightCompareMode(value) {
    weightCompare.mode = value === "snake" || value === "last-year" ? value : "";

    if (weightCompare.mode === "snake" && !weightCompare.snakeId) {
        const options = getComparableSnakes();
        // Start on a snake that actually has weigh-ins, or the first overlay is
        // an empty line and looks broken rather than honest.
        const choice = options.find(snake => Array.isArray(snake.weightHistory) && snake.weightHistory.length > 0)
            || options[0];

        weightCompare.snakeId = choice ? choice.id || "" : "";
    }

    refreshWeightChart();
}

function setWeightCompareSnake(value) {
    weightCompare.snakeId = String(value || "");
    weightCompare.mode = weightCompare.snakeId ? "snake" : "";
    refreshWeightChart();
}

window.setWeightCompareMode = setWeightCompareMode;
window.setWeightCompareSnake = setWeightCompareSnake;

// A hatchling's growth only means something beside its siblings, so the chart
// links straight to the clutch comparison on the weight sheet.
function updateWeightClutchLink(snake) {
    const wrap = document.getElementById("weightClutchCompareLink");
    const link = document.getElementById("weightClutchCompareAnchor");

    if (!wrap || !link) {
        return;
    }

    const clutchId = String(snake && snake.clutchId || "").trim();
    const tools = window.ClutchGrowth;
    const mates = clutchId && tools ? tools.clutchmates(snakes, clutchId) : [];
    const siblings = mates.filter(mate => mate !== snake && mate.id !== snake.id);

    wrap.hidden = siblings.length === 0;

    if (siblings.length === 0) {
        return;
    }

    link.href = `weight-sheet.html#clutch-${encodeURIComponent(clutchId)}`;
    link.textContent = `Compare with ${siblings.length} clutch mate${siblings.length === 1 ? "" : "s"} (${clutchId})`;
}

window.updateWeightClutchLink = updateWeightClutchLink;

// The chart maths live in weight-chart.js (dates decide the x axis), so this
// function only turns its layout into SVG and says what the trend is.
function renderWeightChart(history) {
    const container = document.getElementById("weightChartContainer");
    if (!container) return;

    const chart = window.WeightChart;

    if (!chart) {
        container.innerHTML = `<p class="empty-message">The growth chart could not load. Reload the page.</p>`;
        return;
    }

    const series = chart.buildSeries(history);
    const range = getWeightChartRange();
    const visible = chart.filterSeries(series, range);
    const windowTimes = chart.rangeTimes(range);
    const comparison = getWeightComparison(series, visible, range);
    const note = document.getElementById("weightRangeNote");

    syncWeightChartControls();
    syncWeightCompareControls();

    if (note) {
        note.textContent = series.length === 0
            ? ""
            : `Showing ${visible.length} of ${series.length} weigh-in${series.length === 1 ? "" : "s"}`;
    }

    if (visible.length === 0) {
        container.innerHTML = series.length === 0
            ? `<p class="empty-message">No chart data yet.</p>`
            : `<p class="empty-message">No weigh-ins between ${range.from || "the first record"} and ${range.to || "today"}. Choose "All weigh-ins" to see all ${series.length}.</p>`;
        return;
    }

    const laidOut = chart.layout(visible, {
        width: 440,
        height: 180,
        padding: 34,
        startTime: windowTimes.startTime,
        endTime: windowTimes.endTime,
        secondary: comparison ? comparison.points : []
    });
    const growth = chart.growthSummary(visible);
    const latest = visible[visible.length - 1];
    const first = visible[0];
    const summary = growth
        ? `<strong>${latest.weight} g</strong> on ${latest.date} · ${formatSignedGrams(growth.gain)} g over ${growth.days} day${growth.days === 1 ? "" : "s"} (${formatSignedGrams(growth.gramsPerWeek)} g/week since ${chart.shortDate(first.date)})`
        : `<strong>${latest.weight} g</strong> on ${latest.date} · add one more weigh-in to see the trend`;
    const linePath = laidOut.points.map(point => `${point.x},${point.y}`).join(" ");
    const midWeight = Math.round((laidOut.min + laidOut.max) / 2);
    const midY = laidOut.height - laidOut.padding
        - ((midWeight - laidOut.min) / Math.max(1, laidOut.max - laidOut.min)) * (laidOut.height - 2 * laidOut.padding);
    const yLabels = [
        { weight: laidOut.max, y: laidOut.padding },
        { weight: midWeight, y: midY },
        { weight: laidOut.min, y: laidOut.height - laidOut.padding }
    ].map(label => `
        <text class="weight-chart-label" x="${laidOut.padding - 8}" y="${label.y + 4}"
            text-anchor="end">${label.weight}</text>
    `).join("");
    const gridLines = [laidOut.padding, midY, laidOut.height - laidOut.padding].map(y => `
        <line class="weight-chart-grid" x1="${laidOut.padding}" y1="${y}"
            x2="${laidOut.width - laidOut.padding}" y2="${y}" />
    `).join("");
    const xLabels = laidOut.ticks.map((tick, index) => {
        const isFirst = index === 0;
        const isLast = index === laidOut.ticks.length - 1 && !isFirst;

        return `
            <text class="weight-chart-label" x="${tick.x}" y="${laidOut.height - 8}"
                text-anchor="${isFirst ? "start" : (isLast ? "end" : "middle")}">${tick.label}</text>
        `;
    }).join("");
    const dots = laidOut.points.map((point, index) => `
        <circle class="weight-chart-dot${index === laidOut.points.length - 1 ? " is-latest" : ""}"
            cx="${point.x}" cy="${point.y}" r="${index === laidOut.points.length - 1 ? 5 : 3.5}">
            <title>${point.weight} g on ${point.date}</title>
        </circle>
    `).join("");
    const comparePoints = comparison ? laidOut.secondaryPoints : [];
    const comparePath = comparePoints.map(point => `${point.x},${point.y}`).join(" ");
    const compareDots = comparePoints.map(point => `
        <circle class="weight-chart-dot is-compare" cx="${point.x}" cy="${point.y}" r="3.2">
            <title>${escapeMoneyText(comparison.label)}: ${point.weight} g on ${point.originalDate || point.date}</title>
        </circle>
    `).join("");
    const compareLegend = comparison
        ? `<p class="weight-chart-legend">
                <span><i class="weight-chart-key"></i>${escapeMoneyText(document.getElementById("nameInput")?.value.trim() || "This snake")}</span>
                <span><i class="weight-chart-key is-compare"></i>${escapeMoneyText(comparison.label)} · ${escapeMoneyText(comparison.note)}</span>
            </p>`
        : "";

    container.innerHTML = `
        ${compareLegend}
        <p class="weight-chart-summary">${summary}</p>
        <svg viewBox="0 0 ${laidOut.width} ${laidOut.height}" width="100%" height="180"
            role="img" aria-label="Weight growth chart for ${laidOut.points.length} weigh-in${laidOut.points.length === 1 ? "" : "s"}">
            ${gridLines}
            ${yLabels}
            ${comparePoints.length > 1 ? `<polyline class="weight-chart-line is-compare" points="${comparePath}" />` : ""}
            ${laidOut.points.length > 1 ? `<polyline class="weight-chart-line" points="${linePath}" />` : ""}
            ${compareDots}
            ${dots}
            ${xLabels}
        </svg>
    `;
}

// ---- History preview and filters -----------------------------------------
//
// Each history shows its three newest entries. "Show all" opens the full list
// with a filter, and every remove button keeps pointing at the original entry
// because the display order is newest-first.

const HISTORY_PREVIEW_COUNT = 3;

const historyViewState = {
    weight: { expanded: false, filter: "" },
    feeding: { expanded: false, filter: "" },
    shed: { expanded: false, filter: "" }
};

const WEIGHT_PERIOD_FILTERS = [
    { value: "", label: "All entries" },
    { value: "30", label: "Last 30 days" },
    { value: "90", label: "Last 90 days" },
    { value: "year", label: "This year" }
];

function historyDateValue(date) {
    if (!date) {
        return -Infinity;
    }

    const time = new Date(date).getTime();
    return Number.isNaN(time) ? -Infinity : time;
}

function sortHistoryNewestFirst(entries) {
    return entries.slice().sort((a, b) => {
        const timeA = historyDateValue(a.date);
        const timeB = historyDateValue(b.date);

        if (timeA !== timeB) {
            return timeB - timeA;
        }

        return b.index - a.index;
    });
}

function prepareHistoryView(kind, entries, matchesFilter) {
    const view = historyViewState[kind] || { expanded: false, filter: "" };
    const sorted = sortHistoryNewestFirst(entries);
    const hasMoreThanPreview = entries.length > HISTORY_PREVIEW_COUNT;

    // With three or fewer entries there is nothing to reveal or filter, so drop
    // any stale full-list state rather than springing it open on the next add.
    if (!hasMoreThanPreview) {
        view.expanded = false;
        view.filter = "";
    }
    const filtered = hasMoreThanPreview && view.expanded && view.filter
        ? sorted.filter(item => matchesFilter(item, view.filter))
        : sorted;
    const visible = hasMoreThanPreview && view.expanded
        ? filtered
        : sorted.slice(0, HISTORY_PREVIEW_COUNT);

    return {
        entries: visible,
        total: entries.length,
        shown: visible.length,
        expanded: view.expanded,
        filter: view.filter
    };
}

function buildHistoryFilterOptions(values, allLabel, selected) {
    const unique = [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));

    return `<option value="">${escapeMoneyText(allLabel)}</option>` + unique
        .map(value => `<option value="${escapeMoneyText(value)}"${value === selected ? " selected" : ""}>${escapeMoneyText(value)}</option>`)
        .join("");
}

function buildWeightFilterOptions(selected) {
    return WEIGHT_PERIOD_FILTERS
        .map(item => `<option value="${item.value}"${item.value === selected ? " selected" : ""}>${escapeMoneyText(item.label)}</option>`)
        .join("");
}

function buildHistoryFooter(kind, meta, filterOptionsHtml) {
    if (meta.total <= HISTORY_PREVIEW_COUNT) {
        return "";
    }

    const filterControl = meta.expanded
        ? `<label class="history-filter"><span>Filter</span><select onchange="setHistoryFilter('${kind}', this.value)">${filterOptionsHtml}</select></label>`
        : "";

    return `
        <div class="history-controls">
            <span class="history-count">
                Showing ${meta.shown} of ${meta.total}${meta.expanded && meta.filter ? " matching" : ""}
            </span>
            <button type="button" class="small-link-button history-toggle" onclick="toggleHistoryView('${kind}')">
                ${meta.expanded ? "Show last 3" : `Show all ${meta.total}`}
            </button>
            ${filterControl}
        </div>
    `;
}

function weightMatchesHistoryFilter(item, filter) {
    if (!filter) {
        return true;
    }

    const time = historyDateValue(item.date);

    if (time === -Infinity) {
        return false;
    }

    if (filter === "30") {
        return time >= Date.now() - 30 * 24 * 60 * 60 * 1000;
    }

    if (filter === "90") {
        return time >= Date.now() - 90 * 24 * 60 * 60 * 1000;
    }

    if (filter === "year") {
        return new Date(time).getFullYear() === new Date().getFullYear();
    }

    return true;
}

function rerenderHistory(kind) {
    if (kind === "weight") {
        renderWeightHistory({
            weight: document.getElementById("weightInput")?.value || "",
            weightHistory: getCurrentWeightHistory()
        });
        return;
    }

    if (kind === "feeding") {
        renderFeedingHistory({ feedingHistory: getCurrentFeedingHistory() });
        return;
    }

    if (kind === "shed") {
        renderShedHistory({ shedHistory: getCurrentShedHistory() });
    }
}

window.toggleHistoryView = function (kind) {
    const view = historyViewState[kind];

    if (!view) {
        return;
    }

    view.expanded = !view.expanded;
    rerenderHistory(kind);
};

window.setHistoryFilter = function (kind, value) {
    const view = historyViewState[kind];

    if (!view) {
        return;
    }

    view.filter = value || "";
    rerenderHistory(kind);
};

function renderWeightHistory(snake) {
    const list = document.getElementById("weightHistoryList");
    if (!list) return;

    const history = Array.isArray(snake.weightHistory) ? snake.weightHistory : getCurrentWeightHistory();
    const weight = snake.weight || document.getElementById("weightInput")?.value || "";

    if (history.length === 0) {
        if (weight) {
            list.innerHTML = `
                <div class="dashboard-list-item">
                    <span>Latest</span>
                    <span>${weight} g</span>
                </div>
            `;
            renderWeightChart([{ date: new Date().toISOString().slice(0, 10), weight: Number(weight) }]);
            return;
        }

        list.innerHTML = `<p class="empty-message">No weight history yet.</p>`;
        renderWeightChart([]);
        return;
    }

    const entries = history.map((entry, index) => ({
        entry,
        index,
        date: entry.date || entry.day || entry.label || "",
        weight: entry.weight || entry.value || entry.result || entry
    }));
    const meta = prepareHistoryView("weight", entries, weightMatchesHistoryFilter);

    const rows = meta.entries.map(item => `
        <div class="dashboard-list-item">
            <span>${item.date}</span>
            <span>${item.weight} g</span>
            <button type="button" class="gene-action-button"
            onclick="removeWeightHistoryEntry(${item.index})">
                Remove
            </button>
        </div>
    `).join("");

    const emptyLine = rows ? "" : `<p class="empty-message">No weight entries match this filter.</p>`;

    list.innerHTML = rows + emptyLine +
        buildHistoryFooter("weight", meta, buildWeightFilterOptions(meta.filter));

    renderWeightChart(history);
}

function renderFeedingHistory(snake) {
    const list = document.getElementById("feedingHistoryList");
    if (!list) return;

    const history = Array.isArray(snake.feedingHistory) ? snake.feedingHistory : getCurrentFeedingHistory();

    if (history.length === 0) {
        list.innerHTML = `<p class="empty-message">No feeding history yet.</p>`;
        return;
    }

    const entries = history.map((entry, index) => ({
        entry,
        index,
        date: entry.date || entry.day || entry.label || ""
    }));
    const meta = prepareHistoryView("feeding", entries, (item, filter) => (item.entry.result || "") === filter);

    const rows = meta.entries.map(item => {
        const entry = item.entry;
        const feederSize = entry.feederSize || entry.feeder || "";
        const result = entry.result || "";
        const reason = entry.reason || "";
        const details = [feederSize, result, reason].filter(Boolean).join(" - ");

        return `
            <div class="feeding-list-item">
                <span>${item.date}</span>
                <span>${details || "Fed"}</span>
                <button type="button" class="gene-action-button"
                    onclick="removeFeedingHistoryEntry(${item.index})">
                    Remove
                </button>
            </div>
        `;
    }).join("");

    const emptyLine = rows ? "" : `<p class="empty-message">No feeding entries match this filter.</p>`;
    const filterOptions = buildHistoryFilterOptions(
        [...history.map(entry => entry.result || ""), "Accepted", "Refused", "Regurgitated"],
        "All results",
        meta.filter
    );

    list.innerHTML = rows + emptyLine + buildHistoryFooter("feeding", meta, filterOptions);
}

function renderShedHistory(snake) {
    const list = document.getElementById("shedHistoryList");
    if (!list) return;

    const history = Array.isArray(snake.shedHistory) ? snake.shedHistory : getCurrentShedHistory();

    if (history.length === 0) {
        list.innerHTML = `<p class="empty-message">No shed history yet.</p>`;
        return;
    }

    const entries = history.map((entry, index) => ({
        entry,
        index,
        date: entry.date || ""
    }));
    const meta = prepareHistoryView("shed", entries, (item, filter) => (item.entry.quality || "Shed") === filter);

    const rows = meta.entries.map(item => {
        const entry = item.entry;
        const quality = entry.quality || "Shed";
        const notes = entry.notes || "";
        const details = [quality, notes].filter(Boolean).join(" - ");

        return `
            <div class="feeding-list-item">
                <span>${item.date}</span>
                <span>${details}</span>
                <button type="button" class="gene-action-button"
                    onclick="removeShedHistoryEntry(${item.index})">
                    Remove
                </button>
            </div>
        `;
    }).join("");

    const emptyLine = rows ? "" : `<p class="empty-message">No shed entries match this filter.</p>`;
    const filterOptions = buildHistoryFilterOptions(
        [...history.map(entry => entry.quality || "Shed"), "Complete", "Partial", "Retained Eye Caps", "Retained Tail Tip"],
        "All qualities",
        meta.filter
    );

    list.innerHTML = rows + emptyLine + buildHistoryFooter("shed", meta, filterOptions);
}

function removeWeightHistoryEntry(index) {
    const history = getCurrentWeightHistory();
    if (index < 0 || index >= history.length) {
        return;
    }

    const removed = history[index];
    history.splice(index, 1);

    // Removing the newest weigh-in makes the one before it current, as long as
    // the field was only echoing a weigh-in and not a hand-typed weight.
    const weightInput = document.getElementById("weightInput");
    const stored = Number(String(weightInput?.value || "").replace(/[^0-9.]/g, ""));
    const wasWeighIn = history.concat([removed])
        .some(entry => Number(entry && (entry.weight ?? entry.value)) === stored);
    const latest = window.SnakeData.latestWeighIn({ weightHistory: history });

    if (wasWeighIn && latest && weightInput.value !== String(latest.weight)) {
        weightInput.value = String(latest.weight);
        updateFeederSuggestion();
    }

    renderWeightHistory({
        weight: weightInput.value,
        weightHistory: getCurrentWeightHistory()
    });
    persistCurrentHistories();
}

function removeFeedingHistoryEntry(index) {
    const history = getCurrentFeedingHistory();
    if (index < 0 || index >= history.length) {
        return;
    }

    const removedEntry = history[index];

    if (removedEntry && removedEntry.stockCounted && window.SnakeFeeders) {
        window.SnakeFeeders.restoreFeeder(removedEntry.feederSize, 1);
    }

    history.splice(index, 1);
    renderFeedingHistory({ feedingHistory: getCurrentFeedingHistory() });
    persistCurrentHistories();
}

function removeShedHistoryEntry(index) {
    const history = getCurrentShedHistory();
    if (index < 0 || index >= history.length) {
        return;
    }

    history.splice(index, 1);
    renderShedHistory({ shedHistory: getCurrentShedHistory() });
    persistCurrentHistories();
}

// ---- Acquisition & sale ---------------------------------------------------
//
// The money fields are deliberately simple: what it cost, who it came from,
// what it sold for, and where. The Finances page totals these same fields, so
// nothing is typed twice. Produced snakes show parentage instead of a purchase
// price, and a produced snake is never counted as a purchase.

function escapeMoneyText(value) {
    return String(value === undefined || value === null ? "" : value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function moneyOrBlank(value) {
    const number = Number(value);

    if (!Number.isFinite(number) || number <= 0) {
        return "";
    }

    return Math.round(number * 100) / 100;
}

function formatSnakeMoney(value) {
    if (window.SnakeFinance) {
        return window.SnakeFinance.formatMoney(value);
    }

    return `$${Number(value || 0).toFixed(2)}`;
}

function normalizeParentLabel(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function findSnakeIdByParentLabel(label) {
    const target = normalizeParentLabel(label);

    if (!target) {
        return "";
    }

    const currentId = editingIndex !== null && snakes[editingIndex] ? snakes[editingIndex].id : "";
    const match = snakes.find(snake => {
        if (!snake || snake.id === currentId) {
            return false;
        }

        const candidates = [
            snake.name,
            snake.ID,
            snake.morph,
            `${snake.name || ""} - ${snake.ID || snake.morph || ""}`,
            `${snake.name || ""} — ${snake.ID || snake.morph || ""}`
        ];

        return candidates.some(candidate => normalizeParentLabel(candidate) === target);
    });

    return match ? match.id : "";
}

function getParentOptionLabel(snake) {
    const identity = snake.ID || snake.morph || "";
    const sex = snake.sex ? ` (${snake.sex})` : "";

    return identity ? `${snake.name || "Unnamed"} — ${identity}${sex}` : `${snake.name || "Unnamed"}${sex}`;
}

function fillParentSelect(selectId, selectedId, fallbackLabel, emptyLabel) {
    const select = document.getElementById(selectId);

    if (!select) {
        return;
    }

    const currentId = editingIndex !== null && snakes[editingIndex] ? snakes[editingIndex].id : "";
    const options = [`<option value="">${escapeMoneyText(emptyLabel)}</option>`];

    snakes.forEach(snake => {
        if (!snake || snake.id === currentId) {
            return;
        }

        options.push(`<option value="${escapeMoneyText(snake.id)}">${escapeMoneyText(getParentOptionLabel(snake))}</option>`);
    });

    // A parent that was sold on or deleted should not silently become "blank"
    // the next time this record is saved. Keep the id and label the gap.
    if (selectedId && !snakes.some(snake => snake.id === selectedId)) {
        const missingLabel = fallbackLabel
            ? `${fallbackLabel} (no longer in the collection)`
            : "Parent no longer in the collection";

        options.push(`<option value="${escapeMoneyText(selectedId)}">${escapeMoneyText(missingLabel)}</option>`);
    }

    select.innerHTML = options.join("");
    select.value = selectedId || findSnakeIdByParentLabel(fallbackLabel) || "";
}

function fillClutchSelect(selectedId) {
    const select = document.getElementById("clutchInput");

    if (!select) {
        return;
    }

    const clutches = window.SnakeData.readStorageArray("clutches", []);
    const options = [`<option value="">Not linked</option>`];
    let hasSelected = false;

    clutches.forEach(clutch => {
        if (!clutch || !clutch.id) {
            return;
        }

        if (clutch.id === selectedId) {
            hasSelected = true;
        }

        const dateLine = clutch.laidDate ? ` · laid ${clutch.laidDate}` : "";
        options.push(`<option value="${escapeMoneyText(clutch.id)}">${escapeMoneyText(clutch.id + dateLine)}</option>`);
    });

    if (selectedId && !hasSelected) {
        options.push(`<option value="${escapeMoneyText(selectedId)}">${escapeMoneyText(selectedId)}</option>`);
    }

    select.innerHTML = options.join("");
    select.value = selectedId || "";

    const note = document.getElementById("parentageNote");

    if (note) {
        if (clutches.length === 0) {
            note.textContent = "No clutches on file yet. The Outcomes page creates clutch records when eggs hatch; you can still pick the parents here.";
        } else {
            note.textContent = "Leave a parent blank if it is not known. Picking parents keeps this animal's line searchable in breeding plans.";
        }
    }
}

function fillSaleExpoSelect(selectedId) {
    const select = document.getElementById("saleExpoInput");

    if (!select) {
        return;
    }

    const expos = window.SnakeFinance ? window.SnakeFinance.getExpos() : [];
    const options = [`<option value="">Not at a show</option>`];
    let hasSelected = false;

    expos
        .slice()
        .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
        .forEach(expo => {
            if (expo.id === selectedId) {
                hasSelected = true;
            }

            const dateLine = expo.date ? ` · ${expo.date}` : "";
            options.push(`<option value="${escapeMoneyText(expo.id)}">${escapeMoneyText(expo.name + dateLine)}</option>`);
        });

    if (selectedId && !hasSelected) {
        options.push(`<option value="${escapeMoneyText(selectedId)}">Show no longer on file</option>`);
    }

    select.innerHTML = options.join("");
    select.value = selectedId || "";
}

function fillMoneyDatalists() {
    const sellers = new Set();
    const buyers = new Set();
    const directory = window.SnakeBuyers && window.SnakeBuyers.getBuyers
        ? window.SnakeBuyers.getBuyers()
        : [];

    directory.forEach(buyer => {
        if (buyer && buyer.name) {
            buyers.add(buyer.name);
        }
    });

    snakes.forEach(snake => {
        if (snake && snake.purchasedFrom) {
            sellers.add(snake.purchasedFrom);
        }

        if (snake && snake.soldTo) {
            buyers.add(snake.soldTo);
        }

        if (snake && snake.holdBuyer) {
            buyers.add(snake.holdBuyer);
        }
    });

    const renderList = (id, values) => {
        const list = document.getElementById(id);

        if (!list) {
            return;
        }

        list.innerHTML = [...values]
            .sort((a, b) => a.localeCompare(b))
            .map(value => `<option value="${escapeMoneyText(value)}"></option>`)
            .join("");
    };

    renderList("sellerOptions", sellers);
    renderList("buyerOptions", buyers);
}

function updateAcquisitionFields() {
    const sourceInput = document.getElementById("acquisitionSourceInput");

    if (!sourceInput) {
        return;
    }

    const source = sourceInput.value;
    const showingParentage = source === "produced";

    document.querySelectorAll(".money-purchase-field").forEach(field => {
        field.style.display = showingParentage ? "none" : "";
    });

    const parentage = document.getElementById("parentageFields");

    if (parentage) {
        parentage.style.display = showingParentage ? "" : "none";
    }

    updateMoneySummary();
}

function updateMoneySummary() {
    const summary = document.getElementById("acquisitionSummary");

    if (!summary) {
        return;
    }

    const source = document.getElementById("acquisitionSourceInput").value;
    const purchase = source === "produced" ? 0 : Number(document.getElementById("purchasePriceInput").value) || 0;
    const sale = Number(document.getElementById("salePriceInput").value) || 0;
    const askingInput = document.getElementById("askingPriceInput");
    const asking = askingInput ? Number(askingInput.value) || 0 : 0;
    const parts = [];

    if (source === "produced") {
        parts.push('<span class="money-summary-item">Produced here — no purchase price counted.</span>');
    } else if (purchase > 0) {
        parts.push(`<span class="money-summary-item">Cost <strong>${formatSnakeMoney(purchase)}</strong></span>`);
    }

    if (sale > 0) {
        parts.push(`<span class="money-summary-item">Sold for <strong>${formatSnakeMoney(sale)}</strong></span>`);
    } else if (asking > 0) {
        parts.push(`<span class="money-summary-item">Asking <strong>${formatSnakeMoney(asking)}</strong> &mdash; not counted until it sells</span>`);
    }

    if (sale > 0) {
        const difference = sale - purchase;
        const label = difference >= 0 ? "Profit" : "Loss";
        const className = difference >= 0 ? "money-profit" : "money-loss";

        parts.push(`<span class="money-summary-item ${className}">${label} <strong>${formatSnakeMoney(Math.abs(difference))}</strong></span>`);
    } else if (purchase > 0) {
        parts.push('<span class="money-summary-item">Not sold yet — profit appears once a sale price is recorded.</span>');
    }

    summary.innerHTML = parts.length > 0
        ? parts.join("")
        : '<span class="money-summary-item">No money recorded for this snake yet.</span>';
}

// ---- Hold and deposit -----------------------------------------------------

function getHoldDraft() {
    return {
        status: document.getElementById("statusInput").value,
        holdBuyer: document.getElementById("holdBuyerInput").value,
        holdPrice: document.getElementById("holdPriceInput").value,
        holdDeposit: document.getElementById("holdDepositInput").value,
        holdDepositDate: document.getElementById("holdDepositDateInput").value,
        holdDueDate: document.getElementById("holdDueDateInput").value,
        holdNote: document.getElementById("holdNoteInput").value,
        holdPaymentPlan: document.getElementById("holdPaymentPlanInput").checked,
        salePrice: document.getElementById("salePriceInput").value
    };
}

// The asking price is the public listing price, not ledger money: it is what the
// Available page on the website shows while the animal is for sale. On Hold
// keeps it so a held animal can still show a price if no agreed price is set.
function updateListingFields() {
    const block = document.getElementById("listingFields");
    const statusInput = document.getElementById("statusInput");

    if (!block || !statusInput) {
        return;
    }

    block.hidden = !["Available", "On Hold"].includes(statusInput.value);
}

function updateHoldVisibility() {
    const block = document.getElementById("holdFields");

    if (!block) {
        return;
    }

    const draft = getHoldDraft();
    const hasDetails = Boolean(
        draft.holdBuyer.trim()
        || draft.holdPrice
        || draft.holdDeposit
        || draft.holdDepositDate
        || draft.holdDueDate
        || draft.holdNote.trim()
        || draft.holdPaymentPlan
    );

    block.hidden = !["Available", "On Hold", "Sold"].includes(draft.status) && !hasDetails;
}

function updateHoldSummary() {
    const summary = document.getElementById("holdSummary");

    if (!summary) {
        return;
    }

    updateHoldVisibility();

    const helper = window.SaleHolds;
    const financeSettings = window.SnakeFinance && window.SnakeFinance.getSettings
        ? window.SnakeFinance.getSettings()
        : {};
    const text = helper
        ? helper.getSaleSummary(getHoldDraft(), {
            formatMoney: formatSnakeMoney,
            graceDays: financeSettings.holdGraceDays
        })
        : "";

    summary.innerHTML = text
        ? `<span class="money-summary-item">${escapeMoneyText(text)}</span>`
        : '<span class="money-summary-item">No hold or deposit recorded.</span>';

    updateHoldHistorySummary();
}

// Released holds stay on the record after their working fields are cleared.
function updateHoldHistorySummary() {
    const box = document.getElementById("holdHistorySummary");

    if (!box) {
        return;
    }

    const snake = editingIndex !== null && snakes[editingIndex] ? snakes[editingIndex] : null;
    const helper = window.SaleHolds;
    const lines = snake && helper
        ? helper.getReleasedHoldLines(snake, { formatMoney: formatSnakeMoney })
        : [];

    if (lines.length === 0) {
        box.hidden = true;
        box.innerHTML = "";
        return;
    }

    box.hidden = false;
    box.innerHTML = `<strong>Previous holds</strong>${lines
        .map(line => `<span class="money-summary-item">${escapeMoneyText(line)}</span>`)
        .join("")}`;
}

function initMoneySection() {
    const sourceInput = document.getElementById("acquisitionSourceInput");

    if (!sourceInput) {
        return;
    }

    const snake = editingIndex !== null && snakes[editingIndex] ? snakes[editingIndex] : null;
    const derivedSource = snake
        ? (snake.acquisitionSource || (snake.clutchId || snake.dam || snake.sire ? "produced" : ""))
        : "";

    sourceInput.value = derivedSource;
    document.getElementById("purchasedFromInput").value = snake ? snake.purchasedFrom || "" : "";
    document.getElementById("purchasePriceInput").value = snake && snake.purchasePrice ? snake.purchasePrice : "";
    document.getElementById("purchaseDateInput").value = snake ? snake.purchaseDate || snake.acquiredDate || "" : "";
    document.getElementById("soldToInput").value = snake ? snake.soldTo || "" : "";
    document.getElementById("askingPriceInput").value = snake && snake.askingPrice ? snake.askingPrice : "";
    document.getElementById("salePriceInput").value = snake && snake.salePrice ? snake.salePrice : "";
    document.getElementById("saleDateInput").value = snake ? snake.saleDate || "" : "";
    document.getElementById("holdBuyerInput").value = snake ? snake.holdBuyer || "" : "";
    document.getElementById("holdPriceInput").value = snake && snake.holdPrice ? snake.holdPrice : "";
    document.getElementById("holdDepositInput").value = snake && snake.holdDeposit ? snake.holdDeposit : "";
    document.getElementById("holdDepositDateInput").value = snake ? snake.holdDepositDate || "" : "";
    document.getElementById("holdDueDateInput").value = snake ? snake.holdDueDate || "" : "";
    document.getElementById("holdNoteInput").value = snake ? snake.holdNote || "" : "";
    document.getElementById("holdPaymentPlanInput").checked = Boolean(snake && snake.holdPaymentPlan);

    fillParentSelect("sireInput", snake ? snake.sireId || "" : "", snake ? snake.sire || "" : "", "Not recorded");
    fillParentSelect("damInput", snake ? snake.damId || "" : "", snake ? snake.dam || "" : "", "Not recorded");
    fillClutchSelect(snake ? snake.clutchId || "" : "");
    fillSaleExpoSelect(snake ? snake.saleExpoId || "" : "");
    fillMoneyDatalists();
    updateAcquisitionFields();
    updateListingFields();
    updateHoldVisibility();
    updateHoldSummary();

    // A parent picked here can decide the maker, so the Genetics section is
    // refreshed as soon as the choice changes.
    ["sireInput", "damInput"].forEach(id => {
        const select = document.getElementById(id);

        if (select) {
            select.addEventListener("change", updateBananaMakerField);
        }
    });

    const statusInput = document.getElementById("statusInput");

    if (statusInput) {
        statusInput.addEventListener("change", () => {
            const saleDate = document.getElementById("saleDateInput");
            const salePrice = document.getElementById("salePriceInput");
            const holdPrice = Number(document.getElementById("holdPriceInput").value) || 0;

            if (statusInput.value === "Sold" && saleDate && !saleDate.value) {
                const today = new Date();
                const month = String(today.getMonth() + 1).padStart(2, "0");
                const day = String(today.getDate()).padStart(2, "0");

                saleDate.value = `${today.getFullYear()}-${month}-${day}`;
            }

            // A hold already knows the agreed price, so a sale starts from it.
            if (statusInput.value === "Sold" && salePrice && !salePrice.value && holdPrice > 0) {
                salePrice.value = String(holdPrice);
            }

            updateRetirementFields(true);
            updateListingFields();
            updateMoneySummary();
            updateHoldVisibility();
            updateHoldSummary();
        });
    }

    updateRetirementFields(false);
}

async function saveSnakeFromPage() {
    const name = document.getElementById("nameInput").value.trim();
    const collectionId = document.getElementById("snakeIDInput").value.trim();

    if (name === "" || collectionId === "") {
        expandSectionContaining(document.getElementById("nameInput"));
        alert("Please enter at least a name and ID.");
        return;
    }

    if (editingIndex === null && window.SnakePlans && window.SnakePlans.BILLING_LIVE && window.SnakePlans.ready) {
        await window.SnakePlans.ready;
        const session = window.CloudSync && await window.CloudSync.getSession().catch(() => null);
        if (session) {
            const limit = window.SnakePlans.getPlan().animals;
            if (Number.isFinite(limit) && snakes.length >= limit) {
                alert(`Your ${window.SnakePlans.getPlan().name} plan allows up to ${limit} animals. Upgrade to add another animal.`);
                return;
            }
        }
    }

    // A phone photo can still be uploading when Save is pressed; finish it, and
    // give any leftover device-only photo one more chance at the cloud, before
    // the record is written.
    await waitForPhotoUploads();
    await uploadDeviceOnlyPhotos();

    const imageValue = document.getElementById("imageInput").value.trim();

    if (imageValue.startsWith("blob:")) {
        expandSectionContaining(document.getElementById("imageInput"));
        alert("The photo is still uploading. Try saving again in a moment.");
        return;
    }

    const existingSnake = editingIndex !== null && snakes[editingIndex]
        ? snakes[editingIndex]
        : {};
    const status = document.getElementById("statusInput").value;
    const isRetired = window.SnakeData.isRetiredStatus(status);

    const source = document.getElementById("acquisitionSourceInput").value;
    const holdDeposit = moneyOrBlank(document.getElementById("holdDepositInput").value);
    const holdDepositDate = document.getElementById("holdDepositDateInput").value
        || (holdDeposit === "" ? "" : window.getTodayText());
    const sireId = document.getElementById("sireInput").value;
    const damId = document.getElementById("damInput").value;
    const sireSnake = snakes.find(candidate => candidate.id === sireId) || null;
    const damSnake = snakes.find(candidate => candidate.id === damId) || null;

    const snake = {
        ...existingSnake,
        id: existingSnake.id || window.SnakeData.createSnakeId({ name, ID: collectionId }, snakes.length),
        name,
        ID: collectionId,
        binNumber: document.getElementById("binNumberInput").value.trim(),
        sex: document.getElementById("sexInput").value,
        weight: document.getElementById("weightInput").value,
        weightHistory: [...getCurrentWeightHistory()],
        lastFed: document.getElementById("lastFedInput").value,
        feedingIntervalDays: document.getElementById("feedingIntervalInput").value || 7,
        feederSize: document.getElementById("feederSizeInput").value.trim(),
        feedingHistory: [...getCurrentFeedingHistory()],
        shedHistory: [...getCurrentShedHistory()],
        healthHistory: [...getCurrentHealthHistory()],
        ...getQuarantineFormValues(),
        hatchDate: document.getElementById("hatchDateInput").value,
        hatchYear: document.getElementById("hatchYearInput").value,
        acquiredDate: document.getElementById("acquiredDateInput").value,
        status,
        retiredDate: isRetired ? document.getElementById("retiredDateInput").value : "",
        retiredReason: isRetired ? document.getElementById("retiredReasonInput").value.trim() : "",
        retiredNote: isRetired ? document.getElementById("retiredNoteInput").value.trim() : "",
        retiredFromStatus: isRetired
            ? (existingSnake.retiredFromStatus
                || (existingSnake.status && existingSnake.status !== status ? existingSnake.status : ""))
            : "",
        genes: currentGenes,
        // A defect is a permanent fact about the animal, so it is read from the
        // form on every save. If the catalog failed to load, keep what the
        // record already had instead of silently clearing it.
        defects: window.SnakeDefects
            ? getSelectedDefects()
            : (Array.isArray(existingSnake.defects) ? existingSnake.defects : []),
        defectNote: document.getElementById("defectNoteInput")
            ? document.getElementById("defectNoteInput").value.trim()
            : existingSnake.defectNote || "",
        acquisitionSource: source,
        purchasedFrom: source === "produced"
            ? ""
            : document.getElementById("purchasedFromInput").value.trim(),
        purchasePrice: source === "produced"
            ? ""
            : moneyOrBlank(document.getElementById("purchasePriceInput").value),
        purchaseDate: source === "produced"
            ? ""
            : document.getElementById("purchaseDateInput").value,
        // Only a male Banana/Coral Glow can be a maker. The field is cleared on
        // a female or a non-Banana record so a stale value never follows a
        // record whose sex or genes changed.
        bananaMaker: (() => {
            const block = document.getElementById("bananaMakerBlock");
            const makerSelect = document.getElementById("bananaMakerInput");

            return block && !block.hidden && makerSelect && window.BananaMaker
                ? window.BananaMaker.normalizeMaker(makerSelect.value)
                : "";
        })(),
        sireId,
        damId,
        sire: sireSnake
            ? window.SnakeData.getSnakeLabelByReference(snakes, sireSnake.id)
            : (sireId ? existingSnake.sire || "" : (existingSnake.sireId ? "" : existingSnake.sire || "")),
        dam: damSnake
            ? window.SnakeData.getSnakeLabelByReference(snakes, damSnake.id)
            : (damId ? existingSnake.dam || "" : (existingSnake.damId ? "" : existingSnake.dam || "")),
        clutchId: document.getElementById("clutchInput").value,
        soldTo: document.getElementById("soldToInput").value.trim(),
        askingPrice: moneyOrBlank(document.getElementById("askingPriceInput").value),
        salePrice: moneyOrBlank(document.getElementById("salePriceInput").value),
        saleDate: document.getElementById("saleDateInput").value,
        saleExpoId: document.getElementById("saleExpoInput").value,
        holdBuyer: document.getElementById("holdBuyerInput").value.trim(),
        holdPrice: moneyOrBlank(document.getElementById("holdPriceInput").value),
        holdDeposit,
        holdDepositDate,
        holdDueDate: document.getElementById("holdDueDateInput").value,
        holdNote: document.getElementById("holdNoteInput").value.trim(),
        holdPaymentPlan: document.getElementById("holdPaymentPlanInput").checked
    };

    // Drop the old duplicate code on edit, while retaining genuine morph labels.
    if (snake.morph && (snake.morph === existingSnake.ID || snake.morph === collectionId)) {
        delete snake.morph;
    }

    // The Main Photo URL field is authoritative for the main photo; the
    // gallery array rides along so every photo syncs with the snapshot.
    let savedPhotos = [...currentPhotos];

    if (savedPhotos.length === 0) {
        savedPhotos = imageValue ? [{ url: imageValue, addedAt: null }] : [];
    } else if (imageValue && imageValue !== savedPhotos[0].url) {
        savedPhotos[0] = { url: imageValue, addedAt: savedPhotos[0].addedAt || null };
    }

    snake.photos = savedPhotos;
    snake.image = savedPhotos.length > 0 ? savedPhotos[0].url : "Images/TheSnakeRoom.jpg";

    if (pendingFeedingHold) {
        snake.feedingHold = { ...pendingFeedingHold };
    }

    if (editingIndex === null || !snakes[editingIndex]) {
        snakes.push(snake);
    } else {
        snakes[editingIndex] = snake;
    }

    saveSnakes();
    await publishListingPhotos(snake);

    // The storefront reads this shop's published document, so saving here is
    // the publish step. It never blocks the save or the navigation.
    if (window.StorefrontSync) {
        window.StorefrontSync.publishQuietly();
    }

    window.location.href = returnToScanAfterSave
        ? "scan-session.html?mode=edit&resume=1"
        : "snakes.html";
}

window.updateFeederSuggestion = updateFeederSuggestion;
window.useSuggestedFeederSize = useSuggestedFeederSize;
window.updateGeneButtons = updateGeneButtons;
window.updateBananaMakerField = updateBananaMakerField;
window.setBananaMakerChoice = setBananaMakerChoice;
window.addGene = addGene;
window.addParsedGenes = addParsedGenes;
window.addCustomGene = addCustomGene;
window.removeGene = removeGene;
window.updateImagePreview = updateImagePreview;
window.updateAcquisitionFields = updateAcquisitionFields;
window.updateHoldSummary = updateHoldSummary;
window.updateMoneySummary = updateMoneySummary;
window.updateRetirementFields = updateRetirementFields;
window.addWeightHistoryEntry = addWeightHistoryEntry;
window.addFeedingHistoryEntry = addFeedingHistoryEntry;
window.updateFeedingReasonVisibility = updateFeedingReasonVisibility;
window.endFeedingHoldFromForm = endFeedingHoldFromForm;
window.addShedHistoryEntry = addShedHistoryEntry;
window.addHealthHistoryEntry = addHealthHistoryEntry;
window.removeHealthHistoryEntry = removeHealthHistoryEntry;
window.resolveHealthFollowUp = resolveHealthFollowUp;
window.updateQuarantineReleaseFields = updateQuarantineReleaseFields;
window.removeWeightHistoryEntry = removeWeightHistoryEntry;
window.removeFeedingHistoryEntry = removeFeedingHistoryEntry;

// ---- Transfer to another keeper -------------------------------------------
//
// A saved record can be handed to another Snake Room account by email. The
// sender's copy stays exactly where it is, carrying the transfer bookkeeping,
// so nothing disappears if the other side never claims it. Only the animal and
// its history are sent (see transfer-helpers.js).
(function wireTransferPanel() {
    const block = document.getElementById("transferFields");

    if (!block) {
        return;
    }

    const emailInput = document.getElementById("transferEmailInput");
    const noteInput = document.getElementById("transferNoteInput");
    const sendButton = document.getElementById("sendTransferButton");
    const cancelButton = document.getElementById("cancelTransferButton");
    const status = document.getElementById("transferStatus");

    function record() {
        return editingIndex === null ? null : snakes[editingIndex] || null;
    }

    function setStatus(message, isError) {
        status.textContent = message || "";
        status.style.color = isError ? "var(--goldenrod-color)" : "";
    }

    function render() {
        const snake = record();

        if (!snake) {
            block.hidden = true;
            return;
        }

        block.hidden = false;

        const pending = Boolean(snake.transferId && snake.transferTo);

        sendButton.hidden = pending;
        cancelButton.hidden = !pending;
        emailInput.disabled = pending;
        noteInput.disabled = pending;

        if (pending) {
            setStatus(
                `Sent to ${snake.transferTo}` +
                (snake.transferSentAt ? ` on ${snake.transferSentAt}` : "") +
                ". Waiting for them to accept it."
            );
        }
    }

    sendButton.addEventListener("click", async () => {
        const snake = record();

        if (!snake) {
            return;
        }

        if (!window.TransferSync) {
            setStatus("Transfers need the cloud scripts. Reload the page.", true);
            return;
        }

        sendButton.disabled = true;
        setStatus("Sending\u2026");

        try {
            const result = await window.TransferSync.send(snake, emailInput.value, noteInput.value);

            if (!result.ok) {
                setStatus(result.error, true);
                return;
            }

            snake.transferId = result.id;
            snake.transferTo = result.to;
            snake.transferSentAt = new Date().toISOString().slice(0, 10);

            snakes[editingIndex] = snake;
            saveSnakes();
            render();
        } finally {
            sendButton.disabled = false;
        }
    });

    cancelButton.addEventListener("click", async () => {
        const snake = record();

        if (!snake || !snake.transferId) {
            return;
        }

        cancelButton.disabled = true;

        try {
            const result = await window.TransferSync.cancel(snake.transferId);

            if (!result.ok) {
                setStatus(result.error, true);
                return;
            }

            delete snake.transferId;
            delete snake.transferTo;
            delete snake.transferSentAt;

            snakes[editingIndex] = snake;
            saveSnakes();
            setStatus("Transfer cancelled.");
            render();
        } finally {
            cancelButton.disabled = false;
        }
    });

    render();
})();
window.removeShedHistoryEntry = removeShedHistoryEntry;
window.removePhoto = removePhoto;
window.makePhotoMain = makePhotoMain;
window.publishPhotoFromForm = publishPhotoFromForm;
window.unpublishPhotoFromForm = unpublishPhotoFromForm;
window.uploadPhotoFromForm = uploadPhotoFromForm;
window.saveSnakeFromPage = saveSnakeFromPage;

setupCollapsibleSections();
setupDefectOptions();
setupGeneOptions();
setupGeneShortcutEditor();
setupFeedingReasonOptions();
setupHealthOptions();
fillFormForEdit();
setupPairingReadinessPanel();
initMoneySection();
initBananaMakerField();
expandSnakeSectionFromHash();
window.addEventListener("hashchange", expandSnakeSectionFromHash);

["quarantineStartInput", "quarantineEndInput", "quarantineReasonInput", "quarantineNotesInput"]
    .forEach(id => {
        const input = document.getElementById(id);
        if (input) input.addEventListener("change", renderQuarantineStatus);
    });

const photoFileInput = document.getElementById("photoFileInput");
const cameraFileInput = document.getElementById("cameraFileInput");
const cameraPhotoButton = document.getElementById("cameraPhotoButton");

if (photoFileInput) {
    photoFileInput.addEventListener("change", handlePhotoFileChange);
}

if (cameraFileInput) {
    cameraFileInput.addEventListener("change", handlePhotoFileChange);
}

if (cameraPhotoButton && cameraFileInput) {
    cameraPhotoButton.addEventListener("click", () => cameraFileInput.click());
}

// Which photos this keeper already shares, so each thumbnail shows Publish or
// Unpublish from the first paint.
loadPublishedPhotoRows();

// The floating Save pill shows whenever the normal save row is scrolled out
// of view, so long forms can be saved without scrolling to the bottom.
const saveActionsRow = document.getElementById("saveActionsRow");
const floatingSaveBar = document.getElementById("floatingSaveBar");

if (saveActionsRow && floatingSaveBar && "IntersectionObserver" in window) {
    const saveRowObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            floatingSaveBar.classList.toggle("hidden", entry.isIntersecting);
        });
    });

    saveRowObserver.observe(saveActionsRow);
}
