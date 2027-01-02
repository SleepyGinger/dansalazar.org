import { PLATES } from './plates.js?v=6';

const SHOPPING_MAP = Object.freeze({
  'Bagels and cream cheese': ['Bagels','Cream cheese'],
  'Scrambled eggs': 'Eggs',
  'Scrambled eggs with cheese': ['Eggs','Cheese'],
  'Oatmeal': 'Oats',
});

const VALID_STATUSES = new Set(['yes', 'no', 'pause', 'maybe', 'unknown']);

const STATUS_PRIORITY = Object.freeze({
  no: 4,
  pause: 3,
  maybe: 2,
  yes: 1,
  unknown: 0,
});

const CUSTOM_DISH_PATTERN =
  /\b(?:soup|stew|pasta|noodles?|pizza|tacos?|burritos?|quesadillas?|sandwich(?:es)?|wraps?|burgers?|curry|bowl|salad|casserole|bake|oatmeal|pancakes?|waffles?|omelettes?|omelets?|risotto|lasagna|ramen|dumplings?|meatballs?|frittata|stir\s+fry|fried\s+rice|grilled\s+cheese|mac\s+and\s+cheese|pot\s+pie)\b/i;

export const RECIPES = Object.freeze([
  {
    id: 'toasted-bagels', category: 'breakfast',
    title: 'Bagels and cream cheese', minutes: 5,
    ingredients: ['Bagels and cream cheese'],
    method: 'Split the bagels and toast the cut sides until golden. Let them cool briefly and spread with cream cheese.'
  },
  {
    id: 'turkey-club', category: 'main',
    title: 'Turkey and avocado club sandwiches',
    minutes: 12,
    ingredients: ['Turkey','Bacon','Bread','Avocado'],
    method: 'Toast the bread and mash avocado onto one side. Layer sliced roast turkey and crisp cooked bacon on top, close the sandwiches and cut them into triangles.'
  },
  {
    id: 'tangerine-chicken', category: 'main',
    title: 'Tangerine chicken with crispy rice',
    minutes: 18,
    ingredients: ['Chicken','Tangerines','Rice'],
    method: 'Press cooked rice into an oiled skillet and leave it until a crust forms. In another pan, simmer fresh tangerine juice until it starts to thicken. Toss in sliced cooked chicken breast and a few tangerine segments, then spoon over the crisp rice.'
  },
  {
    id: 'lingcod-avocado-rolls', category: 'main',
    title: 'Lingcod and avocado hand rolls',
    minutes: 15,
    ingredients: ['Lingcod','Rice','Avocado','Seaweed'],
    method: 'Flake cooked lingcod into small pieces. Set out warm rice, thinly sliced avocado and sheets of seaweed. Spoon a little rice onto each sheet, top with fish and avocado and fold into a cone.'
  },
  {
    id: 'sausage-bean-skillet', category: 'main',
    title: 'Sausage and white bean skillet',
    minutes: 20,
    ingredients: ['Sausage','Beans','Broccoli'],
    method: 'Brown sliced cooked sausage and set aside. Steam small broccoli florets in the same pan with a splash of water. Add drained white beans, mash a few with the pan juices, then stir the sausage back in.'
  },
  {
    id: 'chicken-chili-bowls', category: 'main',
    title: 'Chicken chili with crisp toast strips',
    minutes: 15,
    ingredients: ['Chicken','Chili','Bread','Avocado'],
    method: 'Shred cooked chicken breast and simmer it in prepared chili with a splash of water. Toast bread and slice it into strips. Top each bowl with avocado and serve the strips for dipping.'
  },
  {
    id: 'bacon-bean-soup', category: 'main',
    title: 'Smoky bean soup with bacon croutons',
    minutes: 20,
    ingredients: ['Beans','Bacon','Bread'],
    method: 'Crisp chopped cooked bacon and diced bread together, then set aside. Add cooked beans to the pan with just enough water to cover. Simmer and mash half the beans to thicken the soup. Scatter the bacon and croutons on top.'
  },
  {
    id: 'chicken-rolls', category: 'main',
    title: 'Chicken and mango rice rolls',
    minutes: 15,
    ingredients: ['Chicken','Mango','Rice','Seaweed'],
    method: 'Cut mango and cooked chicken breast into slim strips. Spread warm rice thinly over each seaweed sheet, leaving an edge bare. Lay chicken and mango along one side, roll snugly and slice.'
  },
  {
    id: 'eggs-sausage', category: 'breakfast',
    title: 'Sausage and cheesy egg sandwiches',
    minutes: 12,
    ingredients: ['Sausage','Bread','Scrambled eggs with cheese'],
    method: 'Split cooked sausages lengthwise and brown the cut sides in a pan. Toast the bread, scramble eggs with cheese and stack the eggs and sausage between slices.'
  },
  {
    id: 'apple-bacon-toast', category: 'breakfast',
    title: 'Apple and bacon breakfast toast',
    minutes: 10,
    ingredients: ['Apple','Bacon','Bread'],
    method: 'Soften thin apple slices in a skillet with a splash of water. Toast the bread and layer the warm apple slices and crispy cooked bacon on top.'
  },
  {
    id: 'avocado-bean-dip', category: 'snacks',
    title: 'Avocado bean dip with toast fingers',
    minutes: 8,
    ingredients: ['Avocado','Beans','Bread'],
    method: 'Mash avocado with a few spoonfuls of cooked beans and a splash of water. Cut lightly toasted bread into fingers for scooping.'
  },
  {
    id: 'strawberry-dip', category: 'snacks',
    title: 'Apple slices with strawberry dip',
    minutes: 5,
    ingredients: ['Strawberries','Yogurt','Apple'],
    method: 'Crush ripe strawberries with a fork and swirl them through thick yogurt. Slice an apple and serve it alongside the dip.'
  },
  {
    id: 'mango-cups', category: 'snacks',
    title: 'Mango and tangerine fruit cups',
    minutes: 5,
    ingredients: ['Mango','Tangerines','Kiwi'],
    method: 'Dice mango and kiwi. Chop peeled tangerine segments, squeeze a little juice over the fruit and divide among small cups.'
  },
  {
    id: 'turkey-pear', category: 'snacks',
    title: 'Turkey and pear roll-ups',
    minutes: 5,
    ingredients: ['Turkey','Pear'],
    method: 'Slice a ripe pear into thin wedges. Fold a slice of roast turkey around each wedge and arrange on a plate.'
  },
  {
    id: 'cheesy-eggs-rice', category: 'main',
    title: 'Crispy rice bowls with cheesy eggs and avocado',
    minutes: 15,
    ingredients: ['Rice','Scrambled eggs with cheese','Avocado'],
    method: 'Press cooked rice into a lightly oiled skillet. Let the bottom crisp while you scramble eggs in a second pan and fold in grated cheese. Divide the rice among bowls, then top with the eggs and sliced avocado.'
  },
  {
    id: 'avocado-egg-toast', category: 'breakfast',
    title: 'Avocado and egg toast',
    minutes: 10,
    ingredients: ['Bread','Avocado','Scrambled eggs with cheese'],
    method: 'Mash avocado with a pinch of salt and spread it over toast. Scramble eggs with grated cheese and spoon them over the avocado. Cut each slice in half.'
  },
  {
    id: 'avocado-beans', category: 'main',
    title: 'Smashed beans and avocado on toast',
    minutes: 12,
    ingredients: ['Bread','Beans','Avocado'],
    method: 'Mash warm beans with a splash of water and salt. Spread them on hot toast and finish with thin avocado slices.'
  },
  {
    id: 'citrus-toast', category: 'breakfast',
    title: 'Avocado toast with tangerine salsa',
    minutes: 8,
    ingredients: ['Bread','Avocado','Tangerines'],
    method: 'Chop peeled tangerine segments and toss them with a little oil and pepper. Mash avocado onto warm toast and spoon the salsa over it just before serving.'
  },
  {
    id: 'orange-yogurt', category: 'snacks',
    title: 'Tangerine yogurt cups',
    minutes: 5,
    ingredients: ['Yogurt','Tangerines'],
    method: 'Stir a spoonful of freshly squeezed tangerine juice into thick yogurt. Layer it with chopped tangerine segments in small cups.'
  },
  {
    id: 'chili-avocado', category: 'main',
    title: 'Chili bowls with avocado mash',
    minutes: 12,
    ingredients: ['Chili','Avocado','Yogurt'],
    method: 'Heat prepared chili. Mash the avocado with a spoonful of plain yogurt and a pinch of salt. Serve the cool topping alongside each bowl.'
  },
  {
    id: 'chicken-avocado', category: 'main',
    title: 'Chicken and avocado sandwiches',
    minutes: 12,
    ingredients: ['Chicken','Avocado','Bread'],
    method: 'Slice cooked chicken breast and lightly toast the bread. Mash the avocado onto one slice, add the chicken and finish with a little salt and pepper.'
  },
  {
    id: 'apple-oats', category: 'breakfast',
    title: 'Apple and yogurt oats',
    minutes: 15,
    ingredients: ['Apple','Oatmeal','Yogurt'],
    method: 'Cook oats in water with grated apple until thick. Spoon into bowls and swirl in plain yogurt.'
  },
  {
    id: 'salmon-avocado', category: 'main',
    title: 'Salmon and avocado rice bowls',
    minutes: 15,
    ingredients: ['Salmon','Avocado','Rice'],
    method: 'Flake cooked salmon over hot rice. Add sliced avocado and season with pepper. Serve the toppings alongside the rice if you prefer.'
  },
  Object.freeze({
    id: 'golden-yogurt-toast', category: 'breakfast',
    title: 'Golden yogurt toast',
    minutes: 10,
    ingredients: Object.freeze(['Bread', 'Yogurt']),
    method:
      'Brush thick slices of bread with a little oil and toast in a skillet until golden on both sides. Spoon on thick plain yogurt, add a pinch of salt and slice into strips for dipping.',
  }),
  Object.freeze({
    id: 'skillet-rice-cakes-yogurt', category: 'snacks',
    title: 'Crispy rice cakes with yogurt dip',
    minutes: 15,
    ingredients: Object.freeze(['Rice', 'Yogurt']),
    method:
      'Press dampened cooked rice into compact flat patties seasoned with a pinch of salt. Sear the patties in an oiled skillet over medium high heat until both sides form a crunchy golden crust. Serve hot beside cool yogurt dusted with cracked pepper for dipping.',
  }),
  Object.freeze({
    id: 'bean-toast', category: 'main',
    title: 'Crispy bean toast',
    minutes: 10,
    ingredients: Object.freeze(['Bread','Beans']),
    method: 'Warm drained beans with a splash of water and mash half of them. Toast bread in a little oil, pile on the beans and finish with black pepper.',
  }),
  Object.freeze({
    id: 'chicken-toast', category: 'main',
    title: 'Chicken salad toast',
    minutes: 10,
    ingredients: Object.freeze(['Chicken','Bread','Yogurt']),
    method: 'Shred cooked chicken breast and fold in just enough plain yogurt to coat it. Season with pepper and pile onto thick slices of toast.',
  }),
  Object.freeze({
    id: 'egg-rice', category: 'main',
    title: 'Crispy egg fried rice',
    minutes: 12,
    ingredients: Object.freeze(['Scrambled eggs','Rice']),
    method: 'Press cooked rice into a thin layer in a hot oiled skillet. Let the bottom turn golden, then break it up and fold in scrambled eggs. Season to taste.',
  }),
  Object.freeze({
    id: 'sweet-strawberry-toast', category: 'breakfast',
    title: 'Strawberry yogurt toast',
    minutes: 6,
    ingredients: Object.freeze(['Bread','Strawberries','Yogurt']),
    method: 'Mash a few strawberries with a fork and stir them into thick plain yogurt. Spread over toast and top with thin slices of the remaining berries.',
  }),
  Object.freeze({
    id: 'seared-chicken-rice-bowl', category: 'main',
    title: 'Skillet chicken and rice',
    minutes: 10,
    ingredients: Object.freeze(['Chicken', 'Rice']),
    method:
      'Warm slices of cooked chicken breast in a lightly oiled skillet with salt and pepper until the edges turn lightly golden. Spoon the hot chicken over steaming cooked rice with a tiny splash of water from the pan to keep every bite juicy.',
  }),
  Object.freeze({
    id: 'chicken-broccoli-rice-bowl', category: 'main',
    title: 'Skillet chicken and broccoli rice bowl',
    minutes: 15,
    ingredients: Object.freeze(['Chicken', 'Broccoli', 'Rice']),
    method:
      'Steam broccoli florets in a covered skillet with a splash of water until bright green and tender, then drain. Add diced cooked chicken with oil, salt, and pepper and toss until lightly seared. Serve hot over cooked rice.',
  }),
  Object.freeze({
    id: 'chicken-mushroom-rice-skillet', category: 'main',
    title: 'Savory chicken and mushroom rice skillet',
    minutes: 18,
    ingredients: Object.freeze(['Chicken', 'Mushrooms', 'Rice']),
    method:
      'Brown sliced mushrooms in an oiled skillet until golden and tender. Fold in chopped cooked chicken and cooked rice, letting the pan sit briefly so the bottom gets lightly crisp. Season with salt and pepper and serve straight from the skillet.',
  }),
  Object.freeze({
    id: 'chicken-beans-rice-bowl', category: 'main',
    title: 'Hearty chicken and beans rice bowl',
    minutes: 12,
    ingredients: Object.freeze(['Chicken', 'Beans', 'Rice']),
    method:
      'Simmer drained beans and shredded cooked chicken in a skillet with a splash of water, oil, salt, and pepper until saucy and hot. Spoon the mixture over bowls of warm cooked rice so the grains soak up the savory juices.',
  }),
  Object.freeze({
    id: 'crispy-wings-broccoli-rice', category: 'main',
    title: 'Crispy chicken wings with broccoli and rice',
    minutes: 20,
    ingredients: Object.freeze(['Chicken wings', 'Broccoli', 'Rice']),
    method:
      'Coat cooked chicken wings lightly with oil, salt, and pepper and roast in a hot oven until the skin turns crisp. Steam broccoli florets in a covered pan with a splash of water until just tender. Plate the crisp wings beside warm cooked rice and broccoli.',
  }),
  Object.freeze({
    id: 'crispy-wings-yogurt-dip', category: 'main',
    title: 'Crispy chicken wings with cool yogurt dip',
    minutes: 18,
    ingredients: Object.freeze(['Chicken wings', 'Yogurt']),
    method:
      'Brush cooked chicken wings lightly with oil, season with salt and pepper, and crisp them in a hot oven or skillet. Stir a pinch of salt and black pepper into cold yogurt. Serve the hot wings right away with the cool dip alongside.',
  }),
  Object.freeze({
    id: 'warm-rice-and-beans', category: 'main',
    title: 'Creamy skillet rice and beans',
    minutes: 12,
    ingredients: Object.freeze(['Rice', 'Beans']),
    method:
      'Warm drained beans in an oiled saucepan with a splash of water, mashing a small spoonful so the liquid thickens. Stir in cooked rice with salt and cracked pepper until piping hot. Serve in warm bowls.',
  }),
  Object.freeze({
    id: 'chili-over-rice', category: 'main',
    title: 'Chili over rice',
    minutes: 10,
    ingredients: Object.freeze(['Chili', 'Rice']),
    method:
      'Heat prepared chili in a saucepan with a small splash of water if thick until bubbling. Scoop warm cooked rice into shallow bowls and ladle the hot chili generously over the center. Grind black pepper on top before serving.',
  }),
  Object.freeze({
    id: 'chili-yogurt-rice-bowl', category: 'main',
    title: 'Chili and yogurt rice bowl',
    minutes: 10,
    ingredients: Object.freeze(['Chili', 'Rice', 'Yogurt']),
    method:
      'Warm prepared chili on the stove until steaming while heating cooked rice. Layer rice and chili in wide bowls, then spoon a cool dollop of yogurt right on top. Serve immediately while the bowl is hot and the yogurt stays cool.',
  }),
  Object.freeze({
    id: 'chili-toasted-bread', category: 'main',
    title: 'Chili bowls with toasted bread dippers',
    minutes: 10,
    ingredients: Object.freeze(['Chili', 'Bread']),
    method:
      'Brush bread slices lightly with oil, toast until crisp, and slice into sturdy dipping strips. Simmer prepared chili until steaming hot and ladle into bowls. Serve with the crisp toast alongside for scooping.',
  }),
  Object.freeze({
    id: 'chili-crunchy-pretzels', category: 'main',
    title: 'Hot chili with crunchy pretzels',
    minutes: 8,
    ingredients: Object.freeze(['Chili', 'Pretzels']),
    method:
      'Warm prepared chili in a saucepan until bubbling hot and ladle into bowls. Crush a handful of pretzels over the top right before serving and keep extra whole pretzels on the side for dipping.',
  }),
  Object.freeze({
    id: 'crispy-salmon-broccoli-rice', category: 'main',
    title: 'Crispy pan seared salmon with broccoli and rice',
    minutes: 18,
    ingredients: Object.freeze(['Salmon', 'Broccoli', 'Rice']),
    method:
      'Pat salmon dry, season with salt and pepper, and sear in an oiled skillet until crisp outside and flaky inside. Steam broccoli florets in a splash of water until tender while the salmon rests. Serve the flaky salmon and broccoli over hot cooked rice.',
  }),
  Object.freeze({
    id: 'salmon-seaweed-rolls', category: 'main',
    title: 'Salmon seaweed hand rolls',
    minutes: 12,
    ingredients: Object.freeze(['Salmon', 'Rice', 'Seaweed']),
    method:
      'Flake cooked salmon with a pinch of salt and pepper alongside warm cooked rice. Lay a sheet of seaweed flat, add a small mound of rice and salmon along one edge, and fold into a loose hand roll. Eat right away while the seaweed stays crisp.',
  }),
  Object.freeze({
    id: 'crispy-fish-rice', category: 'main',
    title: 'Pan-fried fish with rice',
    minutes: 15,
    ingredients: Object.freeze(['Fish', 'Rice']),
    method:
      'Pat fish fillets completely dry and season both sides with salt and pepper. Sear in a hot oiled skillet until a crisp golden crust forms, then flip to finish cooking through. Serve hot over cooked rice.',
  }),
  Object.freeze({
    id: 'crispy-fish-broccoli', category: 'main',
    title: 'Crispy skillet fish and steamed broccoli',
    minutes: 15,
    ingredients: Object.freeze(['Fish', 'Broccoli']),
    method:
      'Steam broccoli florets in a covered pan with a splash of water and a pinch of salt, then keep warm. Pat fish fillets dry and pan-fry them in oil until golden brown and flaky. Plate the crisp fish right beside the tender broccoli with cracked pepper.',
  }),
  Object.freeze({
    id: 'lingcod-broccoli-rice', category: 'main',
    title: 'Pan seared lingcod with broccoli and rice',
    minutes: 18,
    ingredients: Object.freeze(['Lingcod', 'Broccoli', 'Rice']),
    method:
      'Season lingcod fillets patted dry with salt and pepper and sear in an oiled skillet until lightly browned and flaky. Steam broccoli florets quickly in a splash of boiling water until bright green. Serve the lingcod and broccoli alongside steaming cooked rice.',
  }),
  Object.freeze({
    id: 'lingcod-yogurt-toast', category: 'main',
    title: 'Crispy lingcod on toast with yogurt sauce',
    minutes: 16,
    ingredients: Object.freeze(['Lingcod', 'Bread', 'Yogurt']),
    method:
      'Sear seasoned lingcod fillets in an oiled skillet until crisp outside and opaque in the center while toasting thick slices of bread. Season cold yogurt with a pinch of salt and black pepper. Lay the hot fish over the toast and spoon cool yogurt on the side.',
  }),
  Object.freeze({
    id: 'turkey-mushroom-rice-bowl', category: 'main',
    title: 'Savory turkey and mushroom rice bowl',
    minutes: 15,
    ingredients: Object.freeze(['Turkey', 'Mushrooms', 'Rice']),
    method:
      'Cook sliced mushrooms in an oiled skillet with a pinch of salt until deeply browned. Toss in sliced cooked turkey for a minute to warm through and catch the savory pan juices. Pile over warm cooked rice with cracked pepper.',
  }),
  Object.freeze({
    id: 'turkey-broccoli-toast', category: 'main',
    title: 'Warm turkey and broccoli open faced toast',
    minutes: 14,
    ingredients: Object.freeze(['Turkey', 'Broccoli', 'Bread']),
    method:
      'Steam finely chopped broccoli in a splash of water until tender, then toss in the pan with oil, salt, pepper, and diced cooked turkey. Toast thick bread slices until crisp and sturdy. Spoon the warm turkey and broccoli generously onto each slice.',
  }),
  Object.freeze({
    id: 'turkey-apple-pretzel-plate', category: 'main',
    title: 'Turkey, apple and pretzel lunch plate',
    minutes: 5,
    ingredients: Object.freeze(['Turkey', 'Apple', 'Pretzels']),
    method:
      'Slice crisp apple into wedges and roll or fold chilled cooked turkey slices beside them. Add a generous handful of crunchy pretzels on the plate for an easy no cook lunch.',
  }),
  Object.freeze({
    id: 'sausage-mushroom-rice', category: 'main',
    title: 'Seared sausage and mushroom rice skillet',
    minutes: 16,
    ingredients: Object.freeze(['Sausage', 'Mushrooms', 'Rice']),
    method:
      'Brown sliced cooked sausage and mushrooms together in a lightly oiled skillet until deeply seared at the edges. Stir in cooked rice with a splash of water to lift the flavorful browned bits from the pan. Finish with black pepper and serve hot.',
  }),
  Object.freeze({
    id: 'sausage-beans-bread', category: 'main',
    title: 'Skillet sausage and beans with toasted bread',
    minutes: 15,
    ingredients: Object.freeze(['Sausage', 'Beans', 'Bread']),
    method:
      'Sear sliced cooked sausage in a skillet until browned, then stir in drained beans and a splash of water to simmer briefly with salt and pepper. Toast oiled bread slices until crisp. Serve the warm sausage and beans with toast for scooping.',
  }),
  Object.freeze({
    id: 'ham-broccoli-rice', category: 'main',
    title: 'Crisp ham and broccoli rice skillet',
    minutes: 14,
    ingredients: Object.freeze(['Ham', 'Broccoli', 'Rice']),
    method:
      'Sear diced cooked ham in a lightly oiled pan until crisp at the edges while steaming small broccoli florets in a splash of water. Toss the drained broccoli and cooked rice into the ham pan with black pepper until steaming hot. Serve immediately in warm bowls.',
  }),
  Object.freeze({
    id: 'ham-egg-toast', category: 'breakfast',
    title: 'Toasted ham and egg sandwiches',
    minutes: 10,
    ingredients: Object.freeze(['Ham', 'Scrambled eggs', 'Bread']),
    method:
      'Warm thin slices of cooked ham in a hot skillet until lightly browned while toasting bread slices. Layer soft scrambled eggs and seared ham between the crisp toast with a grind of pepper. Slice in half and serve warm.',
  }),
  Object.freeze({
    id: 'turkey-ham-egg-toast', category: 'breakfast',
    title: 'Griddled turkey ham and egg toast',
    minutes: 10,
    ingredients: Object.freeze(['Turkey ham', 'Scrambled eggs', 'Bread']),
    method:
      'Sear slices of turkey ham in an oiled skillet for a minute per side until lightly golden. Arrange the warm turkey ham and soft scrambled eggs over crisp toasted bread. Finish with cracked pepper and serve open faced.',
  }),
  Object.freeze({
    id: 'turkey-ham-rice-seaweed', category: 'main',
    title: 'Turkey ham and rice seaweed wraps',
    minutes: 10,
    ingredients: Object.freeze(['Turkey ham', 'Rice', 'Seaweed']),
    method:
      'Pan sear strips of turkey ham until lightly browned and keep cooked rice warm. Set crisp seaweed sheets on a plate, top each with a spoonful of rice and warm turkey ham, and fold into neat wraps. Eat right away while the seaweed stays crisp.',
  }),
  Object.freeze({
    id: 'bacon-mushroom-rice', category: 'main',
    title: 'Crisp bacon and mushroom rice skillet',
    minutes: 16,
    ingredients: Object.freeze(['Bacon', 'Mushrooms', 'Rice']),
    method:
      'Warm chopped cooked bacon in a skillet until crisp, then brown sliced mushrooms in the same pan until golden. Stir in cooked rice with black pepper and press it flat briefly so the bottom toasts. Spoon hot into bowls.',
  }),
  Object.freeze({
    id: 'bacon-egg-toast', category: 'breakfast',
    title: 'Crisp bacon and egg toast',
    minutes: 10,
    ingredients: Object.freeze(['Bacon', 'Scrambled eggs', 'Bread']),
    method:
      'Crisp cooked bacon strips in a dry skillet while toasting bread slices until golden. Mound warm scrambled eggs onto the hot toast and top with crumbled bacon. Season lightly with salt and pepper.',
  }),
  Object.freeze({
    id: 'classic-egg-toast', category: 'breakfast',
    title: 'Scrambled eggs on toast',
    minutes: 8,
    ingredients: Object.freeze(['Scrambled eggs', 'Bread']),
    method:
      'Toast slices of bread until golden and brush lightly with oil. Spoon warm scrambled eggs generously over each slice and season with salt and cracked pepper. Serve immediately while the toast is crisp.',
  }),
  Object.freeze({
    id: 'egg-seaweed-rice-bowl', category: 'main',
    title: 'Warm egg and seaweed rice bowl',
    minutes: 10,
    ingredients: Object.freeze(['Scrambled eggs', 'Rice', 'Seaweed']),
    method:
      'Scoop hot cooked rice into bowls and spoon soft warm scrambled eggs right on top. Tear crisp seaweed sheets over the eggs and finish with a pinch of salt and a tiny drizzle of oil. Toss lightly at the table before eating.',
  }),
  Object.freeze({
    id: 'mushroom-cottage-cheese-toast', category: 'breakfast',
    title: 'Savory mushroom and cottage cheese toast',
    minutes: 12,
    ingredients: Object.freeze(['Cottage cheese', 'Mushrooms', 'Bread']),
    method:
      'Sear sliced mushrooms in an oiled skillet with salt and pepper until deeply browned and tender. Spread cold cottage cheese thickly over crisp toasted bread. Pile the hot mushrooms over top for a rich warm and cool contrast.',
  }),
  Object.freeze({
    id: 'cottage-cheese-apple-pear-bowl', category: 'snacks',
    title: 'Cottage cheese, apple and pear bowl',
    minutes: 6,
    ingredients: Object.freeze(['Cottage cheese', 'Apple', 'Pear']),
    method:
      'Dice crisp apple and ripe pear into neat bite sized pieces. Spoon cold cottage cheese into bowls and top generously with the chopped fruit. Serve chilled right away.',
  }),
  Object.freeze({
    id: 'warm-apple-pear-yogurt-bowl', category: 'breakfast',
    title: 'Warm skillet apple and pear yogurt bowl',
    minutes: 10,
    ingredients: Object.freeze(['Apple', 'Pear', 'Yogurt']),
    method:
      'Cook thin slices of apple and pear in a skillet with a drop of oil and a splash of water until soft and lightly golden. Spoon the warm fruit right over bowls of cold yogurt. Serve while the fruit is still steaming.',
  }),
  Object.freeze({
    id: 'banana-yogurt-toast', category: 'breakfast',
    title: 'Banana yogurt toast',
    minutes: 7,
    ingredients: Object.freeze(['Bread', 'Bananas', 'Yogurt']),
    method:
      'Toast slices of bread until crisp and golden brown. Spread cold yogurt generously across each warm slice and shingle thin rounds of ripe banana over the top. Slice into squares or halves and serve right away.',
  }),
  Object.freeze({
    id: 'berry-yogurt-bowl', category: 'breakfast',
    title: 'Swirled berry yogurt bowl',
    minutes: 5,
    ingredients: Object.freeze(['Yogurt', 'Blueberries', 'Strawberries']),
    method:
      'Lightly mash a spoonful of strawberries and blueberries with a fork and swirl the juices through cold yogurt. Scatter the remaining sliced strawberries and mashed blueberries across the top. Serve chilled.',
  }),
  Object.freeze({
    id: 'cottage-cheese-blueberry-toast', category: 'breakfast',
    title: 'Blueberry cottage cheese toast',
    minutes: 7,
    ingredients: Object.freeze(['Bread', 'Cottage cheese', 'Blueberries']),
    method:
      'Toast bread slices until crisp and spread with a thick layer of cool cottage cheese. Warm blueberries briefly in a pan with a drop of water until a few burst, then spoon them over the toast. Serve immediately.',
  }),
  Object.freeze({
    id: 'mango-kiwi-strawberry-plate', category: 'snacks',
    title: 'Fresh mango, kiwi and strawberry plate',
    minutes: 6,
    ingredients: Object.freeze(['Mango', 'Kiwi', 'Strawberries']),
    method:
      'Peel and slice ripe mango and kiwi alongside halved fresh strawberries. Arrange the chilled fruit on a sharing plate for a bright simple pairing.',
  }),
]);

function singularizeWord(word) {
  if (word === 'avocados') return 'avocado';
  if (word === 'chilies' || word === 'chilis') return 'chili';
  if (word.length > 4 && word.endsWith('ies')) {
    return `${word.slice(0, -3)}y`;
  }
  if (word.length > 3 && /(?:ch|sh|x|z|o)es$/.test(word)) {
    return word.slice(0, -2);
  }
  if (word.length > 2 && word.endsWith('s') && !/(?:ss|us|is)$/.test(word)) {
    return word.slice(0, -1);
  }
  return word;
}

export function normalizeFoodName(value) {
  if (typeof value !== 'string') return '';
  const words = value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  return words.map(singularizeWord).join('');
}

const BASE_VOCABULARY_KEYS = new Set(RECIPES.flatMap(recipe => recipe.ingredients.map(normalizeFoodName)));

function cleanCopy(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\s*[:;]+\s*/g, ', ')
    .replace(/^,\s*|,\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeStatus(status) {
  if (typeof status !== 'string') return 'unknown';
  const normalized = status.trim().toLowerCase();
  return VALID_STATUSES.has(normalized) ? normalized : 'unknown';
}

function slugify(value) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'dish'
  );
}

function toDisplayTitle(name) {
  if (!name) return '';
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function buildFoodMap(foods, peopleCount) {
  const foodMap = new Map();
  if (!Array.isArray(foods)) return foodMap;

  for (const food of foods) {
    const key = normalizeFoodName(food?.name);
    if (!key) continue;

    const rawCells = Array.isArray(food.cells) ? food.cells : [];
    const blockedExtra =
      peopleCount === 0 &&
      rawCells.some((cell) => {
        const status = normalizeStatus(cell?.status);
        return status === 'no' || status === 'pause';
      });

    let entry = foodMap.get(key);
    if (!entry) {
      entry = {
        key,
        name: cleanCopy(food.name),
        starred: Boolean(food.starred),
        blockedExtra,
        cells: Array.from({ length: peopleCount }, () => ({
          status: 'unknown',
          notes: [],
        })),
      };
      foodMap.set(key, entry);
    } else {
      entry.starred = entry.starred || Boolean(food.starred);
      entry.blockedExtra = entry.blockedExtra || blockedExtra;
    }

    for (let i = 0; i < peopleCount; i += 1) {
      const rawCell = rawCells[i];
      const status = normalizeStatus(rawCell?.status);
      const target = entry.cells[i];

      if (STATUS_PRIORITY[status] > STATUS_PRIORITY[target.status]) {
        target.status = status;
      }

      const note = cleanCopy(rawCell?.note);
      if (note) {
        target.notes.push(note);
      }
    }
  }

  return foodMap;
}

function buildShoppingList(ingredients) {
  const shopping = [];
  const seen = new Set();

  for (const ingredient of ingredients) {
    const items = Object.hasOwn(SHOPPING_MAP, ingredient) ? SHOPPING_MAP[ingredient] : ingredient;
    for (const item of [items].flat()) {
      const key = normalizeFoodName(item);
      if (!seen.has(key)) {
        seen.add(key);
        shopping.push(item);
      }
    }
  }

  return shopping;
}

function evaluateRecipe(recipe, people, foodMap, isCustomSingle) {
  const matchedFoods = [];
  const missing = [];

  for (const ingredient of recipe.ingredients) {
    const food = foodMap.get(normalizeFoodName(ingredient));
    if (!food && recipe.plate) {
      missing.push(ingredient);
      continue;
    }
    if (!food || food.blockedExtra) return null;
    matchedFoods.push({ ingredient, food });
  }

  const dish = foodMap.get(normalizeFoodName(recipe.title));
  if (!isCustomSingle && dish && !matchedFoods.some(item => item.food === dish)) {
    matchedFoods.push({ingredient:recipe.title, food:dish});
  }

  let starredCount = 0;
  for (const { food } of matchedFoods) {
    if (food.starred) starredCount += 1;
  }

  let matches = 0;
  let uncertainCells = 0;
  let unknownCells = 0;
  const checks = [];
  const questions = [];
  const notes = [];
  const seenNotes = new Set();

  for (let i = 0; i < people.length; i += 1) {
    const personName = people[i];
    const checkItems = [];
    const seenCheckItems = new Set();
    let likesAll = !missing.length;

    for (const { ingredient, food } of matchedFoods) {
      const cell = food.cells[i] || { status: 'unknown', notes: [] };
      const { status } = cell;

      if (status === 'no' || status === 'pause') {
        return null;
      }

      if (status !== 'yes') {
        likesAll = false;
        uncertainCells += 1;
        if (status === 'unknown') unknownCells += 1;
        questions.push({personIndex:i, ingredient, status});
        const label = ingredient.toLowerCase();
        if (!seenCheckItems.has(label)) {
          seenCheckItems.add(label);
          checkItems.push(label);
        }
      }

      for (const note of cell.notes) {
        const dedupeKey = `${personName.toLowerCase()}\0${note.toLowerCase()}`;
        if (!seenNotes.has(dedupeKey)) {
          seenNotes.add(dedupeKey);
          notes.push(`${personName} · ${note}`);
        }
      }
    }

    if (likesAll) {
      matches += 1;
    } else if (checkItems.length > 0) {
      checks.push(`${personName} · ${checkItems.join(', ')}`);
    }
  }

  return {
    result: {
      id: recipe.id,
      plate: !!recipe.plate,
      latin: !!recipe.latin,
      missing,
      title: recipe.title,
      minutes: recipe.minutes,
      ingredients: [...recipe.ingredients],
      shopping: buildShoppingList(recipe.ingredients),
      method: recipe.method,
      matches,
      checks,
      questions,
      starred: starredCount > 0,
      category: recipe.category,
      notes,
    },
    matches,
    uncertainCells,
    unknownCells,
    starredCount,
    minutes: recipe.minutes,
    isCustomSingle,
  };
}

// Category is a property of a dish, never a preference on a raw ingredient.
const BREAKFAST_DISH = /\b(?:breakfast|oatmeal|porridge|overnight oats|pancakes?|waffles?|omelettes?|omelets?|frittatas?|french toast)\b/i;
const SNACK_DISH = /\b(?:snacks?|dips?|trail mix|fruit cups?|granola bars?|energy bites?|roll[- ]ups?)\b/i;

function buildCustomDishRecipes(foodMap) {
  const customRecipes = [];
  const usedIds = new Set(RECIPES.map((recipe) => recipe.id));

  for (const food of foodMap.values()) {
    if (BASE_VOCABULARY_KEYS.has(food.key)) continue;
    const category = BREAKFAST_DISH.test(food.name) ? 'breakfast' :
      SNACK_DISH.test(food.name) ? 'snacks' : 'main';
    if (!food.name || (category === 'main' && !CUSTOM_DISH_PATTERN.test(food.name))) continue;

    const baseId = `custom-${slugify(food.name)}`;
    let id = baseId;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(id);

    const title = toDisplayTitle(food.name);
    customRecipes.push({
      id,
      title,
      category,
      minutes: null,
      ingredients: [title],
      method: `This dish is on your food list. Add any ingredients you need to Groceries.`,
    });
  }

  return customRecipes;
}

// Everyone likes the base. Each person has at least one confirmed topping.
// Only show a split when it solves a real gap in the regular recipe list.
const MIX_AND_MATCH = [
  {
    id:'build-rice-bowls', title:'Chicken and bean rice bowls', category:'main', minutes:15,
    ingredients:['Rice','Chicken','Beans'],
    method:'Warm the rice. In a skillet, brown slices of cooked chicken breast on one side and warm drained beans on the other. Serve them separately so each person can pick a topping.'
  },
  {
    id:'build-toast', title:'Eggs or beans on toast', category:'main', minutes:12,
    ingredients:['Bread','Scrambled eggs','Beans'],
    method:'Toast thick slices of bread. Warm beans in a small pan and mash a few to thicken the sauce. Scramble eggs in a skillet and let everyone top their own toast.'
  },
  {
    id:'build-yogurt', title:'Mango and strawberry yogurt bar', category:'snacks', minutes:5,
    ingredients:['Yogurt','Mango','Strawberries'],
    method:'Spoon plain yogurt into bowls. Mash ripe mango and strawberries in two separate dishes and let each person choose a swirl.'
  }
];

function buildPlates(recipe, people, foodMap) {
  const foods = recipe.ingredients.map(name => foodMap.get(normalizeFoodName(name)));
  const blocked = cell => ['no','pause'].includes(cell.status);
  if (!people.length || foods.some(food => !food || food.cells.some(blocked))) return null;
  const dish = foodMap.get(normalizeFoodName(recipe.title));
  if (dish && dish.cells.some(cell => cell.status !== 'yes')) return null;
  const [base,...choices] = foods;
  if (base.cells.some(c => c.status !== 'yes')) return null;
  if (choices.some(f => f.cells.every(c => c.status === 'yes'))) return null;
  const servings = choices.map(() => []);
  const notes = new Set();
  const either = [];
  for (let i=0; i<people.length; i++) {
    const accepts = choices.map(f => f.cells[i].status === 'yes');
    if (!accepts.some(Boolean)) return null;
    if (accepts.every(Boolean)) either.push(people[i]);
    else servings[accepts.indexOf(true)].push(people[i]);
    for (const food of foods) {
      if (food.cells[i].status !== 'yes') continue;
      for (const note of food.cells[i].notes) notes.add(people[i] + ' · ' + note);
    }
  }
  const serving = servings.map((names,i) => recipe.ingredients[i+1] + ' for ' + names.join(' & '));
  if (either.length) serving.push('Either for ' + either.join(' & '));
  const starredCount = foods.filter(f => f.starred).length;
  return {
    result:{...recipe,serving,shopping:buildShoppingList(recipe.ingredients),matches:people.length,
      starred:starredCount > 0,checks:[],questions:[],notes:[...notes]},
    matches:people.length,uncertainCells:0,unknownCells:0,starredCount,minutes:recipe.minutes,isCustomSingle:false
  };
}

// Lead with substantial mains before smaller plates of equal family fit.
const FAVOR_MAINS = new Set([
  'cheesy-eggs-rice','chili-over-rice','seared-chicken-rice-bowl','tangerine-chicken',
  'turkey-club','salmon-avocado','lingcod-avocado-rolls','bacon-bean-soup',
  'chicken-beans-rice-bowl','sausage-bean-skillet','chicken-broccoli-rice-bowl'
]);
const CATEGORY_ORDER = {main:0,breakfast:1,snacks:2};

export function mealIdeas(data) {
  if (!data || typeof data !== 'object') return [];

  const people = Array.isArray(data.people)
    ? data.people.map((name, index) => cleanCopy(name) || `Person ${index + 1}`)
    : [];

  const foodMap = buildFoodMap(data.foods, people.length);
  if (!people.length) return [];

  const ranked = [];
  const knownTitles = new Set([...RECIPES, ...MIX_AND_MATCH, ...PLATES].map(r => normalizeFoodName(r.title)));
  for (const recipe of MIX_AND_MATCH) {
    const evaluated = buildPlates(recipe, people, foodMap);
    if (evaluated) ranked.push(evaluated);
  }

  for (const recipe of RECIPES) {
    const evaluated = evaluateRecipe(recipe, people, foodMap, false);
    if (evaluated?.matches > 0) ranked.push(evaluated);
  }

  for (const customRecipe of buildCustomDishRecipes(foodMap)) {
    if (knownTitles.has(normalizeFoodName(customRecipe.title))) continue;
    const evaluated = evaluateRecipe(customRecipe, people, foodMap, true);
    if (evaluated && evaluated.matches > 0) {
      ranked.push(evaluated);
    }
  }

  ranked.sort((a, b) => {
    if (a.result.category !== b.result.category) {
      return CATEGORY_ORDER[a.result.category] - CATEGORY_ORDER[b.result.category];
    }
    if (b.matches !== a.matches) return b.matches - a.matches;
    if (a.isCustomSingle !== b.isCustomSingle) {
      return Number(a.isCustomSingle) - Number(b.isCustomSingle);
    }
    if (a.uncertainCells !== b.uncertainCells) {
      return a.uncertainCells - b.uncertainCells;
    }
    if (b.starredCount !== a.starredCount) {
      return b.starredCount - a.starredCount;
    }
    if (!!a.result.serving !== !!b.result.serving) {
      return Number(!!a.result.serving) - Number(!!b.result.serving);
    }
    const priority = Number(FAVOR_MAINS.has(b.result.id)) - Number(FAVOR_MAINS.has(a.result.id));
    if (priority) return priority;
    if (a.minutes !== b.minutes) return a.minutes - b.minutes;
    if (a.unknownCells !== b.unknownCells) {
      return a.unknownCells - b.unknownCells;
    }
    return a.result.id.localeCompare(b.result.id);
  });

  // Vary the main ingredient among equally good matches.
  const distinct = [], repeats = [], used = new Set();
  for (const entry of ranked) {
    const main = entry.result.ingredients.find(i => !['Rice','Bread','Yogurt'].includes(i));
    const key = entry.result.category + '/' + entry.matches + '/' + main;
    if (main && used.has(key)) repeats.push(entry.result);
    else distinct.push(entry.result);
    used.add(key);
  }
  const familiar = distinct.concat(repeats).sort((a,b) => b.matches - a.matches);
  // Alternate new plates with familiar suggestions. A missing rating is never
  // a vote, and an explicit no or pause still removes the suggestion.
  const plates = PLATES.map(recipe => evaluateRecipe({...recipe,plate:true},people,foodMap,false))
    .filter(Boolean).map(entry => entry.result);
  const mains = familiar.filter(idea => idea.category === 'main');
  const mixed = [];
  for (let i=0; i<Math.max(plates.length,mains.length); i++) {
    if (plates[i]) mixed.push(plates[i]);
    if (mains[i]) mixed.push(mains[i]);
  }
  return mixed.concat(familiar.filter(idea => idea.category !== 'main'));
}
