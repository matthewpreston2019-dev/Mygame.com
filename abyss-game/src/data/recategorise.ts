import type { Category, QuestionDef } from '../engine/types'

/**
 * The original packs used nine broad categories. These ids move into the
 * finer categories added later, so old packs stay untouched.
 */
const MOVES: Record<string, Category> = {
  // animals → marine life
  'ani-sharks': 'marine',
  'ani-marine-mammals': 'marine',
  'ani-whales': 'marine',
  'ani-crustaceans': 'marine',
  'ani-deep-sea': 'marine',
  'ani-aquarium': 'marine',
  'ani-penguins': 'marine',
  'sci-ocean-zones': 'marine',
  // sports
  'spo-world-cup': 'football',
  'spo-premier-league': 'football',
  'spo-ballon-dor': 'football',
  'spo-nba': 'basketball',
  // science
  'sci-planets': 'space',
  'sci-dwarf-planets': 'space',
  'sci-moons': 'space',
  'sci-constellations': 'space',
  'his-moonwalkers': 'space',
  'sci-bones': 'anatomy',
  'sci-organs': 'anatomy',
  'sci-brain': 'anatomy',
  'sci-blood': 'anatomy',
  'sci-programming': 'tech',
  'sci-clouds': 'nature',
  'sci-atmosphere': 'nature',
  'misc-wonders-nature': 'nature',
  // history
  'his-ancient-wonders': 'ancient',
  'his-roman-emperors': 'ancient',
  'his-pharaohs': 'ancient',
  'his-civilizations': 'ancient',
  'his-inventors': 'inventions',
  'his-philosophers': 'people',
  // entertainment
  'ent-beatles': 'music',
  'ent-taylor-swift': 'music',
  'ent-queen': 'music',
  'ent-composers': 'music',
  'ent-orchestra': 'music',
  'ent-abba': 'music',
  'ent-musicals': 'music',
  'misc-instruments': 'music',
  'ent-hogwarts': 'literature',
  'ent-shakespeare': 'literature',
  'ent-harry-potter': 'literature',
  'ent-fellowship': 'literature',
  'ent-pooh': 'literature',
  'ent-oz': 'literature',
  'ent-pixar': 'movies',
  'ent-princesses': 'movies',
  'ent-star-wars': 'movies',
  'ent-bond-actors': 'movies',
  'ent-avengers': 'movies',
  'ent-spielberg': 'movies',
  'ent-oscars-animated': 'movies',
  'ent-friends': 'tv',
  'ent-simpsons': 'tv',
  'ent-got-houses': 'tv',
  // gaming
  'gam-minecraft': 'minecraft',
  // misc
  'misc-greek-gods': 'mythology',
  'misc-norse-gods': 'mythology',
  'misc-egyptian-gods': 'mythology',
  'misc-reindeer': 'seasonal',
  'misc-car-brands': 'vehicles',
  'misc-social-media': 'internet',
  'misc-painters': 'people',
  // geography
  'geo-new-wonders': 'architecture',
}

const TAGS: Record<string, string[]> = {
  'misc-reindeer': ['christmas'],
  'sci-planets': ['space'],
}

export function recategorise(defs: QuestionDef[]): QuestionDef[] {
  return defs.map((d) => {
    let category = MOVES[d.id] ?? d.category
    if (d.id.startsWith('gen-country') || d.id.startsWith('gen-capital')) category = 'capitals'
    const tags = TAGS[d.id] ? [...(d.tags ?? []), ...TAGS[d.id]] : d.tags
    return category === d.category && tags === d.tags ? d : { ...d, category, tags }
  })
}

/** Ids referenced above, exported so a test can verify none are stale. */
export const MOVED_IDS = Object.keys(MOVES)
