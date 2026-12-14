/**
 * Prompt ideas for the recorder. Curated to be family-friendly, 2–6 words, fun
 * to say, and recognisable when reversed: strong consonants, varied vowels,
 * everyday idioms and silly images. Original phrasing or common idioms only —
 * no song lyrics, brand slogans, or quotes from films/books.
 */
export const PHRASES: readonly string[] = [
  // Silly images
  'banana pancakes',
  'I love purple socks',
  'my cat plays piano',
  'pickles for breakfast',
  'turtles love tacos',
  'dancing in my pajamas',
  'a penguin in a tuxedo',
  'the frog wants a hug',
  'broccoli is my best friend',
  'I lost my left shoe',
  'grandpa does karate',
  'big hairy spider',
  'a duck in a top hat',
  'sneaky ninja kitten',
  'octopus on a bicycle',
  'the toaster is haunted',
  'my hamster is a genius',
  'gravy on everything',
  'a dragon ate my sandwich',
  'fuzzy pink slippers',
  'pirates love parrots',
  'a sloth on roller skates',
  'tiny teapot tantrum',
  'bouncing kangaroo',
  'I am a potato',
  'call me captain',
  'grumpy old goat',
  'the wizard lost his hat',
  'my nose is itchy',
  'a giraffe with a scarf',
  'dinosaur dance party',
  'giant purple dinosaur',
  'the robot is dancing',
  'tickle the monster',
  'squeaky rubber duck',
  'my socks are soggy',
  'a llama in pajamas',
  'the goldfish is plotting',
  'wobbly jelly tower',
  'zebra stripes forever',
  'abracadabra kazoo',
  'backwards is hard',
  'the cactus needs a hug',
  'robot vacuum rodeo',
  'banana phone call',

  // Food
  'spaghetti and meatballs',
  'jumping jelly beans',
  'cookies and milk',
  'crunchy peanut butter',
  'chocolate chip cookies',
  'flapjacks with syrup',
  'hot buttered toast',
  'pizza for dinner',
  'pass the ketchup please',
  'bubble gum bubbles',
  'blueberry muffin',
  'hot dog with mustard',
  'cucumber sandwiches',
  'popcorn party',
  'apple pie and ice cream',
  'mashed potatoes and gravy',
  'fishy fish sticks',
  'sizzling bacon',
  'toasted marshmallows',
  'waffles with whipped cream',
  'fried egg sandwich',
  'salt and pepper',
  'peanut butter and jelly',
  'spinach smoothie',
  'nobody likes soggy cereal',
  'lemonade stand',

  // Everyday
  'the dog ate my homework',
  'happy birthday grandma',
  'where are my keys',
  'the bus is late again',
  "don't forget your umbrella",
  'clean your room',
  'are we there yet',
  "what's for dinner",
  'I need a snack',
  'wash your hands',
  'time for a nap',
  'meet me at the zoo',
  'wiggle your toes',
  'jump on the trampoline',
  'the baby is giggling',
  'the floor is lava',
  'rock paper scissors',
  'peekaboo I see you',
  'see you later alligator',
  'bless you',
  'thunder and lightning',

  // Idioms
  'raining cats and dogs',
  'piece of cake',
  'break a leg',
  'spill the beans',
  'hold your horses',
  'cat out of the bag',
  'under the weather',
  'once in a blue moon',
  'cool as a cucumber',
  'busy as a bee',
  "don't poke the bear",
  'monkey business',
  'elephants never forget',
  'the early bird gets the worm',
  'better late than never',
  'practice makes perfect',
  'two peas in a pod',
  'the ball is in your court',
  'go bananas',
  'a bull in a china shop',
  'when pigs fly',
  'over the moon',
  'cat got your tongue',
  'sleeping like a baby',
  'easy peasy lemon squeezy',
  'hocus pocus',
  'the moon is made of cheese',
];

export const MIN_WORDS = 2;
export const MAX_WORDS = 6;

export function wordCount(phrase: string): number {
  return phrase.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * A random phrase not in `exclude` (pass recently shown ones to avoid immediate
 * repeats). If everything is excluded, falls back to the full list but still
 * avoids the most recently excluded phrase when possible.
 */
export function getRandomPhrase(
  exclude: readonly string[] = [],
  random: () => number = Math.random,
): string {
  const skip = new Set(exclude);
  let pool = PHRASES.filter((p) => !skip.has(p));
  if (pool.length === 0) {
    const last = exclude[exclude.length - 1];
    pool = PHRASES.filter((p) => p !== last);
    if (pool.length === 0) pool = [...PHRASES];
  }
  const i = Math.min(pool.length - 1, Math.floor(random() * pool.length));
  return pool[i];
}
