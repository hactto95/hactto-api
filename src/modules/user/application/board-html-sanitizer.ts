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
  'div',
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

const ALLOWED_WIDGET_TYPES = new Set([
  'lotto-slip',
  'formula-inline',
  'formula-card',
  'roi-summary',
]);

const ALLOWED_WIDGET_PARTS = new Set([
  'header',
  'title',
  'badge',
  'meta',
  'body',
  'row',
  'slot',
  'mode',
  'balls',
  'expr',
  'result',
  'kpis',
  'kpi',
  'kpi-label',
  'kpi-value',
  'table',
  'note',
]);

const ALLOWED_LOTTO_BALL_BANDS = new Set([
  '1-10',
  '11-20',
  '21-30',
  '31-40',
  '41-45',
]);

const ALLOWED_ROI_SIGNS = new Set(['pos', 'neg', 'zero']);
const ALLOWED_SLOTS = new Set(['A', 'B', 'C', 'D', 'E']);
const ALLOWED_MODES = new Set(['manual', 'semi', 'auto']);
const ALLOWED_FORMULA_FORMATS = new Set(['number', 'krw', 'percent']);
const ALLOWED_PRIZE_SOURCES = new Set(['actual', 'custom', 'default']);
const MAX_WIDGET_PAYLOAD_LENGTH = 8192;

const POSITIVE_INT_REGEX = /^[1-9]\d*$/;

function sanitizeWidgetPayload(
  widgetType: string,
  rawPayload: string | undefined,
): string | null {
  if (!rawPayload || rawPayload.length > MAX_WIDGET_PAYLOAD_LENGTH) {
    return null;
  }
  let parsed: any;
  try {
    parsed = JSON.parse(rawPayload);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }

  if (widgetType === 'lotto-slip') {
    const games = parsed.games;
    if (!Array.isArray(games) || games.length < 1 || games.length > 5) {
      return null;
    }
    const cleanGames: Array<{
      slot: string;
      mode: string;
      numbers: number[];
    }> = [];
    for (const g of games) {
      if (!g || typeof g !== 'object') return null;
      if (!ALLOWED_SLOTS.has(g.slot) || !ALLOWED_MODES.has(g.mode)) return null;
      if (!Array.isArray(g.numbers) || g.numbers.length !== 6) return null;
      const numSet = new Set<number>();
      for (const n of g.numbers) {
        if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > 45) {
          return null;
        }
        numSet.add(n);
      }
      if (numSet.size !== 6) return null;
      cleanGames.push({
        slot: g.slot,
        mode: g.mode,
        numbers: Array.from(numSet).sort((a, b) => a - b),
      });
    }
    const episode =
      parsed.episode === null || parsed.episode === undefined
        ? null
        : Number.isInteger(parsed.episode) &&
            parsed.episode >= 1 &&
            parsed.episode <= 99999
          ? parsed.episode
          : null;
    const memo =
      typeof parsed.memo === 'string' ? parsed.memo.trim().slice(0, 60) : '';
    return JSON.stringify({ episode, memo, games: cleanGames });
  }

  if (widgetType === 'formula-inline' || widgetType === 'formula-card') {
    const expression =
      typeof parsed.expression === 'string'
        ? parsed.expression.trim().slice(0, 120)
        : '';
    if (!expression) return null;
    if (typeof parsed.result !== 'number' || !Number.isFinite(parsed.result)) {
      return null;
    }
    const format = ALLOWED_FORMULA_FORMATS.has(parsed.format)
      ? parsed.format
      : 'number';
    const display = widgetType === 'formula-inline' ? 'inline' : 'card';
    const label =
      typeof parsed.label === 'string' ? parsed.label.trim().slice(0, 60) : '';
    return JSON.stringify({
      label,
      expression,
      result: parsed.result,
      format,
      display,
    });
  }

  if (widgetType === 'roi-summary') {
    const rows = parsed.rows;
    if (!Array.isArray(rows) || rows.length < 1 || rows.length > 20) {
      return null;
    }
    const cleanRows: Array<{
      episode: number | null;
      games: number;
      wins: number[];
      prizeSource: string;
      rankAmounts: number[];
    }> = [];
    for (const r of rows) {
      if (!r || typeof r !== 'object') return null;
      if (
        typeof r.games !== 'number' ||
        !Number.isInteger(r.games) ||
        r.games < 1 ||
        r.games > 100000
      ) {
        return null;
      }
      if (!Array.isArray(r.wins) || r.wins.length !== 5) return null;
      const cleanWins: number[] = [];
      for (const w of r.wins) {
        if (
          typeof w !== 'number' ||
          !Number.isInteger(w) ||
          w < 0 ||
          w > 100000
        ) {
          return null;
        }
        cleanWins.push(w);
      }
      if (!Array.isArray(r.rankAmounts) || r.rankAmounts.length !== 5) {
        return null;
      }
      const cleanAmounts: number[] = [];
      for (const a of r.rankAmounts) {
        if (typeof a !== 'number' || !Number.isFinite(a) || a < 0) {
          return null;
        }
        cleanAmounts.push(Math.trunc(a));
      }
      const episode =
        r.episode === null || r.episode === undefined
          ? null
          : Number.isInteger(r.episode) && r.episode >= 1 && r.episode <= 99999
            ? r.episode
            : null;
      const prizeSource = ALLOWED_PRIZE_SOURCES.has(r.prizeSource)
        ? r.prizeSource
        : 'default';
      cleanRows.push({
        episode,
        games: r.games,
        wins: cleanWins,
        prizeSource,
        rankAmounts: cleanAmounts,
      });
    }
    const s = parsed.summary;
    if (!s || typeof s !== 'object') return null;
    const nums = [
      s.totalGames,
      s.totalCost,
      s.totalPrize,
      s.netProfit,
      s.roiPercent,
    ];
    if (nums.some((n) => typeof n !== 'number' || !Number.isFinite(n))) {
      return null;
    }
    const title =
      typeof parsed.title === 'string' ? parsed.title.trim().slice(0, 80) : '';
    return JSON.stringify({
      title,
      afterTax: Boolean(parsed.afterTax),
      rows: cleanRows,
      summary: {
        totalGames: Math.trunc(s.totalGames),
        totalCost: Math.trunc(s.totalCost),
        totalPrize: Math.trunc(s.totalPrize),
        netProfit: Math.trunc(s.netProfit),
        roiPercent: Number(s.roiPercent.toFixed(2)),
      },
    });
  }

  return null;
}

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

  if (tagName === 'div' || tagName === 'span') {
    const widgetType = getAttr('data-board-widget')?.trim().toLowerCase();
    if (widgetType) {
      if (!ALLOWED_WIDGET_TYPES.has(widgetType)) {
        $el.remove();
        return;
      }
      const normalizedPayload = sanitizeWidgetPayload(
        widgetType,
        getAttr('data-widget-payload'),
      );
      if (!normalizedPayload) {
        $el.remove();
        return;
      }
      $el.attr('data-board-widget', widgetType);
      $el.attr('data-widget-payload', normalizedPayload);
    }

    const widgetPart = getAttr('data-widget-part')?.trim().toLowerCase();
    if (widgetPart && ALLOWED_WIDGET_PARTS.has(widgetPart)) {
      $el.attr('data-widget-part', widgetPart);
    }

    const lottoBall = getAttr('data-lotto-ball')?.trim().toLowerCase();
    if (lottoBall && ALLOWED_LOTTO_BALL_BANDS.has(lottoBall)) {
      $el.attr('data-lotto-ball', lottoBall);
    }

    const roiSign = getAttr('data-roi-sign')?.trim().toLowerCase();
    if (roiSign && ALLOWED_ROI_SIGNS.has(roiSign)) {
      $el.attr('data-roi-sign', roiSign);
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

      if (tagName === 'div') {
        const hasWidgetAttr = Boolean(
          el.attribs?.['data-board-widget'] || el.attribs?.['data-widget-part'],
        );
        if (!hasWidgetAttr) {
          $(el).replaceWith($(el).contents());
          continue;
        }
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
