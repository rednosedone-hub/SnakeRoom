(function () {
const comboNames = {
    "Bamboo,Butter": "BEL (Blue Eyed Leucistic)(Bam But)",
    "Bamboo,Het Daddy": "BEL (Blue Eyed Leucistic)(Bam Daddy)",
    "Bamboo,Honey": "Dulce De Leche",
    "Bamboo,Lesser": "BEL (Blue Eyed Leucistic)(Bam Les)",
    "Bamboo,Mocha": "BEL (Blue Eyed Leucistic)(Bam Moc)",
    "Bamboo,Mojave": "BEL (Blue Eyed Leucistic)(Bam Moj)",
    "Bamboo,Mystic": "BEL (Blue Eyed Leucistic)(Bam Myst)",
    "Bamboo,Phantom": "BEL (Blue Eyed Leucistic)(Bam Pha)",
    "Bamboo,Russo": "BEL (Blue Eyed Leucistic)(Bam Rus)",
    "Bamboo,Special": "Bamboo Crystal",
    "Butter,Het Daddy": "BEL (Blue Eyed Leucistic)(Butter Het Daddy)",
    "Butter,Honey": "BEL (Blue Eyed Leucistic)(Butter Hon)",
    "Butter,Lesser": "BEL (Blue Eyed Leucistic)(Butter Les)",
    "Butter,Mojave": "BEL (Blue Eyed Leucistic)(Butter Moj)",
    "Butter,Mystic": "BEL (Blue Eyed Leucistic)(Butter Myst)",
    "Butter,Phantom": "BEL (Blue Eyed Leucistic)(Butter Pha)",
    "Butter,Russo": "BEL (Blue Eyed Leucistic)(Butter Rus)",
    "Butter,Special": "Butter Special",
    "Het Daddy,Honey": "BEL (Blue Eyed Leucistic)(Het Daddy Hon)",
    "Het Daddy,Lesser": "BEL (Blue Eyed Leucistic)(Het Daddy Les)",
    "Het Daddy,Mocha": "BEL (Blue Eyed Leucistic)(Het Daddy Moc)",
    "Het Daddy,Mojave": "BEL (Blue Eyed Leucistic)(Het Daddy Moj)",
    "Het Daddy,Mystic": "BEL (Blue Eyed Leucistic)(Het Daddy Myst)",
    "Het Daddy,Phantom": "BEL (Blue Eyed Leucistic)(Het Daddy Pha)",
    "Het Daddy,Russo": "BEL (Blue Eyed Leucistic)(Het Daddy Rus)",
    "Het Daddy,Special": "Het Daddy Special",
    "Honey,Lesser": "BEL (Blue Eyed Leucistic)(Hon Les)",
    "Honey,Mocha": "BEL (Blue Eyed Leucistic)(Hon Moc)",
    "Honey,Mojave": "BEL (Blue Eyed Leucistic)(Hon Moj)",
    "Honey,Mystic": "BEL (Blue Eyed Leucistic)(Hon Myst)",
    "Honey,Phantom": "BEL (Blue Eyed Leucistic)(Hon Pha)",
    "Honey,Russo": "BEL (Blue Eyed Leucistic)(Hon Rus)",
    "Honey,Special": "Honey Special",
    "Lesser,Mocha": "BEL (Blue Eyed Leucistic)(Les Moc)",
    "Lesser,Mojave": "BEL (Blue Eyed Leucistic)(Les Moj)",
    "Lesser,Mystic": "BEL (Blue Eyed Leucistic)(Les Myst)",
    "Lesser,Phantom": "BEL (Blue Eyed Leucistic)(Les Pha)",
    "Lesser,Russo": "BEL (Blue Eyed Leucistic)(Les Rus)",
    "Lesser,Special": "Lesser Special",
    "Mocha,Mojave": "BEL (Blue Eyed Leucistic)(Moc Moj)",
    "Mocha,Mystic": "BEL (Blue Eyed Leucistic)(Moc Myst)",
    "Mocha,Phantom": "Purple Passion",
    "Mocha,Russo": "BEL (Blue Eyed Leucistic)(Moc Rus)",
    "Mocha,Special": "Mocha Crystal",
    "Mojave,Mystic": "BEL (Blue Eyed Leucistic)(Moj Myst)",
    "Mojave,Phantom": "BEL (Blue Eyed Leucistic)(Moj Pha)",
    "Mojave,Russo": "BEL (Blue Eyed Leucistic)(Moj Rus)",
    "Mojave,Special": "Crystal",
    "Mystic,Phantom": "BEL (Blue Eyed Leucistic)(Myst Pha)",
    "Mystic,Russo": "BEL (Blue Eyed Leucistic)(Myst Rus)",
    "Mystic,Special": "Mystic Crystal",
    "Phantom,Russo": "BEL (Blue Eyed Leucistic)(Pha Rus)",
    "Russo,Special": "Russo Crystal",

  "Cinnamon,Black Pastel": "8-Ball",
  "Pastel,Pinstripe": "Lemon Blast",
  "Pastel,Spider": "Bumblebee",
  "Super Pastel,Spider": "Killer Bee",
  "Cinnamon,Pastel": "Pewter",
  "Cinnamon,Enchi,Pastel": "Frostbite",
  "Cinnamon,Mojave,Pinstripe": "Chainsaw",
  "Mojave,Pinstripe": "Jigsaw",
  "Cinnamon,Mojave": "Savannah",
  "Enchi,Pinstripe": "Stinger Blast",
  "Black Pastel,Champagne,Cinnamon": "Black Matter",
  "Axanthic,Hypo": "True Ghost",
  "Super Cinamon,Pastel": "Sterling",
  "Super Cinnamon,Pastel": "Silver Bullet",
  "Calico,Pastel": "Bubblegum",
  "Super Pastel,Butter,Calico": "Buttered Rum",
  "Butter,Champagne,Hypo": "Buttery Nipple",
  "Champagne,Hypo": "Mimosa",
  "Black Pastel,Calico,Yellow Belly": "Chocolate Peanut Butter Oreo Blizzard",
  "Chocolate,Pastel,Pinstripe": "Chocolate Blast",
  "Lace,Sable": "Dark Side",
  "Cinnamon,Het Red Axanthic": "Gargoyle",
  "Black Pastel,Het Red Axanthic": "Onyx",
  "Black Pastel,Calico,Pastel,Yellow Belly": "Oreo Blizzard",
  "Super Black Pastel,Albino": "Blizzard",
  "Black Pastel,Red Stripe,Spotnose,Yellow Belly,Clown": "Pompeii",
  "Super Chocolate,Pinstripe": "Camouflage",
  "Super Cinnamon,Pastel,Sandblast,Piebald": "Urban Camo",
  "Cinnamon,Fire,Spider,Yellow Belly": "Bush Fire",
  "Black Pastel,Orange Dream": "Black Nightmare",
  "Cinnamon,Lesser,Spotnose": "Night Crawler",
  "Butter,Cinnamon": "Lithium",
  "Butter,Champagne,Fire": "Nuclear Champagne",
  "Butter,Fire": "Nuclear",
  "Banana,Pastel,Pinstripe,Spider": "Rainbow Banana",
  "Black Pastel,Pastel,Spider": "Black Widow",
  "Black Pastel,Super Pastel": "Silver Streak",
  "Black Pastel,Lesser,Super Pastel,Hypo": "Silver Surfer",
  "Clown,Lavender Albino,Piebald": "Holy Grail",
  "Calico,Paint": "Graffiti",
  "Champagne,Mojave,Hypo": "Mojito",
  "Champagne,Spotnose": "Perignon",
  "Fire,Granite,Hidden Gene Woma,Pastel,Yellow Belly": "Angel of Death",
  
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
