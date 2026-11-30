import type { CompanionId } from '../../src/companions'

// Short text shown when the companion is clicked. These are neutral greetings. They do not use
// the names or catchphrases of any existing character. Edit this table to change them.
const REACTIONS: Record<CompanionId, string> = {
  spark: 'Hi there!',
  ember: 'Hello!',
  tide: 'Hmm, hello.',
  moss: 'Hello.',
}

export function reactionFor(companionId: CompanionId): string {
  return REACTIONS[companionId]
}
