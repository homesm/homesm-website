// The words of a diagram: how wide a line of text is drawn, how a label is
// broken into lines, and the sizes the drawings are laid out with.
//
// The width of a line is estimated, not measured: the build has no browser.
// Each character of the documents' face (--font-sans, the system's own) has
// its width in hundredths of an em, the wider of Segoe UI and Arial with 4 %
// more, so a label fits its box in the faces of Windows, macOS, Android and
// Linux. The monospace face (--font-mono) is 0.61 em a character in every
// face it may be. The sizes below are those docs.css draws the text with.

// The characters from the space (32) to the tilde (126).
const SANS = [
  29, 30, 41, 61, 58, 92, 83, 24, 35, 35, 43, 71, 29, 42, 29, 41, 58, 58, 58, 58, 58, 58, 58, 58, 58, 58, 29, 29, 71, 71, 71, 58, 106, 69, 69, 75, 75, 69, 64, 81, 75, 29, 52, 69, 58, 93, 78, 81, 69, 81, 75, 69, 64, 75, 69, 98,
  69, 69, 64, 31, 39, 31, 71, 58, 35, 58, 61, 52, 61, 58, 33, 61, 59, 25, 25, 52, 25, 90, 59, 61, 61, 61, 36, 52, 35, 59, 52, 75, 52, 52, 52, 35, 27, 35, 71,
];
// A few more that the documents write; any other letter is taken as 0.6 em,
// and one of the scripts of East Asia as 1 em.
const SANS_MORE = { 'é': 58, '’': 24, '‘': 24, '–': 58, '—': 104, '·': 35, 'ü': 59, 'ö': 61, 'ä': 58, '…': 104, '“': 39, '”': 39 };
const MONO = 61;

// The sizes, in the drawing's units (a unit is a CSS pixel when the drawing
// is shown at its own size): the text of a box, of a line's label and of a
// group's title, and the height of a line of each.
export const TEXT = { size: 14, line: 18 };
export const LABEL = { size: 12, line: 15 };
export const TITLE = { size: 12, line: 15 };

const sansWidth = (char) => {
  const code = char.codePointAt(0);
  if (code >= 32 && code < 127) return SANS[code - 32];
  if (SANS_MORE[char]) return SANS_MORE[char];
  return code >= 0x2e80 ? 100 : 60;
};

// The width of a line in the face (`mono` or the documents' face) at a size.
export const lineWidth = (line, { mono = false, size = TEXT.size } = {}) => {
  let hundredths = 0;
  for (const char of line) hundredths += mono ? MONO : sansWidth(char);
  return (hundredths * size) / 100;
};

// A label as lines: broken where it says <br>, then each part between words
// into lines of at most `max` characters; a word longer than that (an
// address) is broken after a dot, a slash or a hyphen, and a word with none
// of them keeps a line of its own, whole.
export const wrap = (text, max = 28) => text.split(/<br\s*\/?>/i).flatMap((part) => breakPart(part, max));

// The lines of one part of a label, broken between words.
function breakPart(part, max) {
  const lines = [];
  let line = '';
  for (const word of part.trim().split(/\s+/).filter(Boolean).flatMap((one) => breakWord(one, max))) {
    if (line && line.length + 1 + word.length > max) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  lines.push(line);
  return lines;
}

// A word longer than a line in pieces, each ending after a dot, a slash or a
// hyphen (at least a third of a line in); where there is none, the rest
// stays whole: a word is never cut between two letters.
function breakWord(word, max) {
  const pieces = [];
  let rest = word;
  while (rest.length > max) {
    let cut = max;
    while (cut > max / 3 && !'./-'.includes(rest[cut - 1])) cut--;
    if (cut <= max / 3) break;
    pieces.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  return [...pieces, rest];
}

// The size of a block of lines: its widest line and its height.
export const blockSize = (lines, { mono = false, size = TEXT.size, line = TEXT.line } = {}) => ({
  width: Math.max(0, ...lines.map((text) => lineWidth(text, { mono, size }))),
  height: lines.length * line,
});
