import type { QuestionDef } from '../engine/types'
import { GENERATED_QUESTIONS } from './generated'
import { recategorise } from './recategorise'
import anatomy from './packs/anatomy'
import ancient from './packs/ancient'
import animals from './packs/animals'
import basketball from './packs/basketball'
import { literature, music, popculture } from './packs/culture'
import entertainment from './packs/entertainment'
import {
  animalsExtra,
  foodExtra,
  gamingExtra,
  geographyExtra,
  historyExtra,
  miscExtra,
  scienceExtra,
  sportsExtra,
} from './packs/extras'
import food from './packs/food'
import football from './packs/football'
import gaming from './packs/gaming'
import geography from './packs/geography'
import history from './packs/history'
import marine from './packs/marine'
import minecraft from './packs/minecraft'
import misc from './packs/misc'
import { internet, seasonal, unusual } from './packs/modern'
import mythology from './packs/mythology'
import nature from './packs/nature'
import science from './packs/science'
import { movies, tv } from './packs/screen'
import space from './packs/space'
import sports from './packs/sports'
import { inventions, tech } from './packs/tech'
import { architecture, people, vehicles } from './packs/world'

/**
 * All question packs. To add a pack, create a file in ./packs using `pack()`
 * and append it here — the engine compiles and validates everything at load.
 * Older packs are re-homed into the newer, finer categories by recategorise().
 */
export const QUESTION_PACKS: { id: string; name: string; questions: QuestionDef[] }[] = [
  { id: 'core-geography', name: 'Geography', questions: [...geography, ...geographyExtra] },
  { id: 'core-animals', name: 'Animals', questions: [...animals, ...animalsExtra] },
  { id: 'marine', name: 'Marine Life', questions: marine },
  { id: 'nature', name: 'Nature', questions: nature },
  { id: 'core-science', name: 'Science', questions: [...science, ...scienceExtra] },
  { id: 'space', name: 'Space', questions: space },
  { id: 'anatomy', name: 'Human Body', questions: anatomy },
  { id: 'core-history', name: 'History', questions: [...history, ...historyExtra] },
  { id: 'ancient', name: 'Ancient World', questions: ancient },
  { id: 'mythology', name: 'Mythology', questions: mythology },
  { id: 'core-sports', name: 'Sports', questions: [...sports, ...sportsExtra] },
  { id: 'football', name: 'Football', questions: football },
  { id: 'basketball', name: 'Basketball', questions: basketball },
  { id: 'core-gaming', name: 'Gaming', questions: [...gaming, ...gamingExtra] },
  { id: 'minecraft', name: 'Minecraft', questions: minecraft },
  { id: 'core-entertainment', name: 'Entertainment', questions: [...entertainment, ...popculture] },
  { id: 'screen', name: 'Movies & TV', questions: [...movies, ...tv] },
  { id: 'music', name: 'Music', questions: music },
  { id: 'literature', name: 'Literature', questions: literature },
  { id: 'core-food', name: 'Food & Drink', questions: [...food, ...foodExtra] },
  { id: 'tech', name: 'Technology & Inventions', questions: [...tech, ...inventions] },
  { id: 'world', name: 'Architecture, Vehicles & People', questions: [...architecture, ...vehicles, ...people] },
  { id: 'internet', name: 'Internet', questions: internet },
  { id: 'seasonal', name: 'Seasonal', questions: seasonal },
  { id: 'unusual', name: 'Unusual Facts', questions: unusual },
  { id: 'core-misc', name: 'Miscellaneous', questions: [...misc, ...miscExtra] },
  { id: 'datasets', name: 'Atlas & Periodic Table', questions: GENERATED_QUESTIONS },
].map((p) => ({ ...p, questions: recategorise(p.questions) }))

export const ALL_QUESTION_DEFS: QuestionDef[] = QUESTION_PACKS.flatMap((p) => p.questions)
