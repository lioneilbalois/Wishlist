// Shared constants used by the survey and the results page.
// To add or rename a gift, edit this list. The `id` is what gets stored in the
// database, so don't change an existing id once real responses exist.
window.GIFTS = [
  { id: "gadgets",     label: "Gadgets & Electronics", icon: "🎧" },
  { id: "clothing",    label: "Clothing & Fashion",    icon: "👕" },
  { id: "shoes",       label: "Shoes & Sneakers",      icon: "👟" },
  { id: "books",       label: "Books",                 icon: "📚" },
  { id: "games",       label: "Video Games",           icon: "🎮" },
  { id: "beauty",      label: "Beauty & Skincare",     icon: "💄" },
  { id: "jewelry",     label: "Jewelry & Accessories", icon: "💍" },
  { id: "toys",        label: "Toys & Collectibles",   icon: "🧸" },
  { id: "sports",      label: "Sports & Fitness",      icon: "⚽" },
  { id: "home",        label: "Home & Kitchen",        icon: "🏠" },
  { id: "experiences", label: "Experiences & Travel",  icon: "✈️" },
  { id: "food",        label: "Food & Treats",         icon: "🍫" },
  { id: "giftcard",    label: "Gift Cards",            icon: "🎁" },
  { id: "cash",        label: "Cash",                  icon: "💵" },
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
