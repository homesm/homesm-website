// Reading a diagram's text: its lines with their numbers, and the error that
// names the line a diagram cannot be drawn from. Every reader of a kind of
// diagram (flowchart.mjs, state.mjs, sequence.mjs) reads the lines of the
// Mermaid syntax that HomeSM's documents write and refuses any other, so a
// new kind of line is noticed when the site is built and never drawn wrong.

// An error at a line of the diagram, counted from 1 at its first line; the
// renderer of the documents adds the document and the line there.
export class DiagramError extends Error {
  constructor(line, message) {
    super(message);
    this.line = line;
  }
}

// The lines that say something, each { text, line }: trimmed, without empty
// lines and %% comments. A semicolon is a part of the text, as the
// documents mean it.
export const statements = (source) =>
  source.split('\n').flatMap((raw, i) => {
    const text = raw.trim();
    return !text || text.startsWith('%%') ? [] : [{ text, line: i + 1 }];
  });

// A label as the documents may write it: plain text, with <br> for a new
// line. Other HTML, an entity (&amp; or #59;) and a Markdown string (`...`)
// would be drawn otherwise by Mermaid, so they are refused.
export const label = (text, line) => {
  if (/<(?!br\s*\/?>)\/?[a-z][^>]*>/i.test(text)) throw new DiagramError(line, `the label "${text}" holds HTML, which this site does not draw; only <br> breaks a line`);
  if (/&[#a-z0-9]+;|#[a-z0-9]+;/i.test(text)) throw new DiagramError(line, `the label "${text}" holds an entity, which this site does not draw; write the character itself`);
  if (text.startsWith('`')) throw new DiagramError(line, `the label "${text}" is a Markdown string, which this site does not draw`);
  return text;
};

// An identifier of a node, a state or a participant.
export const ID = '[A-Za-z0-9_]+';
