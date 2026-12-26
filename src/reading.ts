export type ReadingPage = {
  paragraphs: string[];
  heading?: string;
  scanned?: boolean;
};

const words = new Intl.Segmenter(undefined, { granularity: 'word' });
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const letter = /\p{Letter}/u;

export function* emphasisRuns(text: string, percent: number) {
  if (percent === 0) {
    yield { text, bold: false };
    return;
  }
  let plain = '';

  for (const { segment, isWordLike } of words.segment(text)) {
    if (!isWordLike) {
      plain += segment;
      continue;
    }

    const characters = [...graphemes.segment(segment)];
    const firstLetter = characters.findIndex(({ segment: character }) => letter.test(character));
    if (firstLetter === -1) {
      plain += segment;
      continue;
    }

    const letterCount = characters.filter(({ segment: character }) => letter.test(character)).length;
    const boldCount = Math.max(1, Math.ceil(letterCount * percent / 100));
    let end = firstLetter;
    let remaining = boldCount;
    while (remaining > 0) {
      if (letter.test(characters[end].segment)) remaining--;
      end++;
    }

    plain += segment.slice(0, characters[firstLetter].index);
    if (plain) yield { text: plain, bold: false };
    const endIndex = characters[end]?.index ?? segment.length;
    yield { text: segment.slice(characters[firstLetter].index, endIndex), bold: true };
    plain = segment.slice(endIndex);
  }

  if (plain) yield { text: plain, bold: false };
}

export function emphasizedText(text: string, percent: number): DocumentFragment {
  const fragment = document.createDocumentFragment();
  for (const run of emphasisRuns(text, percent)) {
    if (run.bold) {
      const bold = document.createElement('strong');
      bold.textContent = run.text;
      fragment.append(bold);
    } else {
      fragment.append(run.text);
    }
  }
  return fragment;
}

export const sampleTitle = 'The art of paying attention';

export const samplePages: ReadingPage[] = [
  {
    heading: sampleTitle,
    paragraphs: [
      'Attention begins with a small decision about what to notice. On a familiar walk, you might hear a gate swing shut or spot a window that catches the afternoon light. The street is the same street. What you notice changes the walk.',
      'Reading can work the same way. The beginnings of words give your eyes a place to land as you move through a sentence. Try changing the bold amount and see which setting feels most natural to you.',
      'There’s no ideal pace to keep. You can pause on a phrase, go back a line, or let a sentence carry you straight into the next one.',
    ],
  },
  {
    heading: 'A little more room',
    paragraphs: [
      'When the lines feel crowded, a larger text size can give each sentence more room. When you want more of the page in view, dial the size back down. The words flow to fit the window.',
      'Try reading this paragraph in a different theme. A warmer page may feel comfortable in bright light. A darker page can be easier to look at in a dim room.',
    ],
  },
  {
    heading: 'Bring your own reading',
    paragraphs: [
      'Open a PDF or drop one into the upload area. Readflow will bring its text into this view one page at a time, using the settings you’ve chosen.',
      'You can return to the original PDF whenever you need to see a figure, check a table, or look at the page layout.',
    ],
  },
];
