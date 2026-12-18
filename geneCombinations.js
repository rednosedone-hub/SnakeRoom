(function () {
const comboNames = {
    "Bamboo,Butter": "BEL (Blue Eyed Leucistic)",
    "Bamboo,Daddy Gene": "BEL (Blue Eyed Leucistic)",
    "Bamboo,Honey": "BEL (Blue Eyed Leucistic)",
    "Bamboo,Lesser": "BEL (Blue Eyed Leucistic)",
    "Bamboo,Mocha": "BEL (Blue Eyed Leucistic)",
    "Bamboo,Mojave": "BEL (Blue Eyed Leucistic)",
    "Bamboo,Mystic": "BEL (Blue Eyed Leucistic)",
    "Bamboo,Phantom": "BEL (Blue Eyed Leucistic)",
    "Bamboo,Russo": "BEL (Blue Eyed Leucistic)",
    "Bamboo,Special": "Bamboo Crystal",
    "Butter,Daddy Gene": "BEL (Blue Eyed Leucistic)",
    "Butter,Honey": "BEL (Blue Eyed Leucistic)",
    "Butter,Lesser": "BEL (Blue Eyed Leucistic)",
    "Butter,Mojave": "BEL (Blue Eyed Leucistic)",
    "Butter,Mystic": "BEL (Blue Eyed Leucistic)",
    "Butter,Phantom": "BEL (Blue Eyed Leucistic)",
    "Butter,Russo": "BEL (Blue Eyed Leucistic)",
    "Butter,Special": "Butter Crystal",
    "Daddy Gene,Honey": "BEL (Blue Eyed Leucistic)",
    "Daddy Gene,Lesser": "BEL (Blue Eyed Leucistic)",
    "Daddy Gene,Mocha": "BEL (Blue Eyed Leucistic)",
    "Daddy Gene,Mojave": "BEL (Blue Eyed Leucistic)",
    "Daddy Gene,Mystic": "BEL (Blue Eyed Leucistic)",
    "Daddy Gene,Phantom": "BEL (Blue Eyed Leucistic)",
    "Daddy Gene,Russo": "BEL (Blue Eyed Leucistic)",
    "Daddy Gene,Special": "Daddy Gene Crystal",
    "Honey,Lesser": "BEL (Blue Eyed Leucistic)",
    "Honey,Mocha": "BEL (Blue Eyed Leucistic)",
    "Honey,Mojave": "BEL (Blue Eyed Leucistic)",
    "Honey,Mystic": "BEL (Blue Eyed Leucistic)",
    "Honey,Phantom": "BEL (Blue Eyed Leucistic)",
    "Honey,Russo": "BEL (Blue Eyed Leucistic)",
    "Honey,Special": "BEL (Blue Eyed Leucistic)",
    "Lesser,Mocha": "BEL (Blue Eyed Leucistic)",
    "Lesser,Mojave": "BEL (Blue Eyed Leucistic)",
    "Lesser,Mystic": "BEL (Blue Eyed Leucistic)",
    "Lesser,Phantom": "BEL (Blue Eyed Leucistic)",
    "Lesser,Russo": "BEL (Blue Eyed Leucistic)",
    "Lesser,Special": "Lesser Crystal",
    "Mocha,Mojave": "BEL (Blue Eyed Leucistic)",
    "Mocha,Mystic": "BEL (Blue Eyed Leucistic)",
    "Mocha,Phantom": "Purple Passion",
    "Mocha,Russo": "BEL (Blue Eyed Leucistic)",
    "Mocha,Special": "Mocha Crystal",
    "Mojave,Mystic": "BEL (Blue Eyed Leucistic)",
    "Mojave,Phantom": "BEL (Blue Eyed Leucistic)",
    "Mojave,Russo": "BEL (Blue Eyed Leucistic)",
    "Mojave,Special": "Crystal",
    "Mystic,Phantom": "BEL (Blue Eyed Leucistic)",
    "Mystic,Russo": "BEL (Blue Eyed Leucistic)",
    "Mystic,Special": "Mystic Crystal",
    "Phantom,Russo": "BEL (Blue Eyed Leucistic)",
    "Phantom,Special": "BEL (Blue Eyed Leucistic)",
    "Russo,Special": "Russo Crystal",

  "Cinnamon,Black Pastel": "8-Ball",
  "Pastel,Pinstripe": "Lemon Blast",
  "Pastel,Spider": "Bumblebee",
  "Super Pastel,Spider": "Killer Bee",
  "Cinnamon,Pastel": "Pewter",
  "Asphalt,Yellow Belly": "Freeway",
  "Gravel,Yellow Belly": "Highway",
  "Clown,Leopard,Spotnose": "Batman",
  "Chocolate,Clown,Spotnose": "Dark Knight",
  "Pinstripe,Super Pastel": "Killer Blast",
  "Chocolate,Pastel,Pinstripe": "Chocolate Blast",
  "Chocolate,Fire": "Hot Chocolate",
  "Calico,Cinnamon,Pastel,Yellow Belly": "Cinnamon Oreo Blizzard",
  "Champagne,Super Cinnamon": "Grey Matter",
  "Cinnamon,Pastel,Pinstripe": "Pewter Pinstripe"
};

// Spider-locus combinations that do not survive. Being one gene's super is not
// the whole story: Spider x Champagne and HGW x Woma kill the compound too, so
// the table names the two alleles rather than trusting a per-gene flag. Keys are
// the two gene names in alphabetical order, the same order the calculator sorts
// an outcome's alleles into.
const lethalCombos = {
    "Champagne,Champagne": "Champagne x Champagne",
    "Champagne,Spider": "Spider x Champagne",
    "Hidden Gene Woma,Hidden Gene Woma": "Hidden Gene Woma x Hidden Gene Woma",
    "Hidden Gene Woma,Woma": "Hidden Gene Woma x Woma",
    "Spider,Spider": "Spider x Spider",
    "Woma,Woma": "Woma x Woma"
};

// Pairs that hatch but wobble severely rather than mildly. Kept apart from the
// lethal table because the outcome is a living animal that has to be described
// honestly, not one that never arrives.
const severeWobbleCombos = {
    "Champagne,Cypress": "Champagne x Cypress",
    "Champagne,Hidden Gene Woma": "Champagne x Hidden Gene Woma",
    "Champagne,Sable": "Champagne x Sable",
    "Champagne,Spotnose": "Champagne x Spotnose",
    "Champagne,Woma": "Champagne x Woma",
    "Sable,Spider": "Spider x Sable",
    "Hidden Gene Woma,Spider": "Spider x Hidden Gene Woma",
    "Spider,Spotnose": "Spider x Spotnose",
    "Cypress,Woma": "Woma x Cypress"
};

// Optional review notes keyed like comboNames. These document evidence;
// existing names remain available regardless of review status.
const combinationEvidence = {
    // "Gene A,Gene B": { status: "verified", source: "reference", reviewed: "YYYY-MM-DD" }
};

Object.assign(window.SnakeGeneCatalog, {
    comboNames, lethalCombos, severeWobbleCombos, combinationEvidence
});
})();
