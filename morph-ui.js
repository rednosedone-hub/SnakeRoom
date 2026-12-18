(function () {
    const geneCatalog = window.GeneTools.catalog;
    const parentGenes = {
        female: [],
        male: []
    };

    // Which collection animal supplied each side, so coming back from the
    // gallery puts both selects back the way they were. The gene list alone
    // cannot say that: two animals can share a genotype.
    const selectedSnakeIds = {
        female: "",
        male: ""
    };

    // Opening a morph's examples leaves this page, so the pairing is kept for
    // the round trip (see calculator-state.js).
    const pairingStore = window.CalculatorState;

    const elements = {
        femaleSnake: document.getElementById("femaleSnake"),
        maleSnake: document.getElementById("maleSnake"),
        femaleSearch: document.getElementById("femaleGeneSearch"),
        maleSearch: document.getElementById("maleGeneSearch"),
        femaleSuggestions: document.getElementById("femaleSuggestions"),
        maleSuggestions: document.getElementById("maleSuggestions"),
        femaleGeneState: document.getElementById("femaleGeneState"),
        maleGeneState: document.getElementById("maleGeneState"),
        femaleAddGene: document.getElementById("femaleAddGene"),
        maleAddGene: document.getElementById("maleAddGene"),
        femaleGeneList: document.getElementById("femaleGeneList"),
        maleGeneList: document.getElementById("maleGeneList"),
        calculateButton: document.getElementById("calculateButton"),
        clearPairingButton: document.getElementById("clearPairingButton"),
        results: document.getElementById("results")
    };

    function savePairing() {
        if (!pairingStore) {
            return;
        }

        pairingStore.write({
            female: parentGenes.female,
            male: parentGenes.male,
            femaleSnakeId: selectedSnakeIds.female,
            maleSnakeId: selectedSnakeIds.male
        });
    }

    // The stored id is matched against the current collection: a sold or
    // deleted snake simply leaves the gene pills standing without a select.
    function selectStoredSnake(parent, snakeId) {
        const select = parent === "female" ? elements.femaleSnake : elements.maleSnake;
        const index = snakeId
            ? readSnakes().findIndex(snake => snake.id === snakeId)
            : -1;

        select.value = index >= 0 ? String(index) : "";

        return index >= 0 ? snakeId : "";
    }

    function readSnakes() {
        return window.SnakeData.loadSnakesWithIds([])
            .filter(snake => window.SnakeData.isActiveSnake(snake));
    }

    function searchGenes(text) {
        const search = text.trim().toLowerCase();

        if (!search) {
            return [];
        }

        // Shortcuts match too: "yb" offers Yellow Belly, "pin" Pinstripe.
        return window.GeneTools.searchGenes
            ? window.GeneTools.searchGenes(search)
            : geneCatalog.filter(gene =>
                gene.name.toLowerCase().includes(search)
            );
    }

    function getSelectedGene(input) {
        return window.GeneTools.findGene(input.value.trim());
    }

    // Each option carries the genotype it saves, so a possible het keeps the
    // odds that say it is only a maybe.
    function getStateOptions(gene) {
        if (!gene) {
            return [{ value: "none", label: "Select a gene first" }];
        }

        if (gene.type === "recessive") {
            return [
                { value: "het", label: "Het", copies: 1 },
                { value: "possible66", label: "66% Het", copies: 1, hetOdds: 0.66 },
                { value: "possible50", label: "50% Het", copies: 1, hetOdds: 0.5 },
                { value: "visual", label: "Visual", copies: 2 }
            ];
        }

        if (gene.superType === "none" || gene.superType === "lethal") {
            return [
                { value: "visual", label: "Visual", copies: 1 }
            ];
        }

        return [
            { value: "visual", label: "Visual", copies: 1 },
            { value: "super", label: gene.superName || `Super ${gene.name}`, copies: 2 }
        ];
    }

    function getGenePillClass(gene) {
        // Stored snake genes carry their tag; outcome rows carry their own type.
        const storedTagClass = window.GeneTools.getStoredGenePillClass
            ? window.GeneTools.getStoredGenePillClass(gene)
            : "";

        if (storedTagClass) {
            return storedTagClass;
        }

        const catalogGene = window.GeneTools.findGene(gene.name);

        if (gene.type === "probhet") {
            return "probhet";
        }

        if (!catalogGene) {
            return "custom";
        }

        if (catalogGene.type === "recessive") {
            return Number(gene.copies) === 1 ? "het" : "recessive";
        }

        if (catalogGene.superType === "none") {
            return "dominant";
        }

        return "codom";
    }

    function getProbabilityFraction(probability) {
        const maxDenominator = 4096;
        let bestNumerator = 0;
        let bestDenominator = 1;
        let bestDifference = Infinity;

        for (let denominator = 1; denominator <= maxDenominator; denominator += 1) {
            const numerator = Math.round(probability * denominator);
            const difference = Math.abs(probability - numerator / denominator);

            if (difference < bestDifference) {
                bestNumerator = numerator;
                bestDenominator = denominator;
                bestDifference = difference;
            }

            if (difference < 0.000001) {
                break;
            }
        }

        const divisor = getGreatestCommonDivisor(bestNumerator, bestDenominator);
        return `${bestNumerator / divisor}/${bestDenominator / divisor}`;
    }

    function getGreatestCommonDivisor(a, b) {
        let left = Math.abs(a);
        let right = Math.abs(b);

        while (right) {
            const next = left % right;
            left = right;
            right = next;
        }

        return left || 1;
    }

    function formatProbability(probability) {
        return `
            <span>${(probability * 100).toFixed(2)}%</span>
            <span class="probability-fraction">${getProbabilityFraction(probability)}</span>
        `;
    }

    function updateGeneState(input, select) {
        const gene = getSelectedGene(input);
        select.innerHTML = getStateOptions(gene).map(option => `
            <option value="${option.value}">${option.label}</option>
        `).join("");
    }

    function showSuggestions(input, container, select) {
        const matches = searchGenes(input.value);
        container.innerHTML = "";

        if (matches.length === 0) {
            if (input.value.trim()) {
                container.innerHTML = `
                    <div class="gene-suggestion empty">No matching genes</div>
                `;
            }
            updateGeneState(input, select);
            return;
        }

        matches.slice(0, 8).forEach(gene => {
            const row = document.createElement("div");
            row.className = "gene-suggestion";
            row.textContent = gene.name;
            row.onclick = () => {
                input.value = gene.name;
                container.innerHTML = "";
                updateGeneState(input, select);
            };
            container.appendChild(row);
        });

        updateGeneState(input, select);
    }

    function renderParentGenes(parent) {
        const list = parent === "female" ? elements.femaleGeneList : elements.maleGeneList;
        const genes = parentGenes[parent];

        if (genes.length === 0) {
            list.innerHTML = `<p class="empty-message">No genes selected.</p>`;
            return;
        }

        list.innerHTML = genes
            .map((gene, index) => ({ gene, index }))
            .sort((left, right) => window.GeneTools.compareGenesForDisplay(left.gene, right.gene))
            .map(({ gene, index }) => `
            <span class="gene-pill ${getGenePillClass(gene)}">
                ${window.GeneTools.describeGene(gene)}
                <button type="button" class="gene-remove-button" data-parent="${parent}" data-index="${index}">
                    x
                </button>
            </span>
        `).join("");
    }

    function addGene(parent) {
        const input = parent === "female" ? elements.femaleSearch : elements.maleSearch;
        const select = parent === "female" ? elements.femaleGeneState : elements.maleGeneState;
        const gene = getSelectedGene(input);

        if (!gene) {
            alert("Choose a gene from the catalog first.");
            return;
        }

        const options = getStateOptions(gene);
        const option = options.find(item => item.value === select.value) || options[0];

        parentGenes[parent] = parentGenes[parent].filter(record => record.name !== gene.name);
        parentGenes[parent].push({
            name: gene.name,
            type: gene.type,
            copies: option.copies,
            ...(option.hetOdds ? { hetOdds: option.hetOdds } : {})
        });

        input.value = "";
        updateGeneState(input, select);
        renderParentGenes(parent);
        savePairing();
    }

    function loadSnakeGenes(parent, snakeIndex) {
        const snakes = readSnakes();
        // An empty select is "no animal", not index 0: Number("") is 0, which
        // used to quietly load the first snake when a parent was cleared.
        const snake = String(snakeIndex) === "" ? null : snakes[Number(snakeIndex)];

        selectedSnakeIds[parent] = snake ? String(snake.id || "") : "";

        parentGenes[parent] = Array.isArray(snake?.genes)
            ? snake.genes.map(gene => {
                const hetOdds = window.GeneTools.getPossibleHetOdds(gene);

                return {
                    name: gene.name,
                    type: gene.type,
                    copies: Number(gene.copies) || 1,
                    ...(hetOdds === null ? {} : { hetOdds: hetOdds })
                };
            })
            : [];

        renderParentGenes(parent);
        savePairing();
    }

    function populateSnakeSelects() {
        const snakes = readSnakes();

        const buildOptions = sex => snakes
            .map((snake, index) => ({ snake, index }))
            .filter(item => !sex || item.snake.sex === sex || item.snake.sex === "Unknown")
            .map(item => `
                <option value="${item.index}">
                    ${item.snake.name || "Unnamed"} - ${item.snake.ID || item.snake.morph || "No ID"}
                </option>
            `).join("");

        elements.femaleSnake.innerHTML = `
            <option value="">-- Choose Female --</option>
            ${buildOptions("Female")}
        `;

        elements.maleSnake.innerHTML = `
            <option value="">-- Choose Male --</option>
            ${buildOptions("Male")}
        `;
    }

    // Banana and Coral Glow are sex-linked, so a maker sire decides which sex
    // its Banana hatchlings will be. The calculator can only say that when the
    // male came from the collection and his maker is known, so an unknown
    // pairing simply shows nothing. A Banana dam never decides it: her Banana
    // hatchlings can be either sex, which the hint below says in words.
    function getSelectedSnake(parent) {
        const id = selectedSnakeIds[parent];

        if (!id) {
            return null;
        }

        return window.SnakeData.loadSnakesWithIds([])
            .find(snake => String(snake.id) === String(id)) || null;
    }

    function getPairSexContext() {
        if (!window.BananaMaker || typeof window.BananaMaker.getPairSexSplit !== "function") {
            return { split: null, hint: "" };
        }

        const allSnakes = window.SnakeData.loadSnakesWithIds([]);
        const maleSnake = getSelectedSnake("male");
        const damCopies = window.BananaMaker.getBananaCopies(parentGenes.female);
        const sireCopies = window.BananaMaker.getBananaCopies(parentGenes.male);
        const makerState = maleSnake
            && maleSnake.sex === "Male"
            && window.BananaMaker.snakeHasBanana(maleSnake)
            ? window.BananaMaker.resolveMaker(maleSnake, allSnakes)
            : null;
        const split = window.BananaMaker.getPairSexSplit({
            damBananaCopies: damCopies,
            sireBananaCopies: sireCopies,
            sireMaker: makerState ? makerState.maker : ""
        });

        let hint = "";

        if (!split) {
            if (sireCopies > 0 && maleSnake && !(makerState && makerState.maker)) {
                // A Banana male with no maker is the case the keeper can fix by
                // filling it in on the snake record.
                hint = `${maleSnake.name || "This male"}'s maker is not recorded, so the sex of its Banana/Coral Glow hatchlings is still unknown.`;
            } else if (damCopies > 0 && sireCopies === 0) {
                hint = window.BananaMaker.describeDamOnlySexNote();
            }
        }

        return { split, hint };
    }

    function getSexPillHtml(sex) {
        if (!sex) {
            return "";
        }

        const label = sex === "male"
            ? "&male; Male"
            : sex === "female"
                ? "&female; Female"
                : "&male; &female; Male / Female";

        return `<span class="sex-pill is-${sex}">${label}</span>`;
    }

    function renderResults(outcomes, hasGenesEntered, sexContext) {
        if (outcomes.length === 0) {
            elements.results.innerHTML = hasGenesEntered
                ? `<p>Every egg is normal — neither parent has a gene entered.</p>`
                : `<p>Select the Morphs for each parent to begin.</p>`;
            return;
        }

        const split = sexContext ? sexContext.split : null;
        const hint = sexContext ? sexContext.hint : "";
        const sexNote = split
            ? `<p class="sex-split-note">${split.note}</p>`
            : hint
                ? `<p class="sex-split-note is-hint">${hint}</p>`
                : "";

        elements.results.innerHTML = `
            ${sexNote}

            <div class="snake-table-wrapper">
            <table class="snake-table">
                <thead>
                    <tr>
                        <th>Chance</th>
                        <th>Morph</th>
                        <th>Genes</th>
                        ${split ? "<th>Expected sex</th>" : ""}
                        <th>Notes</th>
                    </tr>
                </thead>
                <tbody>
                    ${outcomes.map((outcome, index) => {
                        const bananaCopies = window.BananaMaker
                            ? window.BananaMaker.getBananaCopies(outcome.geneDetails)
                            : 0;
                        const sex = window.BananaMaker
                            ? window.BananaMaker.getOutcomeSex(split, bananaCopies)
                            : "";

                        return `
                        <tr>
                            <td class="probability-cell">${formatProbability(outcome.probability)}</td>
                            <td class="morph-name-cell" data-outcome-index="${index}">${outcome.morphName}</td>
                            <td>
                                ${outcome.geneDetails.length
                                    ? outcome.geneDetails.map(gene => `
                                        <span class="gene-pill ${getGenePillClass(gene)}">${gene.label}</span>
                                    `).join("")
                                    : "Normal"}
                            </td>
                            ${split ? `<td>${getSexPillHtml(sex)}</td>` : ""}
                            <td>${outcome.warnings.length ? outcome.warnings.join("; ") : ""}</td>
                        </tr>
                    `;
                    }).join("")}
                </tbody>
            </table>
            </div>

            <p class="morph-example-note">
                Morphs someone has photographed show a photo count &mdash; click the name to see
                real examples in the <a href="morphGallery.html">Morph Gallery</a>. Closing the
                photos brings you back to this pairing.
            </p>
        `;

        loadOutcomePhotoCounts(outcomes);
    }

    // The count is text, not a thumbnail: the table stays fast on a slow phone,
    // and a keeper only sees other people's animals when they ask to.
    async function loadOutcomePhotoCounts(outcomes) {
        if (!window.MorphGallery || typeof window.MorphGallery.fetchExamples !== "function") {
            return;
        }

        const keysForOutcome = outcome => [...new Set([
            window.MorphGallery.morphKeyFromOutcome(outcome),
            window.MorphGallery.morphKeyFromVisibleGenes(outcome.geneDetails)
        ])];

        const cells = elements.results.querySelectorAll(".morph-name-cell");
        let examples;

        try {
            examples = await window.MorphGallery.fetchExamples(
                outcomes.flatMap(keysForOutcome)
            );
        } catch (error) {
            return;
        }

        // The results may have been recalculated while the counts were loading.
        if (!elements.results.contains(cells[0] || null)) {
            return;
        }

        cells.forEach(cell => {
            const outcome = outcomes[Number(cell.dataset.outcomeIndex)];
            const photos = outcome
                ? keysForOutcome(outcome)
                    .flatMap(key => examples.get(key) || [])
                    .filter((photo, index, all) => all.findIndex(item => item.photoUrl === photo.photoUrl) === index)
                : [];

            if (!outcome || photos.length === 0) {
                return;
            }

            // Pass the visible key so the gallery opens the appearance-based
            // group, including photos filed without the offspring's hidden hets.
            const galleryUrl = `morphGallery.html?q=${encodeURIComponent(outcome.morphName)}`
                + `&key=${encodeURIComponent(window.MorphGallery.morphKeyFromVisibleGenes(outcome.geneDetails))}`
                + "&open=1&from=calculator";

            cell.innerHTML = `
                <a class="morph-name-link" href="${galleryUrl}"
                    title="See ${photos.length} real example${photos.length === 1 ? "" : "s"} of ${outcome.morphName}; closing them brings you back to this pairing">
                    ${outcome.morphName}<span class="morph-photo-badge">${photos.length} photo${photos.length === 1 ? "" : "s"}</span>
                </a>
            `;
        });
    }

    // Pairing math runs on the calculator page and nowhere else, so the gallery
    // link in the results knows the same names and genotypes the table shows.
    function calculatePairing() {
        const errors = ["female", "male"].flatMap(parent => {
            const validation = window.GeneTools.validateAllelicGenes(parentGenes[parent]);
            const label = parent === "female" ? "Female" : "Male";
            return validation.errors.map(error => `${label}: ${error}`);
        });
        if (errors.length) {
            savePairing();
            elements.results.textContent = `Check the parent genes before calculating. ${errors.join(" ")}`;
            return;
        }
        const outcomes = window.MorphCalculator.calculatePairing(
            parentGenes.female,
            parentGenes.male
        );

        savePairing();
        renderResults(
            outcomes,
            parentGenes.female.length + parentGenes.male.length > 0,
            getPairSexContext()
        );
    }

    // The pairing now survives a visit to the gallery, so there has to be one
    // obvious way to start over.
    function clearPairing() {
        ["female", "male"].forEach(parent => {
            parentGenes[parent] = [];
            selectedSnakeIds[parent] = "";
            (parent === "female" ? elements.femaleSnake : elements.maleSnake).value = "";
            renderParentGenes(parent);
        });

        if (pairingStore) {
            pairingStore.clear();
        }

        renderResults([], false);
    }

    function restorePairing() {
        if (!pairingStore) {
            return;
        }

        const saved = pairingStore.read();

        ["female", "male"].forEach(parent => {
            parentGenes[parent] = saved[parent];
            selectedSnakeIds[parent] = selectStoredSnake(parent, saved[`${parent}SnakeId`]);
            renderParentGenes(parent);
        });

        if (pairingStore.hasGenes(saved)) {
            calculatePairing();
        }
    }

    function bindEvents() {
        elements.femaleSearch.addEventListener("input", () => {
            showSuggestions(elements.femaleSearch, elements.femaleSuggestions, elements.femaleGeneState);
        });

        elements.maleSearch.addEventListener("input", () => {
            showSuggestions(elements.maleSearch, elements.maleSuggestions, elements.maleGeneState);
        });

        elements.femaleAddGene.addEventListener("click", () => addGene("female"));
        elements.maleAddGene.addEventListener("click", () => addGene("male"));

        elements.femaleSnake.addEventListener("change", event => {
            loadSnakeGenes("female", event.target.value);
        });

        elements.maleSnake.addEventListener("change", event => {
            loadSnakeGenes("male", event.target.value);
        });

        document.addEventListener("click", event => {
            const button = event.target.closest(".gene-remove-button");
            if (!button || !button.dataset.parent) {
                return;
            }

            parentGenes[button.dataset.parent].splice(Number(button.dataset.index), 1);
            renderParentGenes(button.dataset.parent);
            savePairing();
        });

        elements.calculateButton.addEventListener("click", calculatePairing);

        if (elements.clearPairingButton) {
            elements.clearPairingButton.addEventListener("click", clearPairing);
        }
    }

    populateSnakeSelects();
    updateGeneState(elements.femaleSearch, elements.femaleGeneState);
    updateGeneState(elements.maleSearch, elements.maleGeneState);
    renderParentGenes("female");
    renderParentGenes("male");
    bindEvents();
    restorePairing();
})();
