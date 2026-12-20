// The 5 floors of the tower. Gracie can change these!
//   name:   what the floor is called
//   wall / floor: colors
//   hidden: how many squishies hide on this floor
//   spots:  the things you can search. x and y are where they go (0-100),
//           size makes it bigger (1 is normal), label is read out by screen readers.

export const NEEDOH_COLORS = [
  ['#ffc9de', '#e64980'], // pink
  ['#a5d8ff', '#1c7ed6'], // blue
  ['#b2f2bb', '#2f9e44'], // green
  ['#d0bfff', '#7048e8'], // purple
  ['#ffec99', '#f59f00'], // yellow
  ['#ffd8a8', '#e8590c'], // orange
];

export const FLOORS = [
  {
    name: 'Cozy Living Room',
    wall: 'linear-gradient(#8c2f39, #6a1f2a)', floor: '#7a4a2b',
    hidden: 3,
    spots: [
      { emoji: '🎄', x: 14, y: 58, size: 1.8, label: 'Christmas tree' },
      { emoji: '🎁', x: 30, y: 84, label: 'present' },
      { emoji: '🧦', x: 42, y: 32, label: 'red stocking' },
      { emoji: '🧦', x: 56, y: 32, label: 'other stocking' },
      { emoji: '🕯️', x: 49, y: 58, size: 0.8, label: 'candle' },
      { emoji: '🛋️', x: 74, y: 70, size: 1.5, label: 'couch' },
      { emoji: '🧸', x: 56, y: 85, label: 'teddy bear' },
      { emoji: '🎀', x: 86, y: 36, label: 'bow' },
      { emoji: '🎁', x: 90, y: 86, size: 0.9, label: 'little present' },
    ],
  },
  {
    name: 'Gingerbread Kitchen',
    wall: 'linear-gradient(#2f7d64, #1e5a47)', floor: '#c9a27a',
    hidden: 4,
    spots: [
      { emoji: '🍪', x: 30, y: 38, label: 'cookies' },
      { emoji: '🫖', x: 45, y: 40, label: 'teapot' },
      { emoji: '🧁', x: 60, y: 42, label: 'cupcake' },
      { emoji: '🥧', x: 75, y: 44, label: 'pie' },
      { emoji: '🍫', x: 90, y: 40, label: 'chocolate' },
      { emoji: '🥣', x: 14, y: 80, label: 'mixing bowl' },
      { emoji: '🍬', x: 36, y: 84, label: 'candy' },
      { emoji: '🍭', x: 58, y: 80, label: 'lollipop' },
      { emoji: '🫙', x: 82, y: 80, label: 'cookie jar' },
    ],
  },
  {
    name: "Santa's Toy Workshop",
    wall: 'linear-gradient(#3d4f9a, #2a3870)', floor: '#9c6b3c',
    hidden: 4,
    spots: [
      { emoji: '🥁', x: 30, y: 40, label: 'drum' },
      { emoji: '🪀', x: 48, y: 36, label: 'yo-yo' },
      { emoji: '🎈', x: 68, y: 30, label: 'balloon' },
      { emoji: '🪁', x: 88, y: 32, label: 'kite' },
      { emoji: '🧸', x: 12, y: 78, label: 'teddy bear' },
      { emoji: '🚂', x: 32, y: 84, size: 1.3, label: 'toy train' },
      { emoji: '🧩', x: 54, y: 80, label: 'puzzle' },
      { emoji: '🪆', x: 72, y: 78, label: 'nesting doll' },
      { emoji: '🎲', x: 90, y: 84, size: 0.9, label: 'dice' },
    ],
  },
  {
    name: 'Snowy Balcony',
    wall: 'linear-gradient(#10264f, #2b5c94)', floor: '#e7f5ff',
    hidden: 5,
    spots: [
      { emoji: '🧤', x: 32, y: 44, label: 'mittens' },
      { emoji: '🧣', x: 48, y: 30, label: 'scarf' },
      { emoji: '🔔', x: 70, y: 26, label: 'bell' },
      { emoji: '🏮', x: 88, y: 32, label: 'lantern' },
      { emoji: '⛄', x: 16, y: 70, size: 1.6, label: 'snowman' },
      { emoji: '🛷', x: 38, y: 84, size: 1.2, label: 'sled' },
      { emoji: '🌲', x: 58, y: 62, size: 1.6, label: 'pine tree' },
      { emoji: '🦌', x: 80, y: 68, size: 1.4, label: 'reindeer' },
      { emoji: '🪵', x: 92, y: 88, size: 0.9, label: 'firewood' },
    ],
  },
  {
    name: 'Top of the Tower',
    wall: 'linear-gradient(#5f2c8a, #3b1a5c)', floor: '#d4a017',
    hidden: 6,
    spots: [
      { emoji: '⭐', x: 50, y: 24, size: 1.4, label: 'big star' },
      { emoji: '🔔', x: 28, y: 36, label: 'left bell' },
      { emoji: '🔔', x: 72, y: 36, label: 'right bell' },
      { emoji: '🍬', x: 88, y: 50, size: 0.9, label: 'candy' },
      { emoji: '🎄', x: 50, y: 64, size: 1.7, label: 'golden tree' },
      { emoji: '🎁', x: 14, y: 80, label: 'present' },
      { emoji: '🎁', x: 30, y: 72, size: 0.8, label: 'little present' },
      { emoji: '🎀', x: 70, y: 80, label: 'bow' },
      { emoji: '🎺', x: 88, y: 82, label: 'trumpet' },
    ],
  },
];
