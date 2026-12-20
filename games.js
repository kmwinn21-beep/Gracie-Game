// Every game in the arcade is listed here.
// To add a game: make a new folder in games/ and add an entry below.
// "owner" says whose games list it shows up in (one of the PEOPLE ids).

export const PEOPLE = [
  { id: 'gracie', name: "Gracie's Games", emoji: '💖', color: '#ff5fa2' },
  { id: 'isabel', name: "Isabel's Games", emoji: '🌈', color: '#4dabf7' },
  { id: 'ellie', name: "Ellie's Games", emoji: '⭐', color: '#51cf66' },
];

export const GAMES = [
  {
    owner: 'isabel',
    folder: 'christmas-town',
    title: 'Christmas Town Builder',
    emoji: '🏘️',
    description: 'Build a snowy Christmas town! Drag in houses and shops, paint roads and lakes, add lights and animals, or build your own.',
  },
  {
    owner: 'gracie',
    folder: 'squishy-unboxing',
    title: 'Squishy Unboxing',
    emoji: '🎁',
    description: 'Take turns opening Needoh boxes and dumpling baskets. Find the Glittery Needoh or Golden Squishy to win 5 squishies!',
  },
  {
    owner: 'gracie',
    folder: 'squishy-search',
    title: 'Squishy Search',
    emoji: '🔍',
    description: 'Walk around a 3D Christmas house with friends, find rare squishies and outfits, and trade!',
  },
  {
    owner: 'gracie',
    folder: 'squishy-tower',
    title: 'Squishy Christmas Tower',
    emoji: '🎄',
    description: 'Climb the tower together and find all the Needohs and dumpling squishies!',
  },
  {
    owner: 'gracie',
    folder: 'test-room',
    title: 'Test Room',
    emoji: '🧪',
    description: 'Grab the stars with your friends! (Checks that playing together works.)',
  },
];
