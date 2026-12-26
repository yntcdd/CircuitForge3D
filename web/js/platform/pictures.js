// The ready-made profile pictures (drawn by tools/draw_avatars.py) and the grid to pick one from.
import { h, avatar } from './ui.js';

const PICTURES = [
  ['Animals', [['lizard', 'Lizard'], ['fox', 'Fox'], ['panda', 'Panda'], ['owl', 'Owl'], ['cat', 'Cat'], ['penguin', 'Penguin'], ['frog', 'Frog'], ['octopus', 'Octopus']]],
  ['Scientists and inventors', [['einstein', 'Albert Einstein'], ['curie', 'Marie Curie'], ['tesla', 'Nikola Tesla'], ['lovelace', 'Ada Lovelace'], ['newton', 'Isaac Newton'], ['johnson', 'Katherine Johnson'], ['galileo', 'Galileo Galilei'], ['franklin', 'Benjamin Franklin']]],
];
const fileOf = id => `assets/avatars/${id}.svg`;

/** the picture to show for someone signed in: what they chose, or their Google picture until they have a profile */
export const pictureOf = (profile, user) => (profile ? profile.photoURL ?? '' : user?.photoURL ?? '');

/** the grid; onPick(photoURL) hears every choice, '' meaning just their initials */
export function picturePicker({ name, color, current = '', google = '' }, onPick) {
  const all = [];
  const option = (src, label, face, caption = label) => {
    const b = h('button', { type: 'button', class: 'pic', 'aria-pressed': String(src === current), onclick: () => {
      for (const o of all) o.setAttribute('aria-pressed', String(o === b));
      onPick(src);
    } }, face, h('span', {}, caption));
    all.push(b);
    return b;
  };
  const img = src => h('img', { class: 'avatar', src, alt: '', loading: 'lazy' });
  const letters = avatar(name, '', color);
  letters.removeAttribute('title');
  letters.setAttribute('aria-hidden', 'true');
  const group = (title, kids) => h('div', { class: 'pic-group', role: 'group', 'aria-label': title }, h('h3', {}, title), h('div', { class: 'pics' }, kids));
  // a picture that is neither ours nor from Google now was theirs before: keep it on offer
  const ours = PICTURES.flatMap(([, list]) => list.map(([id]) => fileOf(id)));
  const photos = [...new Set([google, ours.includes(current) ? '' : current])].filter(Boolean);
  return h('div', { class: 'pic-picker' },
    PICTURES.map(([title, list]) => group(title, list.map(([id, label]) => option(fileOf(id), label, img(fileOf(id)))))),
    group('Your own', [option('', 'Initials', letters), ...photos.map(src => option(src, 'Your photo', img(src)))]));
}
