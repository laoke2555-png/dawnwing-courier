// The three courier sorties. Each is a ring route over the archipelago that
// ends with a landing on the home strip; later sorties shrink the rings,
// stir the wind, darken the sky and tighten the fuel.

export const MISSIONS = [
  {
    id: 'dawn',
    name: '1 · Dawn Delivery',
    blurb: 'Six wide rings over calm water. Learn the aeroplane, then land her gently.',
    rings: 6,
    ringRadius: 46,
    wind: 0,
    fuel: 100,
    time: 'dawn',
    seed: 1103,
    par: 150,
  },
  {
    id: 'crosswind',
    name: '2 · Crosswind Run',
    blurb: 'Eight tighter rings at sunset, with a gusting crosswind off the strait.',
    rings: 8,
    ringRadius: 36,
    wind: 9,
    fuel: 88,
    time: 'sunset',
    seed: 2718,
    par: 190,
  },
  {
    id: 'night',
    name: '3 · Night Mail',
    blurb: 'Ten small rings by moonlight. Follow the beacons, trust the instruments.',
    rings: 10,
    ringRadius: 29,
    wind: 6,
    fuel: 78,
    time: 'night',
    seed: 4242,
    par: 230,
  },
];

// Sky, sea and land colours per time of day, shared by every painter.
export const PALETTES = {
  dawn: {
    skyTop: '#2e4a7d', skyMid: '#7fa8c9', skyLow: '#f6c177', sun: '#ffd9a0',
    sea: '#2e6f8e', seaDeep: '#1d4e68', foam: '#cfe8ef',
    sand: '#ecd9a8', grass: '#5d9c59', grassDark: '#3f7a45', rock: '#8a7a68',
    cloud: 'rgba(255,244,230,0.92)', cloudShade: 'rgba(214,178,168,0.55)',
    ink: '#fdf6e9', panel: 'rgba(16,30,52,0.78)', accent: '#ffb454',
  },
  sunset: {
    skyTop: '#3a3266', skyMid: '#b65c7a', skyLow: '#ff9e5e', sun: '#ffc46b',
    sea: '#31597e', seaDeep: '#1e3a5c', foam: '#f2c9b8',
    sand: '#e8c491', grass: '#4f8552', grassDark: '#35603e', rock: '#7d675a',
    cloud: 'rgba(255,214,196,0.92)', cloudShade: 'rgba(150,90,120,0.55)',
    ink: '#fff3e4', panel: 'rgba(30,22,52,0.8)', accent: '#ffcf6e',
  },
  night: {
    skyTop: '#060d24', skyMid: '#12264d', skyLow: '#2c4a73', sun: '#e8eef7',
    sea: '#123a56', seaDeep: '#0a2740', foam: '#9fc4d8',
    sand: '#b8ab8d', grass: '#2e5c42', grassDark: '#1e4230', rock: '#5d5a66',
    cloud: 'rgba(150,170,205,0.5)', cloudShade: 'rgba(70,90,130,0.5)',
    ink: '#eaf2ff', panel: 'rgba(6,14,32,0.82)', accent: '#ffd166',
  },
};
