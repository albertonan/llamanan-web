import { content } from './content.js'
import { newGame } from './game.js'
import { generate } from './generator.js'

// A run is the generated tower. The seed makes it repeatable and stays in the saved game.
export function newSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0]
}

export function newRun(mode, seed = newSeed(), catalog = content) {
  return newGame(mode, 'run', 'llama', catalog, generate(seed))
}

// Seeds read better in the pause menu as eight hex digits.
export function seedText(seed) {
  return (seed >>> 0).toString(16).toUpperCase().padStart(8, '0')
}
