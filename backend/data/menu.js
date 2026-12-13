export const categories = [
  { id: "starters", label: "Starters" },
  { id: "mains", label: "Main Course" },
  { id: "italian", label: "Italian" },
  { id: "indian", label: "Indian" },
  { id: "desserts", label: "Desserts" },
  { id: "beverages", label: "Beverages" },
];

export const menuItems = [
  {
    slug: "classic-bruschetta",
    name: "Classic Bruschetta",
    price: 199,
    category: "starters",
    image: "/images/bruschetta.jpg",
    alt: "Toasted bread topped with tomatoes, olives, and herbs on a wooden board",
    summary: "Grilled country bread, ripe tomato, olive, and torn herbs.",
    description:
      "Thick slices of grilled bread are rubbed with garlic and topped with marinated tomatoes, black olive, and a handful of soft herbs. A bright starter meant to be shared at the beginning of the meal.",
    badge: "Popular",
    notes: ["Vegetarian"],
  },
  {
    slug: "gourmet-garden-salad",
    name: "Gourmet Garden Salad",
    price: 249,
    category: "starters",
    image: "/images/salad.jpg",
    alt: "A composed bowl of fresh greens, grains, and vegetables",
    summary: "Leaves, citrus, and shaved cheese with a light herb dressing.",
    description:
      "A cool garden plate of mixed leaves, seasonal vegetables, and a citrus dressing. It is finished with shaved cheese and herbs just before it leaves the pass.",
    badge: "",
    notes: ["Vegetarian"],
  },
  {
    slug: "citrus-prawns",
    name: "Citrus Prawns",
    price: 329,
    category: "starters",
    image: "/images/shrimp.jpg",
    alt: "Four cooked prawns on a white plate with lemon and lettuce",
    summary: "Simply dressed prawns, lemon, and a crisp lettuce leaf.",
    description:
      "Chilled prawns are plated with lemon and a little lettuce so the sweetness of the shellfish stays in front. A clean opening course.",
    badge: "",
    notes: ["Shellfish"],
  },
  {
    slug: "grilled-chicken-steak",
    name: "Grilled Chicken Steak",
    price: 549,
    category: "mains",
    image: "/images/chicken.jpg",
    alt: "Grilled chicken with a deeply seared surface",
    summary: "Chicken grilled over high heat, with pan juices and herbs.",
    description:
      "A thick cut of chicken is seasoned simply, grilled until the surface is deep gold, and rested in its own juices. It is served with a small herb salad.",
    badge: "",
    notes: ["Contains meat"],
  },
  {
    slug: "fire-grilled-ribeye",
    name: "Fire-Grilled Ribeye",
    price: 649,
    category: "mains",
    image: "/images/signature-steak.jpg",
    alt: "A sliced grilled steak with herbs on a dark plate",
    summary: "Charcoal-seared ribeye, roasted garlic, and a glossy jus.",
    description:
      "The evening’s steak is seared over a hot fire, basted, and rested so the centre stays juicy. Roasted garlic and a reduced jus finish the plate. This is the dish the kitchen puts forward as its signature.",
    badge: "Chef's Special",
    notes: ["Contains meat"],
  },
  {
    slug: "premium-seafood-platter",
    name: "Premium Seafood Platter",
    price: 699,
    category: "mains",
    image: "/images/seafood.jpg",
    alt: "Seared salmon with vegetables on a matte black plate",
    summary: "A composed seafood plate of seared salmon, citrus, and vegetables.",
    description:
      "A seared salmon fillet, garden vegetables, and a bright citrus note make this a generous centrepiece for the table.",
    badge: "Popular",
    notes: ["Fish"],
  },
  {
    slug: "signature-veg-burger",
    name: "Signature Veg Burger",
    price: 229,
    category: "mains",
    image: "/images/burger.jpg",
    alt: "A vegetable burger with avocado, tomato, and greens on a wooden board",
    summary: "A grain-and-vegetable patty, tomato, avocado, and soft greens.",
    description:
      "A house vegetable patty is stacked with tomato, avocado, and peppery leaves in a toasted bun. It is the more relaxed plate on the menu, still plated with care.",
    badge: "",
    notes: ["Vegetarian"],
  },
  {
    slug: "creamy-alfredo-pasta",
    name: "Creamy Alfredo Pasta",
    price: 349,
    category: "italian",
    image: "/images/pasta.jpg",
    alt: "A bowl of fettuccine in a creamy sauce with herbs",
    summary: "Fresh pasta folded through a silky parmesan cream.",
    description:
      "Long pasta is tossed in a warm parmesan cream until the sauce clings to every strand. Black pepper and herbs are added at the table side of the pass.",
    badge: "Popular",
    notes: ["Vegetarian"],
  },
  {
    slug: "margherita-pizza",
    name: "Margherita Pizza",
    price: 299,
    category: "italian",
    image: "/images/pizza.jpg",
    alt: "A wood-fired margherita pizza with basil and a blistered crust",
    summary: "Wood-fired crust, tomato, mozzarella, and basil.",
    description:
      "A classic margherita from a hot oven: a blistered rim, bright tomato, melted mozzarella, and basil. It is cut for the centre of the table.",
    badge: "",
    notes: ["Vegetarian"],
  },
  {
    slug: "parmesan-herb-risotto",
    name: "Parmesan Herb Risotto",
    price: 429,
    category: "italian",
    image: "/images/risotto.jpg",
    alt: "Creamy risotto in a wide white bowl with herbs and shaved cheese",
    summary: "Stirred rice, parmesan, and soft herbs.",
    description:
      "Carnaroli rice is stirred with stock until it is supple, then finished with parmesan and a ribbon of herbs. A quiet, luxurious bowl.",
    badge: "",
    notes: ["Vegetarian"],
  },
  {
    slug: "paneer-tikka",
    name: "Paneer Tikka",
    price: 279,
    category: "indian",
    image: "/images/paneer.jpg",
    alt: "Paneer cubes in a spiced tomato gravy with rice and flatbread",
    summary: "Marinated paneer served in a warm tomato-butter gravy.",
    description:
      "Paneer is marinated with spice and served in a gently reduced tomato-butter gravy, with rice and bread on the side.",
    badge: "Popular",
    notes: ["Vegetarian"],
  },
  {
    slug: "charred-chicken-tikka",
    name: "Charred Chicken Tikka",
    price: 349,
    category: "indian",
    image: "/images/tikka.jpg",
    alt: "Skewers of spiced chicken cooking over a charcoal grill",
    summary: "Yoghurt-marinated chicken, charred over coals.",
    description:
      "Chicken is marinated in yoghurt and spice, then grilled until the edges catch. It is served with onion, lime, and a cool herb chutney.",
    badge: "",
    notes: ["Contains meat"],
  },
  {
    slug: "dum-biryani",
    name: "Dum Biryani",
    price: 449,
    category: "indian",
    image: "/images/biryani.jpg",
    alt: "A pot of spiced rice biryani with herbs",
    summary: "Slow-cooked rice, spice, and a sealed-pot aroma.",
    description:
      "Rice and a spiced preparation are sealed and cooked until the grains stay separate and fragrant. Served with a small salad and raita.",
    badge: "",
    notes: [],
  },
  {
    slug: "market-vegetable-curry",
    name: "Market Vegetable Curry",
    price: 269,
    category: "indian",
    image: "/images/indian.jpg",
    alt: "Two bowls of vegetable curry with rice, herbs, and a drink",
    summary: "Seasonal vegetables in a coconut-tomato gravy.",
    description:
      "The vegetable curry changes with the market. Cauliflower, peas, and other seasonal pieces are simmered in a coconut-tomato gravy and served with rice.",
    badge: "",
    notes: ["Vegetarian"],
  },
  {
    slug: "chocolate-lava-cake",
    name: "Chocolate Lava Cake",
    price: 199,
    category: "desserts",
    image: "/images/dessert.jpg",
    alt: "Dark chocolate cake with warm chocolate sauce poured over the top",
    summary: "Warm chocolate cake with a pouring dark chocolate sauce.",
    description:
      "A dense chocolate cake is served warm, with dark chocolate sauce poured just before it reaches the table.",
    badge: "Chef's Special",
    notes: ["Vegetarian"],
  },
  {
    slug: "fresh-seasonal-dessert",
    name: "Fresh Seasonal Dessert",
    price: 249,
    category: "desserts",
    image: "/images/fruit.jpg",
    alt: "A seasonal fruit dessert",
    summary: "Fruit at its peak, lightly sweetened and simply plated.",
    description:
      "The pastry section sets a lighter dessert around whatever fruit is best that week — chilled, lightly sweetened, and finished with a soft cream.",
    badge: "",
    notes: ["Vegetarian"],
  },
  {
    slug: "vanilla-creme-brulee",
    name: "Vanilla Crème Brûlée",
    price: 229,
    category: "desserts",
    image: "/images/brulee.jpg",
    alt: "A vanilla custard dessert with a caramelised sugar top",
    summary: "Chilled vanilla custard under a sheet of caramelised sugar.",
    description:
      "A classic vanilla custard with a thin, crackling sugar lid. It is burned to order so the contrast stays sharp.",
    badge: "",
    notes: ["Vegetarian"],
  },
  {
    slug: "lumiere-citrus-spritz",
    name: "Lumière Citrus Spritz",
    price: 189,
    category: "beverages",
    image: "/images/cocktail.jpg",
    alt: "A sparkling citrus drink with lime, mint, and ice in a short glass",
    summary: "A non-alcoholic sparkling citrus cooler with mint and lime.",
    description:
      "A refreshing blend of citrus, mint, a touch of sweetness, and sparkling water over ice.",
    badge: "Popular",
    notes: ["Non-alcoholic"],
  },
  {
    slug: "filter-coffee",
    name: "Single-Origin Filter Coffee",
    price: 149,
    category: "beverages",
    image: "/images/coffee.jpg",
    alt: "A cup of filter coffee on a wooden table",
    summary: "A slow filter coffee, served after dessert.",
    description:
      "A small-batch filter coffee brewed for the end of the meal. Milk is offered on the side.",
    badge: "",
    notes: ["Non-alcoholic"],
  },
];

export const chefsSpecialSlug = "fire-grilled-ribeye";

export function getCategory(id) {
  return categories.find((category) => category.id === id);
}

export function getMenuItem(slug) {
  return menuItems.find((item) => item.slug === slug);
}

export function getItemsByCategory(id) {
  return menuItems.filter((item) => item.category === id);
}

export function getRelatedItems(slug, limit = 3) {
  const current = getMenuItem(slug);
  if (!current) return [];
  return menuItems
    .filter((item) => item.category === current.category && item.slug !== slug)
    .slice(0, limit);
}
