(function () {
    const T = window.PhotoTimeline;
    const first = document.getElementById("timelineFirst");
    const second = document.getElementById("timelineSecond");
    const columns = document.getElementById("timelineColumns");
    const snakes = window.SnakeData.loadSnakesWithIds([]).filter(snake =>
        snake && snake.id && (snake.clutchId || snake.clutchToken || snake.hatchDate));
    const name = snake => snake.name || snake.ID || "Unnamed";
    const morph = snake => window.GeneTools.describeGenes(snake.genes || []).join(", ") || snake.morph || "Unrecorded";
    snakes.sort((a, b) => name(a).localeCompare(name(b)));
    function options() {
        first.replaceChildren(...snakes.map(snake => new Option(name(snake), snake.id)));
        second.replaceChildren(new Option("No comparison", ""),
            ...snakes.map(snake => new Option(name(snake), snake.id)));
        const requested = new URLSearchParams(location.search).get("uid");
        if (snakes.some(snake => snake.id === requested)) first.value = requested;
    }
    function column(snake) {
        const section = document.createElement("section");
        section.className = "photo-timeline-column";
        const title = document.createElement("h3");
        title.textContent = name(snake);
        const description = document.createElement("p");
        description.textContent = morph(snake) + (snake.hatchDate ? " · Hatched " + snake.hatchDate : "");
        const edit = document.createElement("a");
        edit.className = "small-link-button";
        edit.href = "snake-form.html?uid=" + encodeURIComponent(snake.id);
        edit.textContent = "Edit photos";
        const strip = document.createElement("div");
        strip.className = "photo-timeline-strip";
        const photos = T.timelinePhotos(snake);
        for (const photo of photos) {
            const figure = document.createElement("figure");
            figure.className = "photo-timeline-card";
            const img = document.createElement("img");
            img.src = photo.url;
            img.alt = name(snake) + " photo";
            img.loading = "lazy";
            const caption = document.createElement("figcaption");
            caption.textContent = photo.dateSource + (photo.date ? " " + photo.date : "")
                + (photo.ageDays === null ? "" : " · " + photo.ageDays + " days old");
            figure.append(img, caption);
            strip.append(figure);
        }
        if (!photos.length) strip.textContent = "No photos recorded.";
        section.append(title, description, edit, strip);
        return section;
    }
    function render() {
        columns.replaceChildren();
        for (const id of [first.value, second.value]) {
            const snake = snakes.find(item => item.id === id);
            if (snake) columns.append(column(snake));
        }
        if (!snakes.length) columns.textContent = "No hatchling records found.";
    }
    options();
    first.onchange = () => {
        const selected = snakes.find(snake => snake.id === first.value);
        const sibling = snakes.find(snake => snake.id !== first.value && T.sameClutch(selected, snake));
        second.value = sibling ? sibling.id : "";
        render();
    };
    second.onchange = render;
    first.onchange();
})();
