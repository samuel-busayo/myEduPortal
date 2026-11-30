// ── HTML Sanitisation via DOMPurify ──────────────────────────────────────────
// Strips XSS vectors from contentEditable output before saving and rendering.

import DOMPurify from "dompurify";

/**
 * Sanitise HTML from the Word Processor before saving.
 * Allows standard formatting tags but strips scripts, event handlers, etc.
 */
export function sanitizeWordHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "p", "br", "div", "span", "h1", "h2", "h3", "h4", "h5", "h6",
      "b", "strong", "i", "em", "u", "s", "strike", "del",
      "sub", "sup", "blockquote", "pre", "code",
      "ul", "ol", "li",
      "table", "thead", "tbody", "tfoot", "tr", "th", "td",
      "a", "img", "hr",
      "font",  // legacy from execCommand
    ],
    ALLOWED_ATTR: [
      "style", "class", "href", "target", "rel",
      "src", "alt", "width", "height",
      "border", "cellpadding", "cellspacing",
      "colspan", "rowspan",
      "color", "size", "face",  // legacy font attrs
      "align", "valign",
    ],
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: ["script", "iframe", "object", "embed", "form", "input", "textarea", "select", "button"],
    FORBID_ATTR: ["onerror", "onclick", "onload", "onmouseover", "onfocus", "onblur"],
  });
}

/**
 * Strict sanitisation for examiner rendering — even more conservative.
 */
export function sanitizeForViewer(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "p", "br", "div", "span", "h1", "h2", "h3", "h4", "h5", "h6",
      "b", "strong", "i", "em", "u", "s", "strike", "del",
      "sub", "sup", "blockquote", "pre", "code",
      "ul", "ol", "li",
      "table", "thead", "tbody", "tfoot", "tr", "th", "td",
      "img", "hr",
      "font",
    ],
    ALLOWED_ATTR: [
      "style", "class",
      "src", "alt", "width", "height",
      "border", "cellpadding", "cellspacing",
      "colspan", "rowspan",
      "color", "size", "face",
      "align", "valign",
    ],
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: ["script", "iframe", "object", "embed", "form", "input", "textarea", "select", "button", "a"],
    FORBID_ATTR: ["onerror", "onclick", "onload", "onmouseover", "onfocus", "onblur", "href"],
  });
}
