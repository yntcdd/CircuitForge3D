// Made-up names like CoolLizard, so nobody has to think of one or show their real name.
const FIRST = ['Amber', 'Brave', 'Breezy', 'Bright', 'Bouncy', 'Calm', 'Cheerful', 'Clever', 'Cool', 'Copper', 'Cosmic', 'Cozy', 'Curious', 'Daring', 'Dazzling', 'Electric', 'Epic', 'Fearless', 'Fizzy', 'Friendly', 'Gentle', 'Glowing', 'Golden', 'Happy', 'Humming', 'Jolly', 'Lucky', 'Lunar', 'Magnetic', 'Mellow', 'Mighty', 'Neon', 'Nimble', 'Patient', 'Plucky', 'Quick', 'Quiet', 'Silver', 'Snappy', 'Solar', 'Sparky', 'Speedy', 'Starry', 'Sunny', 'Swift', 'Turbo', 'Witty', 'Zippy'];
const SECOND = ['Alpaca', 'Axolotl', 'Badger', 'Bison', 'Capybara', 'Cheetah', 'Comet', 'Coyote', 'Dolphin', 'Dragon', 'Falcon', 'Ferret', 'Finch', 'Firefly', 'Fox', 'Gecko', 'Hedgehog', 'Heron', 'Ibex', 'Jaguar', 'Kestrel', 'Koala', 'Lemur', 'Lizard', 'Llama', 'Lynx', 'Mantis', 'Meerkat', 'Narwhal', 'Newt', 'Ocelot', 'Octopus', 'Otter', 'Owl', 'Panda', 'Penguin', 'Puffin', 'Quokka', 'Raccoon', 'Raven', 'Robot', 'Salamander', 'Seal', 'Sparrow', 'Tiger', 'Toucan', 'Turtle', 'Wombat'];

/** the same id always gets the same name, so a guest keeps theirs from one visit to the next */
export function nameFor(id) {
  const n = [...String(id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return FIRST[n % FIRST.length] + SECOND[Math.floor(n / FIRST.length) % SECOND.length];
}
export function randomName() {
  const [a, b] = crypto.getRandomValues(new Uint32Array(2));
  return FIRST[a % FIRST.length] + SECOND[b % SECOND.length];
}
