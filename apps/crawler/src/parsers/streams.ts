import { parse } from "parse5";

const EXTS = /\\.(?:m3u8?|pls)(?:[?#]|$)/i;
const STREAM = /(?:\\/stream(?:\\/|[?#]|$)|\\/listen(?:\\/|[?#]|$)|\\/live(?:\\/|[?#]|$))/i;
const MEDIA = /\\.(?:mp3|aac|ogg|opus)(?:[?#]|$)/i;
const MAX_PLAYLIST_LINES = 300;

interface HtmlNode {
  tagName?: string;
  attrs?: Array<{ name: string; value: string }>;
  childNodes?: HtmlNode[];
  parentNode?: HtmlNode | null;
}

export function safePublicHttpUrl(raw: string, base?: string): string | null {
  try {
    if (raw.length > 2048 || /[\\u0000-\\u001f\\u007f]/.test(raw)) return null;
    const url = new URL(raw.trim(), base);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || /%40/i.test(url.host)) return null;
    if (/^\\d+$/i.test(url.hostname) || /^0x[0-9a-f]+$/i.test(url.hostname)) return null;
    if (!url.hostname || /^(localhost|.*\\.localhost|.*\\.local)$/i.test(url.hostname)) return null;
    if (/^(?:127\\.|10\\.|0\\.|169\\.254\\.|192\\.168\\.|172\\.(?:1[6-9]|2\\d|3[01])\\.)/.test(url.hostname)) return null;
    if (url.hostname === "[::1]" || url.hostname === "[::]" || /^(?:0\\.|100\\.(?:6[4-9]|[7-9]\\d|1[01]\\d|12[0-7])\\.|198\\.(?:18|19)\\.|22[4-9]\\.|23\\d\\.|24\\d\\.|25\\d\\.)/.test(url.hostname)) return null;
    if (/(?:^|\\.)internal\\.?$/i.test(url.hostname)) return null;
    if (/(?:^|\\.)lan\\.?$/i.test(url.hostname)) return null;
    if (/(?:^|\\.)home\\.arpa\\.?$/i.test(url.hostname)) return null;
    if (/^(?:localhost|.*\\.localhost)\\.$/i.test(url.hostname)) return null;
    if (/\\.local\\.$/i.test(url.hostname)) return null;
    if (/^\\[f[cd][0-9a-f:]+\\]$/i.test(url.hostname)) return null;
    if (/^\\[fe[89ab][0-9a-f:]+\\]$/i.test(url.hostname)) return null;
    if (/^\\[ff[0-9a-f:]+\\]$/i.test(url.hostname)) return null;
    if (/^192\\.0\\.0\\./.test(url.hostname)) return null;
    if (/^(?:192\\.0\\.2\\.|198\\.51\\.100\\.|203\\.0\\.113\\.)/.test(url.hostname)) return null;
    if (/^\\[::ffff:/i.test(url.hostname)) return null;
    if (/^\\[2002:/i.test(url.hostname)) return null;
    if (/^\\[2001:0:/i.test(url.hostname)) return null;
    if (/^\\[fec[0-9a-f]:/i.test(url.hostname)||/^\\[fed[0-9a-f]:/i.test(url.hostname)||/^\\[fee[0-9a-f]:/i.test(url.hostname)||/^\\[fef[0-9a-f]:/i.test(url.hostname)) return null;
    if (/^\\[2001:db8:/i.test(url.hostname)) return null;
    if (/(?:^|\\.)onion\\.?$/i.test(url.hostname)) return null;
    if (/(?:^|\\.)invalid\\.?$/i.test(url.hostname)) return null;
    if (/(?:^|\\.)test\\.?$/i.test(url.hostname)) return null;
    if (/(?:^|\\.)alt\\.?$/i.test(url.hostname)) return null;
    if (/^192\\.88\\.99\\./.test(url.hostname)) return null;
    if (/^\\[64:ff9b:/i.test(url.hostname)) return null;
    url.hash = "";
    if (url.port && !["80","443","8000","8001","8080","8443","8888"].includes(url.port)) return null;
    return url.href;
  } catch { return null; }
}

function unique(urls: Array<string | null>): string[] {
  return [...new Set(urls.filter((url): url is string => Boolean(url)))];
}

function isInsideTag(node: HtmlNode, tagName: string): boolean {
  let parent = node.parentNode;
  while (parent) {
    if (parent.tagName?.toLowerCase() === tagName) return true;
    parent = parent.parentNode;
  }
  return false;
}

export function parsePublicStreams(html: string, pageUrl: string): string[] {
  if (html.length > 524288) return [];
  const document = parse(html) as unknown as HtmlNode;
  const found: Array<string | null> = [];

  const visit = (node: HtmlNode): void => {
    const tag = node.tagName?.toLowerCase();
    if (tag === "audio" || tag === "a" || tag === "link" || (tag === "source" && isInsideTag(node, "audio") && !isInsideTag(node, "video"))) {
      const attribute = tag === "audio" || tag === "source" ? "src" : "href";
      const raw = node.attrs?.find(attr => attr.name === attribute)?.value;
      if (raw) {
        const candidate = safePublicHttpUrl(raw, pageUrl);
        const isMediaTag = tag === "audio" || tag === "source";
        if (candidate && (isMediaTag || EXTS.test(candidate) || MEDIA.test(candidate) || STREAM.test(candidate))) found.push(candidate);
      }
    }
    for (const child of node.childNodes ?? []) visit(child);
  };
  visit(document);

  // Extract URLs from public player configuration and inline markup; no JS execution.
  const textUrls = html.match(/https?:\\/\\/[^\\s"'<>\\\\]+/gi) ?? [];
  for (const raw of textUrls.slice(0, 500)) {
    const candidate = safePublicHttpUrl(raw.replace(/&amp;/g, "&"));
    if (candidate && (EXTS.test(candidate) || MEDIA.test(candidate) || STREAM.test(candidate))) found.push(candidate);
  }
  return unique(found).slice(0, 100);
}

export function parsePlaylist(content: string, playlistUrl: string): string[] {
  if (content.length > 131072) return [];
  const lines = content.split(/\\r?\\n/).slice(0, MAX_PLAYLIST_LINES);
  const isPls = /\\[playlist\\]/i.test(content.slice(0, 200));
  const candidates = lines.flatMap(line => {
    const clean = line.trim();
    if (!clean || clean.startsWith("#")) return [];
    const value = isPls ? (/^File\\d+\\s*=\\s*(.+)$/i.exec(clean)?.[1] ?? null) : clean;
    if (!value) return [];
    return [safePublicHttpUrl(value, playlistUrl)];
  });
  return unique(candidates).slice(0, 100);
}
