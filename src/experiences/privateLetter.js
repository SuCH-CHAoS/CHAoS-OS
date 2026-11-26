// Keep the letter as simple data so its wording can be changed without touching the interaction.
const UNSENT_LETTER = [
  { initial: 'Hey, you.' },
  { initial: '' },
  { initial: "I don't really know how to begin this." },
  { initial: '' },
  { initial: 'I could talk about all the little things I like about you,' },
  { initial: "but I think I'd rather tell you what happens to me around you." },
  { initial: '' },
  { initial: 'The ordinary things feel a little less ordinary.' },
  { initial: 'A random conversation stays in my head longer than it should.' },
  { initial: '' },
  { initial: 'Sometimes, the smallest moments become my favorite parts of the day.' },
  { initial: '' },
  { initial: "I don't think love always needs some grand declaration." },
  { initial: '' },
  { initial: "Sometimes, it's just wanting to tell someone about your day," },
  { initial: 'remembering the things they say, and hoping they got home safe.' },
  { initial: '' },
  { initial: 'And if I could choose one little thing,' },
  { initial: "I'd choose something extraordinary.", rewrite: "I'd choose a few more moments with you." },
  { initial: '' },
  { initial: 'Nothing extraordinary.' },
  { initial: 'Just us, being us.' },
  { initial: '' },
  { initial: "Anyway, that's what I wanted to say." },
  { initial: '' },
  { initial: 'With love,' },
  { initial: 'Someone who thinks of you.' },
  { initial: '' },
  { initial: 'there was one more thing.' },
  { initial: '...' },
  { initial: 'never mind.' }
]

export function getUnsentLetter() {
  return UNSENT_LETTER
}
