import katex from 'katex';

export function stripHtmlPlain(str: unknown): string {
  return String(str ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeHtmlBasic(raw: string): string {
  let clean = String(raw || '');
  let prev = '';
  // Loop until fixed point to prevent nested tag reconstruction bypasses
  for (let i = 0; i < 4 && clean !== prev; i++) {
    prev = clean;
    clean = clean
      .replace(/<(script|style|svg|math|iframe|object|embed|noscript|template|textarea|select)[\s\S]*?>[\s\S]*?<\/\1>/gi, '')
      .replace(/<\/?(script|style|svg|math|iframe|object|embed|form|input|button|meta|link|base|noscript|template|frame|frameset|applet|audio|video|source|track)\b[^>]*>/gi, '')
      .replace(/(?:[\s/]+)on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/(?:[\s/]+)srcdoc\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/(href|src|action|formaction|xlink:href|poster)\s*=\s*(["'])\s*(?:javascript|vbscript):[^"']*\2/gi, '$1=$2#$2')
      .replace(/(href|src|action|formaction|xlink:href|poster)\s*=\s*(?:javascript|vbscript):[^\s>]*/gi, '$1="#"')
      .replace(/(href|src|action|formaction|xlink:href|poster)\s*=\s*(["'])\s*data:(?!image\/(?:png|jpe?g|gif|webp|bmp|ico);base64,)[^"']*\2/gi, '$1=$2#$2')
      .replace(/(href|src|action|formaction|xlink:href|poster)\s*=\s*data:(?!image\/(?:png|jpe?g|gif|webp|bmp|ico);base64,)[^\s>]*/gi, '$1="#"');
  }
  return clean;
}

/**
 * Renders sanitized rich HTML with inline ($...$) and display ($$...$$) KaTeX math.
 */
export function renderRichContentHtml(raw: string): string {
  if (!raw) return '';
  let safe = sanitizeHtmlBasic(String(raw));

  // Display math $$...$$
  safe = safe.replace(/\$\$([\s\S]+?)\$\$/g, (_match, expr: string) => {
    try {
      return katex.renderToString(stripHtmlPlain(expr), {
        displayMode: true,
        throwOnError: false,
      });
    } catch {
      return expr;
    }
  });

  // Inline math $...$
  safe = safe.replace(/\$([^$\n]+?)\$/g, (_match, expr: string) => {
    try {
      return katex.renderToString(stripHtmlPlain(expr), {
        displayMode: false,
        throwOnError: false,
      });
    } catch {
      return expr;
    }
  });

  return safe;
}
