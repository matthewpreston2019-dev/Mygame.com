import { QUESTIONS } from './questionBank'
import type { Category, Question } from './types'

/**
 * Themed expeditions: curated 7-question dives drawn from a set of
 * categories and/or question tags. Add a new one by appending here.
 */
export interface Expedition {
  id: string
  name: string
  icon: string
  blurb: string
  categories?: Category[]
  tags?: string[]
}

export const EXPEDITIONS: Expedition[] = [
  { id: 'space', name: 'Into Orbit', icon: '🚀', blurb: 'Planets, moons, missions and stars.', categories: ['space'], tags: ['space'] },
  { id: 'animals', name: 'Animal Kingdom', icon: '🦁', blurb: 'Land, sea and sky creatures.', categories: ['animals', 'marine'] },
  { id: 'football', name: 'Football Legends', icon: '⚽', blurb: 'Clubs, stars and tournaments.', categories: ['football'] },
  { id: 'gaming', name: 'Gaming Universe', icon: '🕹️', blurb: 'Consoles, franchises, mobs and Pokémon.', categories: ['gaming', 'minecraft'] },
  { id: 'cinema', name: 'Cinema Deep', icon: '🎞️', blurb: 'Films, directors and franchises.', categories: ['movies'] },
  { id: 'christmas', name: 'Winter Festival', icon: '🎄', blurb: 'Christmas, winter and festive traditions.', categories: ['seasonal'], tags: ['christmas'] },
  { id: 'history', name: 'Time Trench', icon: '🏺', blurb: 'Empires, rulers and ancient worlds.', categories: ['history', 'ancient'] },
  { id: 'science', name: 'Lab Descent', icon: '🔬', blurb: 'Elements, anatomy and inventions.', categories: ['science', 'anatomy', 'inventions'] },
]

export function expeditionPool(ex: Expedition): Question[] {
  return QUESTIONS.filter((q) => ex.categories?.includes(q.category) || ex.tags?.some((t) => q.tags.includes(t)))
}
