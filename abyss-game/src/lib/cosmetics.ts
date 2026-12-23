/**
 * Unlockable diver colours. Purely visual: they recolour Pip, the player's
 * octopus, and never affect gameplay. Ids are kept from earlier versions so
 * saved selections still load.
 */
export type ThemeId = 'abyssal' | 'kelp' | 'coral' | 'violet' | 'angler' | 'aurora' | 'ghost' | 'ember'

export interface Theme {
  id: ThemeId
  name: string
  description: string
  /** Pip palette: body, highlight, dark, cheek. */
  palette: { p: string; h: string; d: string; c: string }
  unlock: { type: 'default' } | { type: 'level'; level: number } | { type: 'achievement'; id: string }
}

export const THEMES: Theme[] = [
  { id: 'abyssal', name: 'Reef Pink', description: 'Pip’s classic coral pink.', palette: { p: '#ff6f91', h: '#ffc6d4', d: '#c23d68', c: '#ff9db6' }, unlock: { type: 'default' } },
  { id: 'kelp', name: 'Kelp Green', description: 'Camouflage for the kelp forest.', palette: { p: '#5cd67a', h: '#c8f7cf', d: '#2d8a4a', c: '#9ff0b0' }, unlock: { type: 'level', level: 3 } },
  { id: 'coral', name: 'Sunset Orange', description: 'Warm as the shallows at dusk.', palette: { p: '#ff9a3d', h: '#ffe0b8', d: '#c2611c', c: '#ffc27a' }, unlock: { type: 'level', level: 5 } },
  { id: 'violet', name: 'Hadal Violet', description: 'The colour of the deepest trenches.', palette: { p: '#a77bff', h: '#e2d4ff', d: '#6b45c2', c: '#c7a8ff' }, unlock: { type: 'level', level: 10 } },
  { id: 'ember', name: 'Vent Ember', description: 'Forged beside a hydrothermal vent.', palette: { p: '#e84a3c', h: '#ffb3a8', d: '#93231a', c: '#ff7f70' }, unlock: { type: 'level', level: 15 } },
  { id: 'angler', name: 'Anglerfish Gold', description: 'Find a Leviathan answer.', palette: { p: '#ffcc33', h: '#fff2b8', d: '#b88a12', c: '#ffe27a' }, unlock: { type: 'achievement', id: 'legendary' } },
  { id: 'aurora', name: 'Bioluminescent', description: 'Complete a 3-day daily streak.', palette: { p: '#3ee8e0', h: '#d0fffb', d: '#1a9b96', c: '#8ff7f1' }, unlock: { type: 'achievement', id: 'daily-3' } },
  { id: 'ghost', name: 'Glass Octopus', description: 'Reach 5,000 m in one dive.', palette: { p: '#cfe6f2', h: '#ffffff', d: '#7f9fb3', c: '#e8f5fb' }, unlock: { type: 'achievement', id: 'depth-5000' } },
]

export function isThemeUnlocked(theme: Theme, level: number, achievements: Record<string, number>): boolean {
  const u = theme.unlock
  if (u.type === 'default') return true
  if (u.type === 'level') return level >= u.level
  return Boolean(achievements[u.id])
}

export function unlockLabel(theme: Theme): string {
  const u = theme.unlock
  if (u.type === 'default') return 'Unlocked'
  if (u.type === 'level') return `Reach level ${u.level}`
  return theme.description
}

export const themeById = (id: string) => THEMES.find((x) => x.id === id) ?? THEMES[0]
