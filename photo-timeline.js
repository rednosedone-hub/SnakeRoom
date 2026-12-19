(function (root) {
    function dateOnly(value) {
        const date = String(value || "").slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
        const parsed = new Date(date + "T00:00:00Z");
        return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : "";
    }

    function timelinePhotos(snake) {
        const photos = Array.isArray(snake?.photos) && snake.photos.length ? snake.photos
            : snake?.image && snake.image !== "Images/TheSnakeRoom.jpg" ? [{ url: snake.image }] : [];
        const hatch = dateOnly(snake?.hatchDate);
        return photos.filter(photo => photo && typeof photo.url === "string" && photo.url)
            .map(photo => {
                const taken = dateOnly(photo.takenAt);
                const date = taken || dateOnly(photo.addedAt);
                const days = hatch && date ? Math.round((Date.parse(date) - Date.parse(hatch)) / 86400000) : null;
                return { url: photo.url, date, dateSource: taken ? "Taken" : date ? "Added" : "Unknown",
                    ageDays: days !== null && days >= 0 ? days : null };
            }).sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
    }

    function sameClutch(a, b) {
        if (!a || !b) return false;
        if (a.clutchToken && b.clutchToken) return String(a.clutchToken) === String(b.clutchToken);
        return Boolean(a.clutchId && b.clutchId && String(a.clutchId) === String(b.clutchId));
    }
    const api = { dateOnly, timelinePhotos, sameClutch };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    if (root) root.PhotoTimeline = api;
})(typeof window !== "undefined" ? window : null);
