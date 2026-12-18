// Individual gene properties. Allelic membership lives in alleleCatalog.js.
(function () {
const geneCatalog = {

// Recessive: need 2 copies for visual, 1 for het, 0 for none
    "Pied": { type: "recessive" },
    "Caramel Albino": { type: "recessive" },
    "Orange Ghost": { type: "recessive" },
    "Axanthic (VPI)": { type: "recessive" },
    "Axanthic (MJ)": { type: "recessive" },
    "Axanthic (GCR)": { type: "recessive" },
    "Lavender Albino": { type: "recessive" },
    "Genetic Stripe": { type: "recessive" },
    "Ultramel": { type: "recessive" },

  // Codominant: 2 copies for super, 1 for visual, 0 for none

  // Spider Complex
    "Spider": { type: "dominant", health: "Inner ear deformity (wobble).", lethalSuper: true },
    "Champagne": { type: "codominant", health: "Inner ear deformity (wobble).", lethalSuper: true },
    "Black Head": { type: "codominant" },
    "Cypress": { type: "codominant" },
    "Hidden Gene Woma": { type: "codominant", health: "Inner ear deformity (wobble).", lethalSuper: true },
    "Sable": { type: "codominant", health: "Inner ear deformity (wobble)." },
    "Spotnose": { type: "codominant", health: "Super form prone to wobble." },
    "Woma": { type: "codominant", health: "Inner ear deformity (wobble).", lethalSuper: true },
    "Wookie": { type: "codominant" },
    "Chocolate": { type: "codominant" },

  // Eight Ball Complex
    "Enchi": { type: "codominant", superName: "Super Enchi" },
    "Cinnamon": { type: "codominant", superName: "Super Cinnamon", health: "Super form prone to kinking/duckbilling." },
    "Black Pastel": { type: "codominant", superName: "Super Black Pastel", health: "Super form prone to kinking/duckbilling." },
    "Het Red Axanthic": { type: "codominant", superName: "Red Axanthic" },
    "Huffman": { type: "codominant", superName: "Super Huffman" },
    "Jolt": { type: "codominant", superName: "Super Jolt" },
    "Razor": { type: "codominant", superName: "Super Razor" },

  // Bel Complex
    "Mojave": { type: "codominant", superName: "Super Mojave" },
    "Lesser": { type: "codominant", superName: "Super Lesser" },
    "Butter": { type: "codominant", superName: "Super Butter" },
    "Bamboo": { type: "codominant", superName: "Super Bamboo" },
    "Daddy Gene": { type: "codominant", superName: "Super Daddy Gene" },
    "Honey": { type: "codominant", superName: "Super Honey" },
    "Mocha": { type: "codominant", superName: "Super Mocha" },
    "Mystic": { type: "codominant", superName: "Super Mystic" },
    "Phantom": { type: "codominant", superName: "Super Phantom" },
    "Russo": { type: "codominant", superName: "Super Russo" },
    "Special": { type: "codominant", superName: "Super Special" },

  // Super Stripe Complex
    "Flare": { type: "codominant", superName: "Super Flare" },
    "Gravel": { type: "codominant", superName: "Super Gravel" },
    "Spark": { type: "codominant", superName: "Super Spark" },
    "Spector": { type: "codominant", superName: "Super Spector" },
    "Yellow Belly": { type: "codominant", superName: "Ivory" },
    "Asphalt": { type: "codominant", superName: "Super Asphalt" },

  // Black-Eyed Lucy Complex
    "Disco": { type: "codominant", superName: "Super Disco" },
    "Fire": { type: "codominant", superName: "Super Fire" },
    "Flame": { type: "codominant", superName: "Super Flame" },
    "Lemonback": { type: "codominant", superName: "Super Lemonback" },
    "Sulfur": { type: "codominant", superName: "Super Sulfur" },
    "Vanilla": { type: "codominant", superName: "Super Vanilla" },

  // Clown Complex
    "Clown": { type: "recessive" },
    "Cryptic": { type: "recessive" },

  // Albino Complex
    "Albino": { type: "recessive" },
    "Candy": { type: "recessive" },

  // No Known Complex
    "Pinstripe": { type: "dominant" },
    "Pastel": { type: "codominant", superName: "Super Pastel" },
    "Banana": { type: "codominant", superName: "Super Banana" },
    "Bongo": { type: "codominant", superName: "Super Bongo" },
    "Hurricane": { type: "codominant", superName: "Hyabusa" },
    "GeneX": { type: "codominant", superName: "Super GeneX" },
    "Orange Dream": { type: "codominant", superName: "Super Orange Dream" },
    "Calico": { type: "codominant", superName: "Super Calico" },
    "Leopard": { type: "codominant", superName: "Super Leopard" },
    "GHI": { type: "codominant", superName: "Super GHI" },
    "Split": { type: "codominant", superName: "Super Split" }
};

window.SnakeGeneCatalog = { geneCatalog };
})();
