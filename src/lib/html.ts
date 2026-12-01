// News text is HTML. Only this allow-list is ever put in the page (the C# view printed it unchecked).
const TAGS = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'UL', 'OL', 'LI', 'A', 'SPAN', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'TABLE', 'TBODY', 'THEAD', 'TR', 'TD', 'TH', 'IMG', 'HR'])
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'NOSCRIPT', 'SVG', 'MATH'])

export function cleanHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const walk = (el: Element) => {
    for (const c of [...el.children]) {
      if (DROP.has(c.tagName.toUpperCase())) { c.remove(); continue }
      walk(c)
      if (!TAGS.has(c.tagName)) { c.replaceWith(...c.childNodes); continue }
      for (const a of [...c.attributes]) {
        const ok = (a.name === 'href' && c.tagName === 'A' && /^(https?:|mailto:|\/(?!\/))/i.test(a.value.trim()))
          || (a.name === 'src' && c.tagName === 'IMG' && /^(https?:|data:image\/(png|jpe?g|gif|webp);|\/(?!\/))/i.test(a.value.trim()))
          || ['alt', 'title', 'colspan', 'rowspan'].includes(a.name)
        if (!ok) c.removeAttribute(a.name)
      }
      if (c.tagName === 'A') c.setAttribute('rel', 'noopener noreferrer')
    }
  }
  walk(doc.body)
  return doc.body.innerHTML
}

/** HttpUtility.HtmlDecode */
export const htmlDecode = (s: string) => new DOMParser().parseFromString(s, 'text/html').documentElement.textContent ?? ''
/** Older rows hold encoded HTML ("&lt;p&gt;"), newer ones hold HTML. */
export const newsHtml = (s: string) => cleanHtml(/&lt;/.test(s) && !/<\w/.test(s) ? htmlDecode(s) : s)
export const imageUrl = (s: string) => (/^(https?:\/\/|data:image\/|\/(?!\/))/i.test(s.trim()) ? s.trim() : '')
