// Ocean and lotus palette.
export const palette = {
  pearlWhite: '#FFF9F2',
  softPink: '#F8DCE7',
  blossomPink: '#F1A9C2',
  deepPink: '#D8759A',
  goldenYellow: '#E9B94F',
  deepOcean: '#0B2545',
  navy: '#123B60',
  ocean: '#164E78',
  soft: '#5B9BD5',
  sky: '#A9D6F5',
  ice: '#EAF6FF',
  pearl: '#F8FBFF',
  silver: '#DCE8F2',
};

export const config = {
  // Petal color for each layer, from outermost to innermost.
  petalLayers: [palette.deepPink, palette.blossomPink, palette.pearlWhite],
  // Stamen and center color for every lotus.
  lotusCenter: palette.goldenYellow,
  // Defaults shown in the letter when the fields are left empty.
  defaultRecipient: 'Bambi',   // e.g. 'Sarah'
  defaultSender: '',           // e.g. 'Your name'
};
