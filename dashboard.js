function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function countByValue(items, fieldName, value) {
    return items.filter(item => item[fieldName] === value).length;
}

function setText(id, text) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = text;
    }
}

// The home screen earns one money line: net so far, and what the collection is
// eating through. The full ledger lives on the Finances page.
function renderFinanceSummary(snakes) {
    if (!window.SnakeFinance || !document.getElementById("financeNet")) {
        return;
    }

    const expenses = window.SnakeFinance.getExpenses();
    const expos = window.SnakeFinance.getExpos();
    const totals = window.SnakeFinance.summarize(
        window.SnakeFinance.getEvents(snakes, expenses, expos)
    );
    const feeding = window.SnakeFinance.getFeederUsage(
        snakes,
        window.SnakeFinance.getSettings().feederPrices
    );

    setText("financeNet", window.SnakeFinance.formatMoney(totals.net));

    if (totals.revenue === 0 && totals.spend === 0) {
        setText(
            "financeSummary",
            "No money recorded yet. Add purchase prices, feeder orders and show costs."
        );
        return;
    }

    const feedingLine = feeding.total > 0
        ? ` Feed used: ${window.SnakeFinance.formatMoney(feeding.total)}.`
        : "";

    setText(
        "financeSummary",
        `${window.SnakeFinance.formatMoney(totals.revenue)} in, ${window.SnakeFinance.formatMoney(totals.spend)} out.${feedingLine}`
    );
}

let feederWatchMessage = "";
let feederWatchMessageTimer = null;

function bindFeederWatchActions() {
    const list = document.getElementById("feederWatchList");

    if (!list || list.dataset.stockBound === "true") {
        return;
    }

    list.dataset.stockBound = "true";
    list.addEventListener("click", event => {
        const button = event.target.closest("[data-stock-size]");

        if (!button) {
            return;
        }

        const size = button.getAttribute("data-stock-size");
        const quantity = parseInt(button.getAttribute("data-stock-quantity"), 10);

        if (!size || !quantity || !window.SnakeFeeders) {
            return;
        }

        window.SnakeFeeders.addStock(size, quantity);
        feederWatchMessage = `Added ${quantity} ${size} to freezer stock.`;
        renderFeederWatch(window.SnakeData.loadSnakesWithIds(window.SnakeData.defaultSnakes)
            .filter(snake => window.SnakeData.isActiveSnake(snake)));

        window.clearTimeout(feederWatchMessageTimer);
        feederWatchMessageTimer = window.setTimeout(() => {
            feederWatchMessage = "";

            const status = document.getElementById("feederWatchStatus");

            if (status) {
                status.textContent = "";
            }
        }, 6000);
    });
}

function getFeederSummary(snakes) {
    const counts = {};

    snakes.forEach(snake => {
        const feederSize = snake.feederSize || "unspecified feeder";
        counts[feederSize] = (counts[feederSize] || 0) + 1;
    });

    return Object.keys(counts)
        .sort()
        .map(feederSize => `${counts[feederSize]} ${feederSize}`);
}

function describeDaysAgo(days) {
    if (days === 0) {
        return "Last fed today";
    }

    return `Last fed ${days} day${days === 1 ? "" : "s"} ago`;
}

// The feeder cell names the item and how it is fed: a snake marked F/T eats
// from the freezer, so an order for live feeders is not for it.
function describeSnakeFeeder(snake) {
    const raw = snake.feederSize || "No feeder size";
    const parsed = window.SnakeFeeders ? window.SnakeFeeders.parseFeederSize(raw) : null;

    if (!parsed || !parsed.kind) {
        return escapeHtml(raw);
    }

    const label = parsed.kind === "frozen" ? "F/T" : "live";

    return `${escapeHtml(parsed.base)} <span class="feeder-type-tag is-${parsed.kind}">${label}</span>`;
}

// Snoozing is offered on the overdue rows, where the decision is made: skip
// this feeding and move the snake to its next scheduled slot.
function bindFeedingDueActions() {
    const list = document.getElementById("feedingDueList");

    if (!list || list.dataset.snoozeBound === "true") {
        return;
    }

    list.dataset.snoozeBound = "true";
    list.addEventListener("click", event => {
        const button = event.target.closest("[data-snooze-snake]");

        if (!button || !window.snoozeFeeding) {
            return;
        }

        const snakeId = button.getAttribute("data-snooze-snake");
        const snakes = window.SnakeData.loadSnakesWithIds(window.SnakeData.defaultSnakes);
        const snake = snakes.find(item => item.id === snakeId);

        if (!snake) {
            return;
        }

        const snoozed = window.snoozeFeeding(snake);

        window.SnakeData.saveStorageArray("snakes", snakes);
        renderDashboard();
        setText(
            "feedingDueStatus",
            `${snake.name || "That snake"} snoozed to ${window.formatFeedDayText(snoozed.daysUntil)}.`
            + " No meal was logged."
        );
    });
}

// One row per snake, with the reason it is on the list. A snake due in two days
// is here so its feeders can be ordered, not so it can be fed early.
function describeDueTag(status) {
    if (status.state === "due") {
        const overdue = Math.abs(status.daysUntil);

        return overdue === 0
            ? "Due today"
            : `Overdue ${overdue} day${overdue === 1 ? "" : "s"}`;
    }

    return `Due in ${status.daysUntil} day${status.daysUntil === 1 ? "" : "s"} \u00b7 ${window.formatFeedDayText(status.daysUntil)}`;
}

function buildFeedingSummary(dueStatuses, soonStatuses) {
    const dueFeeders = getFeederSummary(dueStatuses.map(status => status.snake)).join(", ");
    const soonFeeders = getFeederSummary(soonStatuses.map(status => status.snake)).join(", ");

    if (dueStatuses.length > 0 && soonStatuses.length > 0) {
        return `Need ${dueFeeders} now. ${soonFeeders} due within ${window.FEEDING_LEAD_DAYS} days.`;
    }

    if (dueStatuses.length > 0) {
        return `Need ${dueFeeders}`;
    }

    if (soonStatuses.length > 0) {
        const lastDay = Math.max(...soonStatuses.map(status => status.daysUntil));

        return `Order ${soonFeeders} \u2014 due by ${window.formatFeedDayText(lastDay)}.`;
    }

    return "";
}

function renderHealthWatch(snakes) {
    const list = document.getElementById("healthWatchList");

    if (!list) {
        return;
    }

    if (!window.SnakeHealth) {
        list.innerHTML = `<p class="empty-message">Health helpers did not load.</p>`;
        return;
    }

    const items = window.SnakeHealth.getHealthWatchItems(snakes);

    if (items.length === 0) {
        list.innerHTML = `<p class="empty-message">Nothing needs attention right now.</p>`;
        return;
    }

    list.innerHTML = items.map(item => {
        const reasons = item.reasons;
        const urgent = reasons[0].priority === 0;
        const reasonLine = reasons.slice(0, 2).map(reason => reason.label).join(" \u00b7 ");
        const more = reasons.length > 2 ? ` +${reasons.length - 2} more` : "";

        return `
            <div class="dashboard-list-item health-watch-item${urgent ? " is-urgent" : ""}" title="${escapeHtml(reasons.map(reason => reason.label).join(" \u00b7 "))}">
                <strong>${window.SnakeData.getSnakeLinkHtml(item.snake)}</strong>
                <span>${escapeHtml(window.SnakeData.getSnakeIdentityText(item.snake))}</span>
                <span>${escapeHtml(reasonLine)}${more}</span>
            </div>
        `;
    }).join("");
}

// ---- Holds due -------------------------------------------------------------
//
// Holds are promises with dates. This watchlist puts late, expired and
// due-soon pickups on the home screen before they turn into a problem.

function formatHoldDate(value) {
    const date = window.SaleHolds && window.SaleHolds.parseDate
        ? window.SaleHolds.parseDate(value)
        : null;

    return date
        ? date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })
        : String(value || "");
}

function formatHoldMoney(value) {
    return window.SnakeFinance && window.SnakeFinance.formatMoney
        ? window.SnakeFinance.formatMoney(value)
        : `$${(Number(value) || 0).toFixed(2)}`;
}

function describeHoldDue(hold) {
    const days = hold.daysPastDue;
    const dayLabel = count => `${count} day${count === 1 ? "" : "s"}`;

    if (hold.expired) {
        return {
            label: "Hold expired",
            className: "sale-badge-expired",
            detail: `${dayLabel(days)} past pickup · ${formatHoldDate(hold.dueDate)}`
        };
    }

    if (hold.overdue) {
        return {
            label: `${dayLabel(days)} late`,
            className: "sale-badge-overdue",
            detail: `Pickup was ${formatHoldDate(hold.dueDate)}`
        };
    }

    if (hold.daysLeft === 0) {
        return {
            label: "Due today",
            className: "sale-badge-hold",
            detail: `Pickup ${formatHoldDate(hold.dueDate)}`
        };
    }

    return {
        label: `Due in ${dayLabel(hold.daysLeft)}`,
        className: "sale-badge-hold",
        detail: `Pickup ${formatHoldDate(hold.dueDate)}`
    };
}

function describeHoldMoney(hold) {
    if (hold.hasPrice) {
        return `${formatHoldMoney(hold.deposit)} of ${formatHoldMoney(hold.agreedPrice)} paid · ${formatHoldMoney(hold.balance)} balance`;
    }

    if (hold.hasDeposit) {
        return `${formatHoldMoney(hold.deposit)} deposit · no agreed price`;
    }

    return "No deposit recorded";
}

function renderHoldDue(activeSnakes) {
    const list = document.getElementById("holdDueList");
    const lead = document.getElementById("holdDueLead");
    const countBadge = document.getElementById("holdDueCount");

    if (!list || !lead || !countBadge || !window.SaleHolds) {
        return;
    }

    const financeSettings = window.SnakeFinance && window.SnakeFinance.getSettings
        ? window.SnakeFinance.getSettings()
        : {};
    const reminders = window.SaleHolds.listHoldReminders(activeSnakes, {
        graceDays: financeSettings.holdGraceDays
    });
    const horizon = window.SaleHolds.DUE_SOON_DAYS;
    const lateCount = Math.max(0, reminders.overdueCount - reminders.expiredCount);

    countBadge.textContent = String(reminders.holds.length);
    countBadge.classList.toggle("visible", reminders.holds.length > 0);
    countBadge.title = reminders.holds.length === 1
        ? "1 hold needs attention"
        : `${reminders.holds.length} holds need attention`;

    if (reminders.holds.length === 0) {
        if (reminders.activeCount === 0) {
            lead.textContent = "No active holds.";
        } else if (reminders.nextDue) {
            const next = reminders.nextDue;
            lead.textContent = `No pickups in the next ${horizon} days. Next is ${next.snake.name || "a hold"} on ${formatHoldDate(next.hold.dueDate)} (in ${next.hold.daysLeft} day${next.hold.daysLeft === 1 ? "" : "s"}).`;
        } else if (reminders.undatedCount > 0) {
            lead.textContent = `No pickups in the next ${horizon} days. ${reminders.undatedCount} hold${reminders.undatedCount === 1 ? " has" : "s have"} no pickup date.`;
        } else {
            lead.textContent = `No pickups in the next ${horizon} days.`;
        }

        list.innerHTML = `<p class="empty-message">Nothing needs attention right now.</p>`;
        return;
    }

    const parts = [];

    if (reminders.expiredCount > 0) {
        parts.push(`${reminders.expiredCount} expired`);
    }

    if (lateCount > 0) {
        parts.push(`${lateCount} late`);
    }

    if (reminders.dueSoonCount > 0) {
        parts.push(`${reminders.dueSoonCount} due in the next ${horizon} days`);
    }

    if (reminders.undatedCount > 0) {
        parts.push(`${reminders.undatedCount} with no pickup date`);
    }

    lead.textContent = `${parts.join(" · ")}. Open Finances → Holds to see the details.`;

    list.innerHTML = reminders.holds.map(({ snake, hold }) => {
        const due = describeHoldDue(hold);
        const buyerLine = hold.buyer ? `Held for ${hold.buyer}` : "Buyer not recorded";
        const planLine = hold.paymentPlan ? " · payment plan" : "";

        return `
            <div class="dashboard-list-item hold-due-item${hold.expired ? " is-urgent" : ""}">
                <strong>${window.SnakeData.getSnakeLinkHtml(snake)}</strong>
                <span>${escapeHtml(window.SnakeData.getSnakeIdentityText(snake))}</span>
                <span>${escapeHtml(buyerLine)}</span>
                <span>
                    <span class="sale-badge ${due.className}">${escapeHtml(due.label)}</span>
                    ${escapeHtml(due.detail)} · ${escapeHtml(describeHoldMoney(hold))}${planLine}
                </span>
            </div>
        `;
    }).join("");
}

// ---- Feeder watch ----------------------------------------------------------
//
// The feeding list says who eats next; this says whether there is food for it.
// Frozen stock is judged against the forecast; live feeding has nothing to
// count, so the alert is the next feeding day's order instead.

function formatFeederWatchDate(forecast, value) {
    const days = window.SnakeFeeders.daysBetween(forecast.today, value);

    return days === null ? "" : window.formatFeedDayText(days);
}

function renderFeederWatch(snakes) {
    const list = document.getElementById("feederWatchList");
    const lead = document.getElementById("feederWatchLead");
    const countBadge = document.getElementById("feederWatchCount");
    const status = document.getElementById("feederWatchStatus");

    if (!list || !lead || !countBadge) {
        return;
    }

    bindFeederWatchActions();

    if (status) {
        status.textContent = feederWatchMessage;
    }

    if (!window.SnakeFeeders) {
        lead.textContent = "Feeder helpers did not load.";
        list.innerHTML = "";
        countBadge.textContent = "";
        countBadge.classList.remove("visible");
        return;
    }

    const forecast = window.SnakeFeeders.buildForecast({
        snakes,
        settings: window.SnakeFeeders.getSettings(),
        inventory: window.SnakeFeeders.getInventory()
    });
    // Each size can need two different jobs: buy live feeders for a feeding
    // day, and re-order the frozen ones before the freezer runs out.
    const attention = forecast.sizes.filter(size => size.suggestedOrder > 0
        && size.status !== "ok");
    const urgent = attention.filter(size => size.status === "order");
    const watch = attention.filter(size => size.status === "watch");
    const hasLive = forecast.sizes.some(size => size.kind === "live");

    countBadge.textContent = String(attention.length);
    countBadge.classList.toggle("visible", attention.length > 0);
    countBadge.title = attention.length === 1
        ? "1 feeder size needs attention"
        : `${attention.length} feeder sizes need attention`;

    if (attention.length === 0) {
        if (forecast.events.length === 0) {
            lead.textContent = "No feedings scheduled. Give a snake a feeder size and a last-fed date to forecast one.";
        } else if (hasLive) {
            lead.textContent = `Nothing to buy for the next feeding day. Next feeding ${formatFeederWatchDate(forecast, forecast.events[0].date)}.`;
        } else if (forecast.totals.onHand > 0) {
            lead.textContent = `Freezer stock covers the next ${forecast.horizonDays} days of feedings.`;
        } else {
            lead.textContent = "No freezer stock recorded yet. Set what is on hand, or log a frozen order, on the Feeders page.";
        }

        list.innerHTML = `<p class="empty-message">Nothing needs ordering right now.</p>`;
        return;
    }

    if (urgent.length > 0 && watch.length > 0) {
        lead.textContent = `Order ${urgent.length} size${urgent.length === 1 ? "" : "s"} now; ${watch.length} more will run low in the next ${forecast.horizonDays} days.`;
    } else if (urgent.length > 0) {
        lead.textContent = `Order ${urgent.length} size${urgent.length === 1 ? "" : "s"} now to keep the feeding schedule covered.`;
    } else {
        lead.textContent = `${watch.length} size${watch.length === 1 ? " is" : "s are"} running low in the next ${forecast.horizonDays} days.`;
    }

    list.innerHTML = attention.map(size => {
        const isUrgent = size.status === "order";
        const kindTag = `<span class="feeder-type-tag is-${size.kind}">${size.kind === "live" ? "Live" : "Frozen"}</span>`;

        if (size.kind === "live") {
            return `
                <div class="dashboard-list-item feeder-watch-item${isUrgent ? " is-urgent" : ""}">
                    <strong>${escapeHtml(size.size)} ${kindTag}</strong>
                    <span>${size.nextCount} needed</span>
                    <span>Buy fresh</span>
                    <span>For ${escapeHtml(formatFeederWatchDate(forecast, size.nextDate))} \u00b7 ${size.need} meal${size.need === 1 ? "" : "s"} in ${forecast.horizonDays} days</span>
                </div>
            `;
        }

        const action = `<span class="feeder-watch-action"><button type="button" class="feeder-stock-in-button" data-stock-size="${escapeHtml(size.size)}" data-stock-quantity="${size.suggestedOrder}" title="Add ${size.suggestedOrder} ${escapeHtml(size.size)} to freezer stock">Stock in ${size.suggestedOrder}</button></span>`;
        const stockLine = `${size.onHand} on hand${size.keepAtLeast > 0 ? ` \u00b7 keep ${size.keepAtLeast}` : ""}`;
        const timingParts = [];

        if (isUrgent) {
            timingParts.push("Order now");
        } else if (size.orderByDate) {
            timingParts.push(`Order by ${formatFeederWatchDate(forecast, size.orderByDate)}`);
        }

        if (size.runsOutDate) {
            timingParts.push(`runs out ${formatFeederWatchDate(forecast, size.runsOutDate)}`);
        } else if (!isUrgent) {
            timingParts.push(`below the ${size.keepAtLeast} buffer`);
        }

        timingParts.push(`${size.need} needed in ${forecast.horizonDays} days`);

        return `
            <div class="dashboard-list-item feeder-watch-item${isUrgent ? " is-urgent" : ""}">
                <strong>${escapeHtml(size.size)} ${kindTag}</strong>
                <span>${escapeHtml(stockLine)}</span>
                ${action}
                <span>${escapeHtml(timingParts.join(" \u00b7 "))}</span>
            </div>
        `;
    }).join("");
}

function renderDashboard() {
    const snakes = window.SnakeData.loadSnakesWithIds(window.SnakeData.defaultSnakes);
    const activeSnakes = snakes.filter(snake => window.SnakeData.isActiveSnake(snake));
    const inactiveCount = snakes.length - activeSnakes.length;
    const retiredCount = snakes.filter(snake => window.SnakeData.isRetiredSnake(snake)).length;
    const soldCount = snakes.filter(snake => String(snake.status || "").trim() === "Sold").length;
    const breedingPairs = window.SnakeData.readStorageArray("breedingPairs", []);
    const clutches = window.SnakeData.readStorageArray("clutches", []);
    const allStatuses = activeSnakes.map(snake => window.getFeedingStatus(snake));
    const dueStatuses = allStatuses.filter(status => status.state === "due");
    const soonStatuses = allStatuses.filter(status => status.state === "soon");
    const feedingsDue = dueStatuses.map(status => status.snake);

    window.feedingDebug = allStatuses.map(status => ({
        name: status.snake.name,
        lastFed: status.snake.lastFed,
        daysSinceFed: status.daysSinceFed,
        feedingIntervalDays: status.interval,
        feederSize: status.snake.feederSize,
        state: status.state,
        daysUntil: status.daysUntil,
        dueDate: status.dueDate,
        isDue: status.state === "due"
    }));

    const females = countByValue(activeSnakes, "sex", "Female");
    const males = countByValue(activeSnakes, "sex", "Male");
    const available = countByValue(activeSnakes, "status", "Available");
    const activePlans = breedingPairs.filter(pair => !pair.clutchId && !pair.closedAt).length;
    const activeClutches = clutches.filter(clutch => !clutch.convertedToSnakes).length;
    const convertedClutches = clutches.length - activeClutches;

    renderFinanceSummary(snakes);
    renderHoldDue(activeSnakes);
    renderFeederWatch(activeSnakes);
    renderHealthWatch(activeSnakes);

    setText("totalSnakes", activeSnakes.length);
    setText("activeBreedingPlans", activePlans);
    setText("activeClutches", activeClutches);
    setText("feedingsDue", feedingsDue.length);

    setText(
        "snakeSummary",
        activeSnakes.length === 0
            ? (inactiveCount > 0
                ? `No active snakes. ${inactiveCount} inactive record${inactiveCount === 1 ? "" : "s"} kept.`
                : "No snakes entered yet.")
            : `${females} females, ${males} males, ${available} available${soldCount > 0 ? ` \u00b7 ${soldCount} sold` : ""}${retiredCount > 0 ? ` \u00b7 ${retiredCount} retired` : ""}`
    );
    setText(
        "breedingSummary",
        activePlans === 1
            ? "1 pair not yet converted to a clutch"
            : `${activePlans} pairs not yet converted to clutches`
    );
    setText(
        "clutchSummary",
        activeClutches === 1
            ? `1 clutch waiting to hatch, ${convertedClutches} converted`
            : `${activeClutches} clutches waiting to hatch, ${convertedClutches} converted`
    );

    const feedingSummary = buildFeedingSummary(dueStatuses, soonStatuses) || window.describeNextDue(activeSnakes);

    setText(
        "feedingSummary",
        feedingSummary || (activeSnakes.length === 0
            ? "No active snakes on the feeding schedule."
            : "No snakes have a feeding date yet.")
    );

    const list = document.getElementById("feedingDueList");

    bindFeedingDueActions();

    if (dueStatuses.length === 0 && soonStatuses.length === 0) {
        const nextDueText = window.describeNextDue(activeSnakes);

        list.innerHTML = `
            <p class="empty-message">
                ${activeSnakes.length === 0
                    ? "No active snakes on the feeding schedule."
                    : `Nothing due in the next ${window.FEEDING_LEAD_DAYS} days.`}
            </p>
            ${nextDueText ? `<p class="empty-message feeding-next-due">${nextDueText}</p>` : ""}
        `;
        return;
    }

    function renderFeedingRow(status) {
        const snake = status.snake;
        const lastFed = status.daysSinceFed === null ? "No feeding record" : describeDaysAgo(status.daysSinceFed);
        const tagClass = status.state === "due" ? "is-due" : "is-soon";
        const snoozeNote = status.snoozedOn && status.state !== "due"
            ? ` <span class="feed-due-tag is-snoozed">Snoozed</span>`
            : "";
        const snoozeButton = status.state === "due" && window.snoozeFeeding
            ? `<button type="button" class="feeding-snooze-button dashboard-snooze-button"`
                + ` data-snooze-snake="${escapeHtml(snake.id || "")}"`
                + ` title="Skip this feeding and move to the next scheduled one">Snooze</button>`
            : "";

        return `
            <div class="dashboard-list-item${status.state === "soon" ? " is-upcoming" : ""}">
                <strong>${window.SnakeData.getSnakeLinkHtml(snake)}</strong>
                <span>${window.SnakeData.getSnakeIdentityText(snake)}</span>
                <span>${describeSnakeFeeder(snake)}</span>
                <span>${lastFed} <span class="feed-due-tag ${tagClass}">${escapeHtml(describeDueTag(status))}</span>${snoozeNote}${snoozeButton}</span>
            </div>
        `;
    }

    const groups = window.groupFeedingItems(
        window.getSnakesDueOrComingUp(activeSnakes),
        status => status.snake.feederSize,
        status => status.state
    );
    list.innerHTML = groups.map(group => `
        <details class="feeding-task-group">
            <summary>
                <strong>${escapeHtml(group.size)}</strong>
                <span>${group.items.length} snake${group.items.length === 1 ? "" : "s"} ·
                    ${group.bucket === "due" ? "Due now" : "Coming up"}</span>
            </summary>
            <div class="feeding-task-group-body">
                ${group.items.map(renderFeedingRow).join("")}
            </div>
        </details>
    `).join("");
}

renderDashboard();
