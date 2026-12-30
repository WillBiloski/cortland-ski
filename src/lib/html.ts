import { parse, type HTMLElement } from 'node-html-parser';

export type { HTMLElement };

export function parseHtml(html: string): HTMLElement {
  return parse(html, { comment: false, blockTextElements: { script: false, noscript: false, style: false } });
}

/** Text with entities decoded and whitespace collapsed. */
export function textOf(el: HTMLElement | null | undefined): string {
  return el ? el.text.replace(/[\s\u00a0]+/g, ' ').trim() : '';
}

const SITE = 'https://www.greekpeak.net';

/** An https, tel or mailto link, or null for anything else. */
export function safeUrl(href: string | undefined | null): string | null {
  if (!href) return null;
  const url = href.startsWith('/') && !href.startsWith('//') ? SITE + href : href;
  return /^(https:\/\/|tel:|mailto:)/i.test(url) ? url : null;
}

export async function fetchPage(path: string, signal?: AbortSignal): Promise<string> {
  const res = await fetch(SITE + path, {
    signal,
    headers: { Accept: 'text/html' },
  });
  if (!res.ok) throw new Error(`greekpeak.net answered ${res.status}`);
  return res.text();
}
