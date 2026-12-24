import { marked, Renderer } from 'marked';

const DOUYIN_PID_REGEX = /(?<![/\d?&=])(3\d{18})(?!\d)/g;

const mdRenderer = new Renderer();
mdRenderer.link = ({ href, title, tokens }) => {
  const text = mdRenderer.parser.parseInline(tokens);
  const safeHref = href || '';
  const isExternal = /^https?:\/\//i.test(safeHref);
  const titleAttr = title ? ` title="${title.replace(/"/g, '&quot;')}"` : '';
  const extAttrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
  return `<a href="${safeHref}"${titleAttr}${extAttrs} class="text-indigo-600 font-medium underline decoration-indigo-300 underline-offset-2 hover:text-indigo-800 hover:decoration-indigo-600">${text}</a>`;
};

/**
 * Render Markdown with GFM auto-links, target="_blank" on external URLs,
 * and append lightweight [编辑] / [罗盘] quick links after bare 19-digit Douyin product IDs.
 */
export function renderRichMarkdown(markdown: string): string {
  if (!markdown) return '';
  const rawHtml = marked.parse(markdown, {
    async: false,
    gfm: true,
    breaks: false,
    renderer: mdRenderer,
  }) as string;

  // Split by HTML tags and skip text inside <a>...</a> so we never corrupt URLs or nested anchors
  const parts = rawHtml.split(/(<[^>]+>)/g);
  let anchorDepth = 0;

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (part.startsWith('<')) {
      if (/^<a\b/i.test(part)) anchorDepth += 1;
      else if (/^<\/a\s*>/i.test(part)) anchorDepth = Math.max(0, anchorDepth - 1);
      continue;
    }
    if (anchorDepth > 0 || !part) continue;

    parts[i] = part.replace(
      DOUYIN_PID_REGEX,
      (id) =>
        `${id}<span class="inline-flex items-center gap-1 ml-1 align-middle text-[10.5px] font-sans font-medium whitespace-nowrap">` +
        `<a href="https://fxg.jinritemai.com/ffa/g/create?product_id=${id}" target="_blank" rel="noopener noreferrer" class="rounded bg-indigo-50 px-1 py-0.2 text-indigo-700 hover:bg-indigo-100 no-underline">[编辑]</a>` +
        `<a href="https://compass.jinritemai.com/shop/product-detail?product_id=${id}" target="_blank" rel="noopener noreferrer" class="rounded bg-emerald-50 px-1 py-0.2 text-emerald-700 hover:bg-emerald-100 no-underline">[罗盘]</a>` +
        `</span>`
    );
  }

  return parts.join('');
}
