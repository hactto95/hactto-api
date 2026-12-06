import * as cheerio from 'cheerio';
import type { AnyNode, Element } from 'domhandler';

const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'blockquote',
  'ul',
  'ol',
  'li',
  'hr',
  'a',
  'img',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'span',
  'h2',
  'h3',
]);

const STRIP_WITH_CONTENT_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'svg',
  'object',
  'embed',
  'form',
  'noscript',
  'template',
  'math',
]);

const TEXT_ATTR_TAGS = new Set([
  'span',
  'p',
  'h2',
  'h3',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'li',
  'blockquote',
  'td',
  'th',
]);

const ALLOWED_ALIGN = new Set(['left', 'center', 'right']);
const ALLOWED_COLORS = new Set([
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'pink',
  'gray',
]);
const ALLOWED_BG = new Set([
  'yellow',
  'green',
  'blue',
  'purple',
  'red',
  'gray',
]);
const ALLOWED_SIZES = new Set(['sm', 'md', 'lg', 'xl']);

const POSITIVE_INT_REGEX = /^[1-9]\d*$/;

function isSafeLinkUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  // Reject control characters that browsers may strip before parsing schemes
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return false;
  return /^https?:\/\//i.test(trimmed);
}

function isSafeImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return false;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (trimmed.startsWith('/uploads/') && !trimmed.startsWith('//')) return true;
  return false;
}

function sanitizeElementAttributes($: cheerio.CheerioAPI, el: Element): void {
  const $el = $(el);
  const tagName = el.tagName.toLowerCase();
  const originalAttribs = { ...(el.attribs || {}) };

  for (const attrName of Object.keys(originalAttribs)) {
    $el.removeAttr(attrName);
  }

  const getAttr = (name: string): string | undefined => {
    for (const [k, v] of Object.entries(originalAttribs)) {
      if (k.toLowerCase() === name) return v;
    }
    return undefined;
  };

  const dataAlign = getAttr('data-align')?.trim().toLowerCase();
  if (dataAlign && ALLOWED_ALIGN.has(dataAlign)) {
    $el.attr('data-align', dataAlign);
  }

  if (TEXT_ATTR_TAGS.has(tagName)) {
    const dataColor = getAttr('data-color')?.trim().toLowerCase();
    if (dataColor && ALLOWED_COLORS.has(dataColor)) {
      $el.attr('data-color', dataColor);
    }

    const dataBg = getAttr('data-bg')?.trim().toLowerCase();
    if (dataBg && ALLOWED_BG.has(dataBg)) {
      $el.attr('data-bg', dataBg);
    }

    const dataSize = getAttr('data-size')?.trim().toLowerCase();
    if (dataSize && ALLOWED_SIZES.has(dataSize)) {
      $el.attr('data-size', dataSize);
    }
  }

  if (tagName === 'a') {
    const href = getAttr('href')?.trim();
    if (href && isSafeLinkUrl(href)) {
      $el.attr('href', href);
      $el.attr('target', '_blank');
      $el.attr('rel', 'noopener noreferrer');
    }
  }

  if (tagName === 'img') {
    const src = getAttr('src')?.trim();
    if (!src || !isSafeImageUrl(src)) {
      $el.remove();
      return;
    }
    $el.attr('src', src);
    const alt = getAttr('alt');
    if (alt !== undefined) {
      $el.attr('alt', alt);
    }
  }

  if (tagName === 'td' || tagName === 'th') {
    const colspan = getAttr('colspan')?.trim();
    if (colspan && POSITIVE_INT_REGEX.test(colspan)) {
      $el.attr('colspan', colspan);
    }
    const rowspan = getAttr('rowspan')?.trim();
    if (rowspan && POSITIVE_INT_REGEX.test(rowspan)) {
      $el.attr('rowspan', rowspan);
    }
  }
}

function sanitizeChildren($: cheerio.CheerioAPI, parent: AnyNode): void {
  const children = $(parent).contents().toArray();

  for (const node of children) {
    if (
      node.type === 'comment' ||
      node.type === 'directive' ||
      node.type === 'script' ||
      node.type === 'style'
    ) {
      $(node).remove();
      continue;
    }

    if (node.type === 'text') {
      continue;
    }

    if (node.type === 'tag') {
      const el = node;
      const tagName = el.tagName.toLowerCase();

      if (STRIP_WITH_CONTENT_TAGS.has(tagName)) {
        $(el).remove();
        continue;
      }

      sanitizeChildren($, el);

      if (!ALLOWED_TAGS.has(tagName)) {
        $(el).replaceWith($(el).contents());
        continue;
      }

      sanitizeElementAttributes($, el);
    }
  }
}

export function sanitizeBoardHtml(html: string): string {
  if (!html || typeof html !== 'string') {
    return '';
  }

  const $ = cheerio.load(html, null, false);
  const root = $.root().get(0);
  if (!root) {
    return '';
  }

  sanitizeChildren($, root);
  return $.root().html() ?? '';
}

export function extractPlainTextFromHtml(html: string): string {
  if (!html || typeof html !== 'string') {
    return '';
  }

  const sanitized = sanitizeBoardHtml(html);
  const spaced = sanitized.replace(
    /<(\/(p|li|h2|h3|blockquote|tr|td|th)|br\b[^>]*\/?)>/gi,
    '$& ',
  );
  const $ = cheerio.load(spaced, null, false);
  return $.root()
    .text()
    .replace(/\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
