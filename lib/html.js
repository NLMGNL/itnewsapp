'use strict';
// Zet HTML om naar kale tekstblokken. Er gaat nooit HTML van een site naar het venster.
const { parseDocument } = require('htmlparser2');

const SKIP = new Set(['script', 'style', 'noscript', 'template', 'iframe', 'svg', 'form', 'button', 'figcaption', 'video', 'audio']);
const BLOCK = new Set(['p', 'div', 'section', 'article', 'header', 'footer', 'main', 'aside', 'ul', 'ol', 'li', 'blockquote', 'pre', 'table', 'tr', 'figure', 'hr', 'br', 'dl', 'dt', 'dd', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

function htmlToBlocks(html) {
  const out = [];
  let text = '';
  let type = 'p';
  const flush = () => {
    const t = text.replace(/\s+/g, ' ').trim();
    if (t) out.push({ type, text: t });
    text = '';
  };
  const walk = (node) => {
    if (node.type === 'text') { text += node.data; return; }
    if (node.name && SKIP.has(node.name)) return;
    const block = BLOCK.has(node.name);
    const prev = type;
    if (block) {
      flush();
      if (/^h[1-6]$/.test(node.name)) type = 'h';
      else if (node.name === 'li') type = 'li';
    } else if (node.name === 'td' || node.name === 'th') text += ' ';
    for (const c of node.children || []) walk(c);
    if (block) { flush(); type = prev; }
  };
  walk(parseDocument(String(html || '')));
  flush();
  return out;
}

const plainText = (html) => htmlToBlocks(html).map((b) => b.text).join(' ');

module.exports = { htmlToBlocks, plainText };
