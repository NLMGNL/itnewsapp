'use strict';
// Haalt de volledige tekst van een artikel op van de site zelf.
const { parseHTML } = require('linkedom');
const { Readability } = require('@mozilla/readability');
const { fetchText } = require('./fetch');
const { htmlToBlocks } = require('./html');

const length = (blocks) => blocks.reduce((s, b) => s + b.text.length, 0);

function extract(html) {
  const { document } = parseHTML(html);
  const res = new Readability(document, { charThreshold: 200 }).parse();
  return res ? htmlToBlocks(res.content) : [];
}

/** Geeft de volledige tekst, of null als de site niet meer geeft dan de feed al bevat. */
async function readFull(article, fetchImpl) {
  const page = await fetchText(article.url, fetchImpl);
  const blocks = extract(page.text);
  return length(blocks) > length(article.blocks) ? blocks : null;
}

module.exports = { extract, readFull, length };
