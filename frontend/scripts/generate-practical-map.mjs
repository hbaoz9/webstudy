import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

// The build uses the checked-in subset. This script is only for reproducible offline refreshes.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const commit = 'ca96624a56bd078437bca8184e78163e5039ad19';
const base = `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${commit}/geojson`;
const sources = {
  countries: { file: 'ne_110m_admin_0_countries.geojson', sha256: '6866c877d39cba9c357620878839b336d569f8c662d3cfab4cb1dbe2d39c977f' },
  rivers: { file: 'ne_110m_rivers_lake_centerlines.geojson', sha256: '55aa4497405afc07cdc931b7fbe062c4d6693ba2a550c0d24899953f5d507c8d' },
  places: { file: 'ne_110m_populated_places.geojson', sha256: 'a86028b083182b68c7620fc6e1a8a47ee547cb9cd2fb62ccbb78bea786440899' },
};
async function load({ file, sha256 }) {
  const response = await fetch(`${base}/${file}`);
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
  const raw = Buffer.from(await response.arrayBuffer());
  if (createHash('sha256').update(raw).digest('hex') !== sha256) throw new Error(`${file}: SHA-256 mismatch`);
  return JSON.parse(raw.toString('utf8'));
}

const [countries, rivers, places] = await Promise.all(Object.values(sources).map(load));
const countryNames = new Set(['Indonesia', 'Cambodia', 'Thailand', 'Laos', 'Myanmar', 'Vietnam', 'India', 'Bangladesh', 'China', 'Philippines', 'Malaysia', 'Brunei']);
const cityNames = new Set(['Hanoi', 'Bangkok', 'Vientiane', 'Phnom Penh', 'Manila', 'Kuala Lumpur', 'Jakarta']);
const subset = {
  sourceCommit: commit,
  bounds: { west: 82, east: 136, south: -10, north: 25 },
  countries: countries.features.filter((feature) => countryNames.has(feature.properties.NAME)).map((feature) => ({
    id: feature.properties.ADM0_A3, name: feature.properties.NAME, geometry: feature.geometry,
    labelCoordinates: [feature.properties.LABEL_X, feature.properties.LABEL_Y],
  })),
  rivers: rivers.features.filter((feature) => feature.properties.name === 'Mekong').map((feature) => ({
    id: 'mekong', name: 'Mekong', geometry: feature.geometry,
    labelCoordinates: feature.geometry.coordinates[Math.floor(feature.geometry.coordinates.length / 2)],
  })),
  places: places.features.filter((feature) => cityNames.has(feature.properties.NAME)).map((feature) => ({
    id: feature.properties.NAME.toLowerCase().replaceAll(' ', '-'), name: feature.properties.NAME,
    coordinates: feature.geometry.coordinates,
  })),
};
if (subset.countries.length !== countryNames.size || subset.rivers.length !== 1 || subset.places.length !== cityNames.size) {
  throw new Error('Natural Earth subset is incomplete');
}
await writeFile(resolve(root, 'src/features/practicalLab/mapData.json'), JSON.stringify(subset) + '\n');
console.log(`Wrote ${subset.countries.length} countries, ${subset.rivers.length} river, ${subset.places.length} places`);
