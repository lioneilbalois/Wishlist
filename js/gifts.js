// Shared constants used by the survey and the results page.
// To add or rename a gift, edit this list. The `id` is what gets stored in the
// database, so don't change an existing id once real responses exist.
// `example` is the placeholder for the optional "which one exactly?" box.
window.GIFTS = [
  { id: "gadgets",     label: "Gadgets & Electronics", icon: "🎧", example: "iPhone 16" },
  { id: "clothing",    label: "Clothing & Fashion",    icon: "👕", example: "a denim jacket" },
  { id: "shoes",       label: "Shoes & Sneakers",      icon: "👟", example: "Nike Air Force 1" },
  { id: "books",       label: "Books",                 icon: "📚", example: "Percy Jackson series" },
  { id: "games",       label: "Video Games",           icon: "🎮", example: "Zelda: Tears of the Kingdom" },
  { id: "beauty",      label: "Beauty & Skincare",     icon: "💄", example: "a skincare set" },
  { id: "jewelry",     label: "Jewelry & Accessories", icon: "💍", example: "a silver necklace" },
  { id: "toys",        label: "Toys & Collectibles",   icon: "🧸", example: "LEGO Millennium Falcon" },
  { id: "sports",      label: "Sports & Fitness",      icon: "⚽", example: "a yoga mat" },
  { id: "home",        label: "Home & Kitchen",        icon: "🏠", example: "an air fryer" },
  { id: "experiences", label: "Experiences & Travel",  icon: "✈️", example: "a trip to Japan" },
  { id: "food",        label: "Food & Treats",         icon: "🍫", example: "Ferrero Rocher" },
  { id: "giftcard",    label: "Gift Cards",            icon: "🎁", example: "Amazon gift card" },
  { id: "cash",        label: "Cash",                  icon: "💵", example: "savings for a new laptop" },
];

window.GENDERS = [
  { id: "male",    label: "Male" },
  { id: "female",  label: "Female" },
  { id: "other",   label: "Other" },
  { id: "undisclosed", label: "Prefer not to say" },
];

// Age brackets for the analytics. `max` is inclusive.
window.AGE_GROUPS = [
  { id: "u13",   label: "Under 13", min: 0,  max: 12 },
  { id: "13-19", label: "13–19",    min: 13, max: 19 },
  { id: "20-29", label: "20–29",    min: 20, max: 29 },
  { id: "30-39", label: "30–39",    min: 30, max: 39 },
  { id: "40-49", label: "40–49",    min: 40, max: 49 },
  { id: "50-59", label: "50–59",    min: 50, max: 59 },
  { id: "60+",   label: "60+",      min: 60, max: 200 },
];

window.ageGroupOf = function (age) {
  return window.AGE_GROUPS.find((g) => age >= g.min && age <= g.max);
};
window.giftById = function (id) {
  return window.GIFTS.find((g) => g.id === id);
};

// Starter suggestions for the "which one exactly?" dropdown, so it is useful before
// many people have answered. Wishes that real people name show up there too.
window.GIFT_SUGGESTIONS = {
  gadgets:     ["iPhone 16", "AirPods Pro", "iPad", "Apple Watch", "Samsung Galaxy S25", "Nintendo Switch 2"],
  clothing:    ["H&M", "Uniqlo", "Zara", "Nike hoodie", "a denim jacket"],
  shoes:       ["Nike Air Force 1", "Adidas Samba", "New Balance 550", "Converse Chuck Taylor", "Crocs"],
  books:       ["Percy Jackson series", "Harry Potter box set", "Atomic Habits", "One Piece manga"],
  games:       ["Minecraft", "EA Sports FC 25", "Zelda: Tears of the Kingdom", "Roblox gift card", "GTA VI"],
  beauty:      ["Dyson Airwrap", "a skincare set", "perfume", "Sephora gift card"],
  jewelry:     ["a silver necklace", "Pandora bracelet", "a watch", "earrings"],
  toys:        ["LEGO Millennium Falcon", "LEGO set", "Squishmallow", "Labubu", "Barbie"],
  sports:      ["a yoga mat", "running shoes", "a basketball", "dumbbells", "a bike"],
  home:        ["an air fryer", "a coffee machine", "Stanley cup", "a robot vacuum"],
  experiences: ["a trip to Japan", "concert tickets", "a spa day", "Disneyland tickets"],
  food:        ["Ferrero Rocher", "a cake", "KitKat", "Starbucks gift card"],
  giftcard:    ["Amazon gift card", "Steam gift card", "Apple gift card", "Spotify gift card"],
  cash:        ["savings for a new laptop", "savings for a trip", "pocket money"],
};

// Two wishes are the same if they match ignoring case, spaces and punctuation:
// "H&M", "H & M" and "h&m" all become "hm". Keep in step with results_details() in schema.sql.
window.normalizeWish = function (text) {
  return String(text).toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
};
