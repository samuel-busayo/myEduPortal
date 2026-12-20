const ALLOWED_TAGS = new Set([
    "p",
    "br",
    "b",
    "strong",
    "i",
    "em",
    "u",
    "s",
    "strike",
    "sub",
    "sup",
    "ul",
    "ol",
    "li",
    "h1",
    "h2",
    "h3",
    "h4",
    "blockquote",
    "pre",
    "code",
    "hr",
    "table",
    "thead",
    "tbody",
    "tfoot",
    "tr",
    "th",
    "td",
    "img",
    "span",
    "div",
    "a",
]);

const STRIP_TAG_WITH_BODY_RE =
    /<\s*(script|style|iframe|object|embed|applet|form|noscript|svg|math)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;

const STRIP_SINGLE_DANGEROUS_TAG_RE =
    /<\s*\/?\s*(script|style|iframe|object|embed|applet|form|input|button|select|textarea|meta|link|base)[^>]*>/gi;

function isSafeImageSrc(raw: string): boolean {
    const val = raw.trim();
    if (!val) return false;
    if (val.startsWith("/api/assets/files/") || val.startsWith("/uploads/")) return true;
    if (/^https:\/\/[^\s"'<>]+$/i.test(val)) return true;
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(val)) {
        return true;
    }
    return false;
}

function isSafeLinkHref(raw: string): boolean {
    const val = raw.trim();
    return /^https?:\/\/[^\s"'<>]+$/i.test(val) || /^mailto:[^\s"'<>]+$/i.test(val);
}

function sanitizeAttributeList(tag: string, rawAttrs: string): string {
    if (!rawAttrs) return "";
    const out: string[] = [];
    const attrRe = /([a-zA-Z0-9:-]+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let match: RegExpExecArray | null;
    while ((match = attrRe.exec(rawAttrs)) !== null) {
        const name = (match[1] || "").toLowerCase();
        const value = (match[2] ?? match[3] ?? match[4] ?? "").trim();

        if (!name || name.startsWith("on") || name === "style" || name === "srcdoc") {
            continue;
        }
        if (/javascript:|vbscript:|data:text\/html/i.test(value)) {
            continue;
        }

        if (tag === "a") {
            if (name === "href" && isSafeLinkHref(value)) {
                out.push(`href="${value.replace(/"/g, "&quot;")}" target="_blank" rel="noopener noreferrer"`);
            }
            continue;
        }

        if (tag === "img") {
            if (name === "src" && isSafeImageSrc(value)) {
                out.push(`src="${value.replace(/"/g, "&quot;")}"`);
            } else if (name === "alt") {
                out.push(`alt="${value.replace(/"/g, "&quot;").slice(0, 180)}"`);
            }
            continue;
        }

        if ((tag === "td" || tag === "th") && (name === "colspan" || name === "rowspan")) {
            const num = Math.max(1, Math.min(20, Number(value) || 1));
            out.push(`${name}="${num}"`);
            continue;
        }

        if (tag === "span" && (name === "data-formula" || name === "data-value")) {
            out.push(`${name}="${value.replace(/"/g, "&quot;").slice(0, 500)}"`);
            continue;
        }

        if (tag === "span" && name === "class" && value.split(/\s+/).includes("ql-formula")) {
            out.push(`class="ql-formula"`);
            continue;
        }

        if (name === "data-type" && /^[a-zA-Z0-9_-]{1,40}$/.test(value)) {
            out.push(`data-type="${value}"`);
        }
    }
    return out.length > 0 ? ` ${out.join(" ")}` : "";
}

/**
 * Deterministic server-side HTML sanitizer for lesson note sections.
 * Removes scripts, event handlers, embedded SVG/iframes, and unsafe URLs while preserving
 * TipTap formatting, KaTeX formula spans, tables, and safe instructional diagram images.
 */
export function sanitizeLessonNoteHtml(raw: unknown): string {
    if (typeof raw !== "string") return "";
    const trimmed = raw.trim();
    if (!trimmed) return "";

    const cleaned = trimmed
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(STRIP_TAG_WITH_BODY_RE, "")
        .replace(STRIP_SINGLE_DANGEROUS_TAG_RE, "");

    return cleaned.replace(/<\s*(\/?)\s*([a-zA-Z0-9-]+)([^>]*)>/g, (_full, slash, rawTag, attrs) => {
        const tag = String(rawTag || "").toLowerCase();
        if (!ALLOWED_TAGS.has(tag)) return "";
        if (slash === "/") {
            return `</${tag}>`;
        }
        const safeAttrs = sanitizeAttributeList(tag, String(attrs || ""));
        if (tag === "br" || tag === "hr") return `<${tag} />`;
        if (tag === "img") {
            if (!safeAttrs.includes('src="')) return "";
            return `<img${safeAttrs} />`;
        }
        return `<${tag}${safeAttrs}>`;
    });
}

export function stripHtmlToPlainText(html: unknown): string {
    if (typeof html !== "string") return "";
    return html
        .replace(/<\s*br\s*\/?>/gi, "\n")
        .replace(/<\s*\/\s*(p|div|li|tr|h[1-4]|blockquote)\s*>/gi, "\n")
        .replace(/<\s*(td|th)[^>]*>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .replace(/[ \t]{2,}/g, " ")
        .trim();
}

export function hasMeaningfulHtmlContent(html: unknown): boolean {
    if (typeof html !== "string") return false;
    if (stripHtmlToPlainText(html).length > 0) return true;
    return /<img[^>]+src=|data-formula=|data-value=/i.test(html);
}
