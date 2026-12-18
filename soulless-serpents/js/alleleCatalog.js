// Allelic groups. Edit membership here. Legacy assignments have not been newly verified.
(function () {
const alleleCatalog = {
    "spider": {
        "members": [
            "Spider",
            "Champagne",
            "Black Head",
            "Cypress",
            "Hidden Gene Woma",
            "Sable",
            "Spotnose",
            "Woma",
            "Wookie",
            "Chocolate"
        ],
        "status": "legacy"
    },
    "eightBall": {
        "members": [
            "Enchi",
            "Cinnamon",
            "Black Pastel",
            "Het Red Axanthic",
            "Huffman",
            "Jolt",
            "Razor"
        ],
        "status": "legacy"
    },
    "bel": {
        "members": [
            "Mojave",
            "Lesser",
            "Butter",
            "Bamboo",
            "Daddy Gene",
            "Honey",
            "Mocha",
            "Mystic",
            "Phantom",
            "Russo",
            "Special"
        ],
        "status": "legacy"
    },
    "superStripe": {
        "members": [
            "Flare",
            "Gravel",
            "Spark",
            "Spector",
            "Yellow Belly",
            "Asphalt"
        ],
        "status": "legacy"
    },
    "blackEl": {
        "members": [
            "Disco",
            "Fire",
            "Flame",
            "Lemonback",
            "Sulfur",
            "Vanilla"
        ],
        "status": "legacy"
    },
    "clown": {
        "members": [
            "Clown",
            "Cryptic"
        ],
        "status": "legacy"
    },
    "albino": {
        "members": [
            "Albino",
            "Candy"
        ],
        "status": "legacy"
    }
};

// Derive the legacy complex property for existing consumers.
for (const [id, group] of Object.entries(alleleCatalog)) {
    for (const name of group.members) {
        if (window.SnakeGeneCatalog.geneCatalog[name]) {
            window.SnakeGeneCatalog.geneCatalog[name].complex = id;
        }
    }
}
window.SnakeGeneCatalog.alleleCatalog = alleleCatalog;
})();
