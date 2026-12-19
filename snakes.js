let snakes = loadSnakes();
let editingIndex = null;
let currentGenes = [];
let collectionView = localStorage.getItem("collectionView") || "cards";
let selectedSnakeIndexes = new Set();
let collectionNoticeTimer = null;

const snakeGrid = document.getElementById("snakeGrid");
const snakeTableWrapper = document.getElementById("snakeTableWrapper");

const SEX_FILTER_OPTIONS = ["All", "Female", "Male", "Unknown"];
const STATUS_FILTER_OPTIONS = [...window.SnakeData.SNAKE_STATUSES, "Retired"];
const READINESS_FILTER_OPTIONS = [
    { key: "any", label: "Any" },
    { key: "ready", label: "Breedable" },
    { key: "notReady", label: "Not ready" }
];
let collectionFilters = loadCollectionFilters();

function loadCollectionFilters() {
    try {
        const saved = JSON.parse(localStorage.getItem("collectionFilters"));

        if (saved && typeof saved === "object") {
            return {
                sex: saved.sex || "All",
                statuses: Array.isArray(saved.statuses) ? saved.statuses : [],
                morphText: saved.morphText || "",
                genes: Array.isArray(saved.genes) ? saved.genes : [],
                geneMatch: saved.geneMatch === "all" ? "all" : "any",
                readiness: ["ready", "notReady"].includes(saved.readiness)
                    ? saved.readiness
                    : "any"
            };
        }
    } catch (error) {
        // Corrupted value falls through to the defaults.
    }

    return {
        sex: "All",
        statuses: [],
        morphText: "",
        genes: [],
        geneMatch: "any",
        readiness: "any"
    };
}

function saveCollectionFilters() {
    localStorage.setItem("collectionFilters", JSON.stringify(collectionFilters));
}

function getActiveFilterCount() {
    let count = 0;

    if (collectionFilters.sex !== "All") count += 1;
    if (collectionFilters.statuses.length > 0) count += 1;
    if (collectionFilters.morphText.trim() !== "") count += 1;
    if (collectionFilters.genes.length > 0) count += 1;
    if (collectionFilters.readiness !== "any") count += 1;

    return count;
}

function snakeMatchesGene(snake, geneName) {
    const searchName = String(geneName).toLowerCase();
    const hasGene = Array.isArray(snake.genes) && snake.genes.some(gene =>
        String(gene.name || "").toLowerCase() === searchName
    );

    if (hasGene) {
        return true;
    }

    // Older records keep genes in the morph text instead of the genes array.
    return ["morph", "name", "ID"].some(field =>
        String(snake[field] || "").toLowerCase().includes(searchName)
    );
}

function snakeMatchesGeneFilters(snake) {
    if (collectionFilters.genes.length === 0) {
        return true;
    }

    const matches = collectionFilters.genes.map(geneName => snakeMatchesGene(snake, geneName));

    return collectionFilters.geneMatch === "all"
        ? matches.every(Boolean)
        : matches.some(Boolean);
}

function loadSnakes() {
    return window.SnakeData.loadSnakesWithIds(window.SnakeData.defaultSnakes);
}

function saveSnakes() {
    window.SnakeData.saveStorageArray("snakes", snakes);
}

function goToSnakeForm(index) {
    window.location.href = `snake-form.html?index=${index}`;
}

function updateFeederSuggestion() {
    const suggestionText = document.getElementById("feederSuggestionText");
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

function setCollectionView(viewName) {
    collectionView = viewName;
    localStorage.setItem("collectionView", viewName);
    renderSnakes();
}

function getTodayText() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function updateViewButtons() {
    document.getElementById("cardsViewButton")
        .classList.toggle("active-view-button", collectionView === "cards");

    document.getElementById("tableViewButton")
        .classList.toggle("active-view-button", collectionView === "table");
}

function updateBulkActionBar() {
    const bulkActionBar = document.getElementById("bulkActionBar");
    const selectedCount = document.getElementById("selectedCount");
    const bulkFedDateInput = document.getElementById("bulkFedDateInput");
    const count = selectedSnakeIndexes.size;

    if (bulkFedDateInput.value === "") {
        bulkFedDateInput.value = getTodayText();
    }

    selectedCount.textContent = count === 1 ? "1 selected" : 
    `${count} selected`;
    bulkActionBar.style.display = collectionView === "table" || count > 0 ?
    "flex" : "none";
}

function escapeHealthText(value) {
    return String(value === undefined || value === null ? "" : value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

// A recorded defect stays on the collection card so an animal is never sold,
// traded or paired without the keeper seeing it. The scorecard reads the same
// field and counts the animal as an unhealthy hatchling.
function getDefectBadgeHtml(snake) {
    const labels = window.SnakeDefects ? window.SnakeDefects.labels(snake) : [];

    if (labels.length === 0) {
        return "";
    }

    const text = labels.join(", ");

    return `<span class="defect-badge" title="Recorded defect: ${escapeHealthText(text)}">${escapeHealthText(text)}</span>`;
}

// A male Banana or Coral Glow is a maker, and which sex his hatchlings will be
// is the first thing a buyer asks. The badge follows the recorded maker, or the
// one its parents point to when nothing was written on the record.
function getBananaMakerBadgeHtml(snake) {
    const badge = window.BananaMaker && window.BananaMaker.getBadge
        ? window.BananaMaker.getBadge(snake, snakes)
        : null;

    if (!badge) {
        return "";
    }

    return `<span class="maker-pill ${escapeHealthText(badge.className)}" title="${escapeHealthText(badge.title)}">${escapeHealthText(badge.label)}</span>`;
}

function getGeneDescription(geneRecord) {
    if (window.GeneTools) {
        return window.GeneTools.describeGene(geneRecord);
    }

    return geneRecord.name;
}

// Possible hets get the "probhet" pill colour; every other gene keeps the
// plain pill it has always had.
function getStoredGenePillClass(geneRecord) {
    if (window.GeneTools && window.GeneTools.getStoredGenePillClass) {
        return window.GeneTools.getStoredGenePillClass(geneRecord);
    }

    return "";
}

function getSnakeIdentityText(snake) {
    return window.SnakeData.getSnakeIdentityText(snake);
}

function setupGeneOptions() {
    const geneOptions = document.getElementById("geneOptions");

    if (!geneOptions || !window.GeneTools) {
        return;
    }

    geneOptions.innerHTML = window.GeneTools.catalog.map(gene => `
        <option value="${gene.name}"></option>
    `).join("");
}

function hideCustomGenePanel() {
    document.getElementById("customGenePanel").style.display = "none";
}

function showCustomGenePanel() {
    document.getElementById("customGenePanel").style.display = "grid";
}

const SORT_OPTIONS = [
    { key: "none", label: "Default Order" },
    { key: "nameAsc", label: "Name (A-Z)" },
    { key: "nameDesc", label: "Name (Z-A)" },
    { key: "morphAsc", label: "ID (A-Z)" },
    { key: "morphDesc", label: "ID (Z-A)" },
    { key: "binNumberAsc", label: "Bin Number (Low-High)" },
    { key: "binNumberDesc", label: "Bin Number (High-Low)" },
    { key: "sexAsc", label: "Sex (Females First)" },
    { key: "sexDesc", label: "Sex (Males First)" },
    { key: "weightDesc", label: "Weight (High-Low)" },
    { key: "weightAsc", label: "Weight (Low-High)" },
    { key: "fedAsc", label: "Last Fed (Oldest First)" },
    { key: "fedDesc", label: "Last Fed (Newest First)" },
    { key: "intervalAsc", label: "Feeding Interval (Shortest)" },
    { key: "intervalDesc", label: "Feeding Interval (Longest)" },
    { key: "feederAsc", label: "Feeder (A-Z)" },
    { key: "feederDesc", label: "Feeder (Z-A)" },
    { key: "statusAsc", label: "Status (A-Z)" },
    { key: "statusDesc", label: "Status (Z-A)" }
];
let currentSortKey = loadSortKey();

function loadSortKey() {
    const saved = localStorage.getItem("collectionSort");

    return SORT_OPTIONS.some(option => option.key === saved) ? saved : "none";
}

function compareByField(field, direction) {
    return (a, b) => {
        const valueA = a[field];
        const valueB = b[field];
        const aEmpty = valueA === undefined || valueA === null || String(valueA).trim() === "";
        const bEmpty = valueB === undefined || valueB === null || String(valueB).trim() === "";

        if (aEmpty && bEmpty) return 0;
        if (aEmpty) return 1;
        if (bEmpty) return -1;

        return String(valueA).localeCompare(String(valueB)) * direction;
    };
}

function compareByNumber(field, direction) {
    return (a, b) => {
        const valueA = a[field];
        const valueB = b[field];
        const aEmpty = valueA === undefined || valueA === null || String(valueA).trim() === "";
        const bEmpty = valueB === undefined || valueB === null || String(valueB).trim() === "";

        if (aEmpty && bEmpty) return 0;
        if (aEmpty) return 1;
        if (bEmpty) return -1;

        return (Number(valueA) - Number(valueB)) * direction;
    };
}

function compareByIdentity(direction) {
    return (a, b) => getSnakeIdentityText(a).localeCompare(getSnakeIdentityText(b)) * direction;
}

function compareByBin(direction) {
    return (a, b) => {
        const order = window.Enclosures.compareBinNumbers(a.binNumber, b.binNumber, direction);
        return order || String(a.name || "").localeCompare(String(b.name || ""));
    };
}

const SORT_COMPARATORS = {
    nameAsc: compareByField("name", 1),
    nameDesc: compareByField("name", -1),
    morphAsc: compareByIdentity(1),
    morphDesc: compareByIdentity(-1),
    binNumberAsc: compareByBin(1),
    binNumberDesc: compareByBin(-1),
    sexAsc: compareByField("sex", 1),
    sexDesc: compareByField("sex", -1),
    weightAsc: compareByNumber("weight", 1),
    weightDesc: compareByNumber("weight", -1),
    fedAsc: compareByField("lastFed", 1),
    fedDesc: compareByField("lastFed", -1),
    intervalAsc: compareByNumber("feedingIntervalDays", 1),
    intervalDesc: compareByNumber("feedingIntervalDays", -1),
    feederAsc: compareByField("feederSize", 1),
    feederDesc: compareByField("feederSize", -1),
    statusAsc: compareByField("status", 1),
    statusDesc: compareByField("status", -1)
};

function toggleSortPopover(event) {
    event.stopPropagation();
    const popover = document.getElementById("sortPopover");

    if (popover.classList.contains("open")) {
        closeSortPopover();
        return;
    }

    popover.classList.add("open");

    // The mobile collection toolbar scrolls horizontally, which clips its
    // regular absolutely positioned sort menu. Float it over the page instead.
    if (window.matchMedia("(max-width: 700px)").matches) {
        const button = event.currentTarget;
        const rect = button.getBoundingClientRect();
        const menuHeight = popover.getBoundingClientRect().height;
        const menuWidth = Math.min(280, window.innerWidth - 16);
        const left = Math.max(8, Math.min(rect.left, window.innerWidth - menuWidth - 8));
        const below = window.innerHeight - rect.bottom - 8;
        const top = below >= menuHeight
            ? rect.bottom + 8
            : rect.top >= menuHeight + 8
                ? rect.top - menuHeight - 8
                : Math.max(8, window.innerHeight - menuHeight - 8);

        popover.style.position = "fixed";
        popover.style.left = `${left}px`;
        popover.style.top = `${top}px`;
    }
}

function closeSortPopover() {
    const popover = document.getElementById("sortPopover");
    popover.classList.remove("open");
    popover.style.position = "";
    popover.style.left = "";
    popover.style.top = "";
}

function renderSortPopover() {
    document.getElementById("sortPopover").innerHTML = SORT_OPTIONS.map(option => `
        <button type="button" class="sort-option ${currentSortKey === option.key ? "active" : ""}"
            onclick="applySortKey('${option.key}')">
            ${option.label}
        </button>
    `).join("");
    updateSortButtonLabel();
}

function updateSortButtonLabel() {
    const current = SORT_OPTIONS.find(option => option.key === currentSortKey);
    const labelSpan = document.getElementById("sortCurrentLabel");

    labelSpan.textContent = current && current.key !== "none" ? current.label : "";
    labelSpan.classList.toggle("visible", Boolean(current) && current.key !== "none");
}

function applySortKey(key) {
    currentSortKey = SORT_OPTIONS.some(option => option.key === key) ? key : "none";
    localStorage.setItem("collectionSort", currentSortKey);
    renderSortPopover();
    closeSortPopover();
    renderSnakes();
}

function toggleTableSort(columnKey) {
    const ascKey = `${columnKey}Asc`;

    applySortKey(currentSortKey === ascKey ? `${columnKey}Desc` : ascKey);
}

function getSortArrowFor(columnKey) {
    if (currentSortKey === `${columnKey}Asc`) {
        return "&#9650;";
    }

    if (currentSortKey === `${columnKey}Desc`) {
        return "&#9660;";
    }

    return "";
}

function getFilteredAndSortedSnakes() {
    let snakeList = snakes.map((snake, index) => {
        return {
            ...snake,
            originalIndex: index
        };
    });

    if (collectionFilters.sex !== "All") {
        snakeList = snakeList.filter(snake => snake.sex === collectionFilters.sex);
    }

    if (collectionFilters.statuses.length > 0) {
        const includesRetired = collectionFilters.statuses.includes("Retired");

        snakeList = snakeList.filter(snake =>
            collectionFilters.statuses.includes(snake.status)
            || (includesRetired && window.SnakeData.isRetiredSnake(snake))
        );
    } else {
        // The cards are the working collection. Sold, Archived and Deceased
        // records only appear when their status chip is picked explicitly.
        snakeList = snakeList.filter(snake => window.SnakeData.isActiveSnake(snake));
    }

    const morphSearchText = collectionFilters.morphText.trim().toLowerCase();

    if (morphSearchText !== "") {
        snakeList = snakeList.filter(snake =>
            ["name", "morph", "ID"].some(field =>
                String(snake[field] || "").toLowerCase().includes(morphSearchText)
            )
        );
    }

    snakeList = snakeList.filter(snake => snakeMatchesGeneFilters(snake));

    if (collectionFilters.readiness !== "any") {
        snakeList = snakeList.filter(snake => {
            const readiness = getSnakeReadiness(snake);

            return collectionFilters.readiness === "ready"
                ? readiness.ready
                : !readiness.ready;
        });
    }

    const comparator = SORT_COMPARATORS[currentSortKey];

    if (comparator) {
        snakeList.sort(comparator);
    }

    return snakeList;
}

function renderSnakes() {
    const snakeList = getFilteredAndSortedSnakes();

    window.SavedCollectionViews?.refreshIndicator();
    updateBreedableButton();

    window.collectionDebug = {
        savedSnakes: snakes,
        visibleSnakes: snakeList,
        collectionView: collectionView
    };

    snakeGrid.innerHTML = "";
    snakeTableWrapper.innerHTML = "";
    updateViewButtons();
    updateBulkActionBar();

    if (snakeList.length === 0) {
        const clearFiltersButton = getActiveFilterCount() > 0
            ? `<button type="button" class="main-button" onclick="clearAllFilters()">Clear Filters</button>`
            : "";
        const readinessEmptyText = collectionFilters.readiness === "ready"
            ? "No active snakes are breedable yet. Females need 3 years and 1500 g; males need 18 months and 700 g, with no health blockers and six months of recovery after a female's last clutch. Missing hatch dates and stale statuses are shown as notes on the snake record."
            : collectionFilters.readiness === "notReady"
                ? "Every snake meets the pairing readiness criteria."
                : "No snakes match the current filter.";
        const emptyText = getActiveFilterCount() === 0
            ? "No active snakes. Old records are still here \u2014 open Filters and pick Retired or Sold."
            : readinessEmptyText;
        const emptyMessage = `
            <div class="empty-filter-state">
                <p class="empty-message">
                    ${emptyText}
                </p>
                ${clearFiltersButton}
            </div>
        `;

        if (collectionView === "cards") {
            snakeGrid.innerHTML = emptyMessage;
        } else {
            snakeTableWrapper.innerHTML = emptyMessage;
        }

        return;
    }

    if (collectionView === "table") {
        renderSnakeTable(snakeList);
        return;
    }

    snakeList.forEach(snake => {
        const card = document.createElement("div");

        card.classList.add("snake-card");

        const sexIcon = snake.sex === "Male" ? "&male;" : snake.sex === "Female" ? "&female;" : "?";
        const sexClass = snake.sex === "Male" ? "male-icon" : snake.sex === "Female" ? "female-icon" : "unknown-icon";
        const identityText = getSnakeIdentityText(snake);
        const weightText = snake.weight ? `${snake.weight}g` : "No weight";
        const hatchDateText = snake.hatchDate ? snake.hatchDate : "No hatch date";
        const acquiredDateText = snake.acquiredDate ? snake.acquiredDate : "No acquired date";
        const feederText = snake.feederSize ? `Feeder: ${snake.feederSize}` : "No feeder size";
        const feedingText = snake.lastFed
            ? `Last fed: ${snake.lastFed}`
            : "No feeding date";
        const displayGenes = Array.isArray(snake.genes) && window.GeneTools?.sortGenesForDisplay
            ? window.GeneTools.sortGenesForDisplay(snake.genes)
            : snake.genes;
        const healthBadge = window.SnakeHealth?.getHealthBadge
            ? window.SnakeHealth.getHealthBadge(snake)
            : null;
        const genePills = Array.isArray(displayGenes) && displayGenes.length > 0
            ? displayGenes.map(gene => `<span class="gene-pill ${getStoredGenePillClass(gene)}">${getGeneDescription(gene)}</span>`).join("")
            : `<span class="gene-pill">No genes entered</span>`;
        const binNumberText = snake.binNumber ? `Bin: ${snake.binNumber}` : "No bin number";
        const photoCountBadge = Array.isArray(snake.photos) && snake.photos.length > 1
            ? `<span class="photo-count-badge" title="${snake.photos.length} photos">&#128247; ${snake.photos.length}</span>`
            : "";
        const retirementDetail = window.SnakeData.isRetiredSnake(snake)
            ? [
                snake.retiredDate ? `Retired: ${snake.retiredDate}` : "",
                snake.retiredReason ? `Reason: ${snake.retiredReason}` : ""
            ].filter(Boolean).join(" \u00b7 ")
            : "";
        const retireButtons = window.SnakeData.isActiveSnake(snake)
            ? `
                    <button class="archive-button" type="button"
                        onclick="retireSnake(${snake.originalIndex}, 'Archived')">
                        Archive
                    </button>

                    <button class="deceased-button" type="button"
                        onclick="retireSnake(${snake.originalIndex}, 'Deceased')">
                        Deceased
                    </button>
            `
            : window.SnakeData.isRetiredSnake(snake)
                ? `
                    <button class="restore-button" type="button"
                        onclick="restoreSnake(${snake.originalIndex})">
                        Restore
                    </button>
                `
                : "";

        card.innerHTML = `
            <a href="${snake.image}">
                <img src="${snake.image}" class="snake-thumbnail" alt="${snake.name}"
                    onerror="this.onerror=null;this.src='Images/TheSnakeRoom.jpg'">
            </a>

            <div class="snake-info">
                <label class="card-select">
                    <input type="checkbox" ${selectedSnakeIndexes.has(snake.originalIndex) ? "checked" : ""}
                        onchange="toggleSnakeSelection(${snake.originalIndex}, this.checked)">
                    Select for batch edit
                </label>
                <div class="snake-header">
                    <h3 class="snake-name">${window.SnakeData.getSnakeLinkHtml(snake)}</h3>
                    <span class="${sexClass}">${photoCountBadge}${sexIcon}</span>
                </div>

                <p class="snake-morph">${identityText}
                    <span class="bin-number">${binNumberText}</span>
                </p>

                <div class="snake-weight">
                    <span>${weightText}</span>
                    <span>${acquiredDateText}</span>
                </div>

                <div class="snake-details">
                    <span>${feedingText}</span>
                    <span>${feederText}</span>
                    <span>${snake.status || "No status"}${getSaleBadgeHtml(snake)}</span>
                    ${getReadinessBadgeHtml(snake)}
                    ${getDefectBadgeHtml(snake)}
                    ${healthBadge ? `<span class="health-badge ${healthBadge.className}" title="${escapeHealthText(healthBadge.title)}">${escapeHealthText(healthBadge.label)}</span>` : ""}
                    ${retirementDetail ? `<span>${retirementDetail}</span>` : ""}
                </div>

                <div class="snake-genes">
                    ${genePills}${getBananaMakerBadgeHtml(snake)}
                </div>

                <div class="card-buttons">
                    <button class="edit-button" onclick="goToSnakeForm(${snake.originalIndex})">
                        Edit
                    </button>

                    <a class="record-button" href="hatchling-record.html?id=${encodeURIComponent(snake.id || "")}"
                        target="_blank" rel="noopener">
                        Record
                    </a>

                    ${retireButtons}

                    <button class="delete-button" onclick="deleteSnake(${snake.originalIndex})">
                        Delete
                    </button>
                </div>
            </div>
        `;

        snakeGrid.appendChild(card);
    });
}

function renderSnakeTableHeader() {
    const tableColumns = [
        { label: `<input type="checkbox" onchange="toggleAllVisibleSnakes(this.checked)">` },
        { label: "Name", sortKey: "name" },
        { label: "ID", sortKey: "morph" },
        { label: "Bin", sortKey: "binNumber" },
        { label: "Sex", sortKey: "sex" },
        { label: "Weight", sortKey: "weight" },
        { label: "Last Fed", sortKey: "fed" },
        { label: "Every", sortKey: "interval" },
        { label: "Feeder", sortKey: "feeder" },
        { label: "Status", sortKey: "status" },
        { label: "Breeding" },
        { label: "Record" },
        { label: "" }
    ];

    return tableColumns.map(column => {
        if (!column.sortKey) {
            return `<th>${column.label}</th>`;
        }

        return `
            <th class="sortable-header" onclick="toggleTableSort('${column.sortKey}')">
                ${column.label}<span class="sort-arrow">${getSortArrowFor(column.sortKey)}</span>
            </th>
        `;
    }).join("");
}

function renderSnakeTable(snakeList) {
    const rows = snakeList.map(snake => {
        const isChecked = selectedSnakeIndexes.has(snake.originalIndex) ? "checked" : "";
        const weightText = snake.weight ? `${snake.weight}g` : "";
        const identityText = getSnakeIdentityText(snake);
        const feedingInterval = snake.feedingIntervalDays || 7;
        const healthBadge = window.SnakeHealth?.getHealthBadge
            ? window.SnakeHealth.getHealthBadge(snake)
            : null;
        const healthBadgeHtml = healthBadge
            ? ` <span class="health-badge ${healthBadge.className}" title="${escapeHealthText(healthBadge.title)}">${escapeHealthText(healthBadge.label)}</span>`
            : "";

        return `
            <tr>
                <td>
                    <input
                        type="checkbox"
                        ${isChecked}
                        onchange="toggleSnakeSelection(${snake.originalIndex}, this.checked)">
                </td>
                <td>${window.SnakeData.getSnakeLinkHtml(snake)}</td>
                <td>${identityText}</td>
                <td>${escapeHealthText(snake.binNumber || "")}</td>
                <td>${snake.sex}${getBananaMakerBadgeHtml(snake)}</td>
                <td>${weightText}</td>
                <td>${snake.lastFed || ""}</td>
                <td>${feedingInterval}</td>
                <td>${snake.feederSize || ""}</td>
                <td>${snake.status || ""}${getSaleBadgeHtml(snake)}${getDefectBadgeHtml(snake)}${healthBadgeHtml}</td>
                <td>${getReadinessBadgeHtml(snake, true)}</td>
                <td class="record-cell">
                    <a href="hatchling-record.html?id=${encodeURIComponent(snake.id || "")}"
                        target="_blank" rel="noopener">
                        Record
                    </a>
                    <a class="record-qr-link" href="${window.SnakeData.getHatchlingRecordQrImageUrl(snake, 260)}"
                        target="_blank" rel="noopener" title="QR code that opens this record">QR</a>
                </td>
                <td>
                    <button class="edit-button table-action-button" onclick="goToSnakeForm(${snake.originalIndex})">
                        Edit
                    </button>
                </td>
            </tr>
        `;
    }).join("");

    snakeTableWrapper.innerHTML = `
        <table class="snake-table">
            <thead>
                <tr>
                    ${renderSnakeTableHeader()}
                </tr>
            </thead>
            <tbody>
                ${rows}
            </tbody>
        </table>
    `;
}

function toggleSnakeSelection(index, isSelected) {
    if (isSelected) {
        selectedSnakeIndexes.add(index);
    } else {
        selectedSnakeIndexes.delete(index);
    }

    updateBulkActionBar();
}

function toggleAllVisibleSnakes(isSelected) {
    getFilteredAndSortedSnakes().forEach(snake => {
        if (isSelected) {
            selectedSnakeIndexes.add(snake.originalIndex);
        } else {
            selectedSnakeIndexes.delete(snake.originalIndex);
        }
    });

    renderSnakes();
}

function clearSelectedSnakes() {
    selectedSnakeIndexes.clear();
    renderSnakes();
}

// The feeder size to record for a meal. The size actually used last time is
// the best guess — it is what this snake has been eating — and the size set on
// the record is the fallback, exactly as the feeding session defaults. Saving
// it here is what lets Finances price the feeding: an entry without a size is
// a meal the cost estimate has to skip.
function getFeederSizeForFeeding(snake) {
    const history = Array.isArray(snake && snake.feedingHistory) ? snake.feedingHistory : [];

    for (let index = history.length - 1; index >= 0; index -= 1) {
        const size = String((history[index] && history[index].feederSize) || "").trim();

        if (size) {
            return size;
        }
    }

    return String((snake && snake.feederSize) || "").trim();
}

function markSelectedFed() {
    const fedDate = document.getElementById("bulkFedDateInput").value || getTodayText();

    if (selectedSnakeIndexes.size === 0) {
        alert("Select at least one snake first.");
        return;
    }

    selectedSnakeIndexes.forEach(index => {
        const snake = snakes[index];

        snake.lastFed = fedDate;
        if (!Array.isArray(snake.feedingHistory)) {
            snake.feedingHistory = [];
        }
        snake.feedingHistory.push({
            date: fedDate,
            feederSize: getFeederSizeForFeeding(snake),
            result: ""
        });
    });

    saveSnakes();
    clearSelectedSnakes();
}

function updateSelectedFeederSizes() {
    if (selectedSnakeIndexes.size === 0) {
        alert("Select at least one snake first.");
        return;
    }

    let updatedCount = 0;

    selectedSnakeIndexes.forEach(index => {
        const snake = snakes[index];
        const suggestedFeederSize = window.FeedingRules.recommend(snake).size;

        if (suggestedFeederSize) {
            snake.feederSize = window.SnakeFeeders
                ? window.SnakeFeeders.withFeederMarker(snake.feederSize, suggestedFeederSize)
                : suggestedFeederSize;
            updatedCount += 1;
        }
    });

    saveSnakes();
    clearSelectedSnakes();
    alert(`${updatedCount} feeder sizes updated.`);
}

function showCollectionNotice(message, undoAction) {
    const notice = document.getElementById("collectionNotice");
    const text = document.getElementById("collectionNoticeText");
    const undo = document.getElementById("collectionNoticeUndo");

    if (!notice || !text || !undo) {
        return;
    }

    clearTimeout(collectionNoticeTimer);
    text.textContent = message;
    undo.hidden = typeof undoAction !== "function";
    undo.onclick = () => {
        if (typeof undoAction === "function") {
            undoAction();
        }

        hideCollectionNotice();
    };
    notice.hidden = false;
    collectionNoticeTimer = setTimeout(hideCollectionNotice, 10000);
}

function hideCollectionNotice() {
    const notice = document.getElementById("collectionNotice");

    clearTimeout(collectionNoticeTimer);

    if (notice) {
        notice.hidden = true;
    }
}

function retireSnake(index, status) {
    const snake = snakes[index];

    if (!snake || !window.SnakeData.isActiveSnake(snake)
        || (status !== "Archived" && status !== "Deceased")) {
        return;
    }

    const before = {
        status: snake.status || "Holdback",
        retiredFromStatus: snake.retiredFromStatus || "",
        retiredDate: snake.retiredDate || "",
        retiredReason: snake.retiredReason || "",
        retiredNote: snake.retiredNote || ""
    };
    const label = status === "Archived" ? "Archived" : "Marked deceased";

    snake.status = status;
    snake.retiredFromStatus = before.status;
    snake.retiredDate = getTodayText();
    snake.retiredReason = "";
    snake.retiredNote = "";
    saveSnakes();
    renderSnakes();

    showCollectionNotice(`${label}: ${snake.name || "snake"}.`, () => {
        Object.assign(snake, before);
        saveSnakes();
        renderSnakes();
    });
}

function restoreSnake(index) {
    const snake = snakes[index];

    if (!snake || !window.SnakeData.isRetiredSnake(snake)) {
        return;
    }

    const before = { ...snake };
    const restoreStatus = snake.retiredFromStatus || "Holdback";

    snake.status = restoreStatus;
    snake.retiredFromStatus = "";
    snake.retiredDate = "";
    snake.retiredReason = "";
    snake.retiredNote = "";
    saveSnakes();
    renderSnakes();

    showCollectionNotice(`Restored: ${snake.name || "snake"} to ${restoreStatus}.`, () => {
        Object.assign(snake, before);
        saveSnakes();
        renderSnakes();
    });
}

function deleteSnake(index) {
    const snake = snakes[index];

    if (!snake) {
        return;
    }

    const hasMoneyHistory = Number(snake.purchasePrice) > 0 || Number(snake.salePrice) > 0;
    const moneyWarning = hasMoneyHistory
        ? " Its purchase or sale record will also disappear from Finances."
        : "";

    if (!confirm(`Delete ${snake.name || "this snake"}? Active breeding pairs that use it will be removed.${moneyWarning}`)) {
        return;
    }

    snakes.splice(index, 1);
    saveSnakes();

    // Remove active pairs that reference this snake. Clutches are historical
    // records, so they are kept and simply show "Unknown snake" for a removed parent.
    const breedingPairs = window.SnakeData.readStorageArray("breedingPairs", []);
    const pairsChanged = breedingPairs.some(pair =>
        pair.femaleSnakeId === snake.id || pair.maleSnakeId === snake.id
    );

    if (pairsChanged) {
        window.SnakeData.saveStorageArray("breedingPairs",
            breedingPairs.filter(pair =>
                pair.femaleSnakeId !== snake.id && pair.maleSnakeId !== snake.id
            )
        );
    }

    renderSnakes();
}

function openModal() {
    // Kept for compatibility; the collection uses snake-form.html for add/edit.
}

function closeModal() {
    // Kept for compatibility; the collection uses snake-form.html for add/edit.
}

function updateGeneButtons() {
    const geneName = document.getElementById("geneInput").value.trim();
    const geneButtonRow = document.getElementById("geneButtonRow");
    const geneHelp = document.getElementById("geneHelp");

    geneButtonRow.innerHTML = "";
    hideCustomGenePanel();

    if (geneName === "") {
        geneHelp.textContent = "Type a gene name to add calculator-ready genetics.";
        return;
    }

    const gene = window.GeneTools.findGene(geneName);

    if (!gene) {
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
        geneHelp.textContent = `${gene.name} is recessive. Add Het for one copy, or Visual for two copies.`;
        geneButtonRow.innerHTML = `
            <button type="button" class="gene-action-button" onclick="addGene('het')">
                Add Het
            </button>
            <button type="button" class="gene-action-button" onclick="addGene('visual')">
                Add Visual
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

    let copies = 1;

    if (mode === "visual" || mode === "super") {
        copies = 2;
    }

    currentGenes = currentGenes.filter(currentGene => currentGene.name !== gene.name);
    currentGenes.push({
        name: gene.name,
        type: gene.type,
        copies: copies
    });

    geneInput.value = "";
    renderGeneList();
    updateGeneButtons();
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

    const newGene = {
        name: geneName,
        type: geneType,
        superType: geneType === "recessive" ? "visual" : superType,
        allelicGroup: allelicGroup
    };

    const savedGene = window.GeneTools.addCustomGeneToCatalog(newGene);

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

function renderGeneList() {
    const geneList = document.getElementById("geneList");

    if (currentGenes.length === 0) {
        geneList.innerHTML = `
            <span class="gene-pill">No genes entered</span>
        `;
        return;
    }

    geneList.innerHTML = currentGenes.map((gene, index) => `
        <span class="gene-pill">
            ${getGeneDescription(gene)}
            <button type="button" class="gene-remove-button" onclick="removeGene(${index})">
                x
            </button>
        </span>
    `).join("");
}

function updateFilterBadge() {
    const badge = document.getElementById("filterCountBadge");
    const count = getActiveFilterCount();

    badge.textContent = count;
    badge.classList.toggle("visible", count > 0);
}

function toggleFilterPanel() {
    document.getElementById("filterPanel").classList.toggle("open");
}

function closeFilterPanel() {
    document.getElementById("filterPanel").classList.remove("open");
}

function renderSexSegmented() {
    document.getElementById("sexSegmented").innerHTML = SEX_FILTER_OPTIONS.map(sex => `
        <button type="button" class="${collectionFilters.sex === sex ? "active" : ""}"
            onclick="setSexFilter('${sex}')">
            ${sex === "All" ? "All" : `${sex}s`}
        </button>
    `).join("");
}

function setSexFilter(sex) {
    collectionFilters.sex = sex;
    saveCollectionFilters();
    renderSexSegmented();
    updateFilterBadge();
    renderSnakes();
}

function getReadinessContext() {
    return {
        snakes,
        breedingPairs: window.SnakeData.readStorageArray("breedingPairs", []),
        clutches: window.SnakeData.readStorageArray("clutches", [])
    };
}

function getSnakeReadiness(snake) {
    if (!window.SnakeReadiness || typeof window.SnakeReadiness.getPairingReadiness !== "function") {
        return { ready: false, blockers: [], warnings: [] };
    }

    return window.SnakeReadiness.getPairingReadiness(snake, getReadinessContext());
}

function getBreedableSnakes() {
    if (!window.SnakeReadiness || typeof window.SnakeReadiness.getPairingReadiness !== "function") {
        return [];
    }

    const context = getReadinessContext();

    return snakes.filter(snake =>
        window.SnakeData.isActiveSnake(snake)
        && window.SnakeReadiness.getPairingReadiness(snake, context).ready
    );
}

function updateBreedableButton() {
    const button = document.getElementById("breedableToggleButton");
    const count = document.getElementById("breedableCount");

    if (!button || !count) {
        return;
    }

    const breedableCount = getBreedableSnakes().length;
    const active = collectionFilters.readiness === "ready";

    count.textContent = breedableCount;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
    button.title = `${breedableCount} active snake${breedableCount === 1 ? "" : "s"} meet the breeding readiness checks.`;
}

function toggleBreedableView() {
    if (collectionFilters.readiness === "ready") {
        collectionFilters.readiness = "any";
        saveCollectionFilters();
        renderReadinessSegmented();
        updateFilterBadge();
        renderSnakes();
        return;
    }

    collectionFilters = {
        sex: "All",
        statuses: [],
        morphText: "",
        genes: [],
        geneMatch: "any",
        readiness: "ready"
    };
    document.getElementById("morphFilterInput").value = "";

    saveCollectionFilters();
    renderSexSegmented();
    renderReadinessSegmented();
    renderStatusChips();
    renderGeneChips();
    renderGeneMatchSegmented();
    updateFilterBadge();
    updateBreedableButton();
    renderSnakes();
    closeFilterPanel();
}

function getReadinessBadgeHtml(snake, showNotReady = false) {
    const badge = window.SnakeReadiness && window.SnakeReadiness.getReadinessBadge
        ? window.SnakeReadiness.getReadinessBadge(snake, {
            ...getReadinessContext(),
            showNotReady
        })
        : null;

    if (!badge) {
        return "";
    }

    return `<span class="readiness-badge ${badge.className}" title="${escapeHealthText(badge.title)}">${escapeHealthText(badge.label)}</span>`;
}

// A for-sale or hold badge on the card, separate from readiness and health.
function getSaleBadgeHtml(snake) {
    const helper = window.SaleHolds;

    if (!helper || typeof helper.getSaleBadge !== "function") {
        return "";
    }

    const finance = window.SnakeFinance;
    const settings = finance && finance.getSettings ? finance.getSettings() : {};
    const formatter = finance && finance.formatMoney
        ? value => finance.formatMoney(value)
        : undefined;
    const badge = helper.getSaleBadge(snake, {
        formatMoney: formatter,
        graceDays: settings.holdGraceDays
    });

    if (!badge) {
        return "";
    }

    return ` <span class="sale-badge ${badge.className}" title="${escapeHealthText(badge.title)}">${escapeHealthText(badge.label)}</span>`;
}

function renderReadinessSegmented() {
    document.getElementById("readinessSegmented").innerHTML = READINESS_FILTER_OPTIONS.map(option => `
        <button type="button" class="${collectionFilters.readiness === option.key ? "active" : ""}"
            onclick="setReadinessFilter('${option.key}')">
            ${option.label}
        </button>
    `).join("");
}

function setReadinessFilter(readiness) {
    collectionFilters.readiness = ["ready", "notReady"].includes(readiness)
        ? readiness
        : "any";
    saveCollectionFilters();
    renderReadinessSegmented();
    updateFilterBadge();
    renderSnakes();
}

function renderStatusChips() {
    document.getElementById("statusChipRow").innerHTML = STATUS_FILTER_OPTIONS.map(status => `
        <button type="button" class="filter-chip ${collectionFilters.statuses.includes(status) ? "active" : ""}"
            onclick="toggleStatusFilter('${status}')">
            ${status}
        </button>
    `).join("");
}

function toggleStatusFilter(status) {
    const position = collectionFilters.statuses.indexOf(status);

    if (position >= 0) {
        collectionFilters.statuses.splice(position, 1);
    } else {
        collectionFilters.statuses.push(status);
    }

    saveCollectionFilters();
    renderStatusChips();
    updateFilterBadge();
    renderSnakes();
}

function renderGeneChips() {
    const chipRow = document.getElementById("geneChipRow");

    if (!window.GeneTools || !Array.isArray(window.GeneTools.catalog)) {
        chipRow.innerHTML = `<span class="filter-hint">Gene catalog not loaded.</span>`;
        return;
    }

    chipRow.innerHTML = window.GeneTools.catalog.map(gene => {
        const encodedName = encodeURIComponent(gene.name);

        return `
            <button type="button" class="filter-chip ${collectionFilters.genes.includes(gene.name) ? "active" : ""}"
                onclick="toggleGeneFilter(decodeURIComponent('${encodedName}'))">
                ${gene.name}
            </button>
        `;
    }).join("");
}

function toggleGeneFilter(geneName) {
    const position = collectionFilters.genes.indexOf(geneName);

    if (position >= 0) {
        collectionFilters.genes.splice(position, 1);
    } else {
        collectionFilters.genes.push(geneName);
    }

    saveCollectionFilters();
    renderGeneChips();
    updateFilterBadge();
    renderSnakes();
}

function renderGeneMatchSegmented() {
    document.getElementById("geneMatchSegmented").innerHTML = ["any", "all"].map(mode => `
        <button type="button" class="${collectionFilters.geneMatch === mode ? "active" : ""}"
            onclick="setGeneMatchMode('${mode}')">
            ${mode === "any" ? "Any" : "All"}
        </button>
    `).join("");
}

function setGeneMatchMode(mode) {
    collectionFilters.geneMatch = mode;
    saveCollectionFilters();
    renderGeneMatchSegmented();
    renderSnakes();
}

function updateMorphFilter(value) {
    collectionFilters.morphText = value;
    saveCollectionFilters();
    updateFilterBadge();
    renderSnakes();
}

function clearAllFilters() {
    collectionFilters = {
        sex: "All",
        statuses: [],
        morphText: "",
        genes: [],
        geneMatch: "any",
        readiness: "any"
    };
    document.getElementById("morphFilterInput").value = "";

    saveCollectionFilters();
    renderSexSegmented();
    renderReadinessSegmented();
    renderStatusChips();
    renderGeneChips();
    renderGeneMatchSegmented();
    updateFilterBadge();
    renderSnakes();
}

function renderFilterControls() {
    document.getElementById("morphFilterInput").value = collectionFilters.morphText;
    renderSexSegmented();
    renderReadinessSegmented();
    renderStatusChips();
    renderGeneChips();
    renderGeneMatchSegmented();
    updateFilterBadge();
}

function getCurrentCollectionView() {
    return {
        filters: { ...collectionFilters, statuses: [...collectionFilters.statuses], genes: [...collectionFilters.genes] },
        sort: currentSortKey,
        layout: collectionView
    };
}

function applySavedCollectionView(view) {
    const filters = view.filters || {};
    collectionFilters = {
        sex: SEX_FILTER_OPTIONS.includes(filters.sex) ? filters.sex : "All",
        statuses: Array.isArray(filters.statuses) ? filters.statuses.filter(status => STATUS_FILTER_OPTIONS.includes(status)) : [],
        morphText: String(filters.morphText || ""),
        genes: Array.isArray(filters.genes) ? [...filters.genes] : [],
        geneMatch: filters.geneMatch === "all" ? "all" : "any",
        readiness: ["ready", "notReady"].includes(filters.readiness) ? filters.readiness : "any"
    };
    currentSortKey = SORT_OPTIONS.some(option => option.key === view.sort) ? view.sort : "none";
    collectionView = view.layout === "table" ? "table" : "cards";
    saveCollectionFilters();
    localStorage.setItem("collectionSort", currentSortKey);
    localStorage.setItem("collectionView", collectionView);
    renderFilterControls();
    renderSortPopover();
    renderSnakes();
}

window.getCurrentCollectionView = getCurrentCollectionView;
window.applySavedCollectionView = applySavedCollectionView;

window.deleteSnake = deleteSnake;
window.retireSnake = retireSnake;
window.restoreSnake = restoreSnake;
window.hideCollectionNotice = hideCollectionNotice;
window.renderSnakes = renderSnakes;
window.goToSnakeForm = goToSnakeForm;
window.setCollectionView = setCollectionView;
window.toggleSnakeSelection = toggleSnakeSelection;
window.toggleAllVisibleSnakes = toggleAllVisibleSnakes;
window.clearSelectedSnakes = clearSelectedSnakes;
window.markSelectedFed = markSelectedFed;
window.updateSelectedFeederSizes = updateSelectedFeederSizes;
window.updateFeederSuggestion = updateFeederSuggestion;
window.useSuggestedFeederSize = useSuggestedFeederSize;
window.updateGeneButtons = updateGeneButtons;
window.addGene = addGene;
window.addCustomGene = addCustomGene;
window.removeGene = removeGene;
window.toggleSortPopover = toggleSortPopover;
window.closeSortPopover = closeSortPopover;
window.applySortKey = applySortKey;
window.toggleTableSort = toggleTableSort;
window.toggleFilterPanel = toggleFilterPanel;
window.closeFilterPanel = closeFilterPanel;
window.setSexFilter = setSexFilter;
window.setReadinessFilter = setReadinessFilter;
window.toggleBreedableView = toggleBreedableView;
window.toggleStatusFilter = toggleStatusFilter;
window.toggleGeneFilter = toggleGeneFilter;
window.setGeneMatchMode = setGeneMatchMode;
window.updateMorphFilter = updateMorphFilter;
window.clearAllFilters = clearAllFilters;

const collectionNoticeClose = document.getElementById("collectionNoticeClose");

if (collectionNoticeClose) {
    collectionNoticeClose.addEventListener("click", hideCollectionNotice);
}

setupGeneOptions();
renderFilterControls();
renderSortPopover();
renderSnakes();

document.addEventListener("click", event => {
    const popover = document.getElementById("sortPopover");

    if (!popover || !popover.classList.contains("open")) {
        return;
    }

    const sortButton = document.getElementById("sortToggleButton");

    if (!popover.contains(event.target) && !sortButton.contains(event.target)) {
        closeSortPopover();
    }
});
