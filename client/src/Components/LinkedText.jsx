/**
 * Shows text with any web addresses in it turned into clickable links, for community posts, comments and the
 * homepage feed.
 *
 * **Module name:** client/Components/LinkedText  
 * **Programmer(s):** Shafayat Ahmed Khan Chowdhury  
 * **Date:** 2026-12-07
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `LinkedText({ text })`: input a post or comment's text; output the text with each URL as a link that opens
 *   in a new tab.
 * - `splitTrailingPunctuation(raw)` (private) -> `{ url, trailing }`, so a period or closing bracket after a link
 *   isn't part of it.
 * - `toSafeHref(url)` (private) -> a full http(s) link, or null for anything else.
 *
 * **Algorithm / design choice:**
 *
 * A regular expression finds the URLs, and only http and https links are made clickable (with
 * rel="noopener noreferrer"), so text in a post can't turn into a script link. The text is built as React
 * elements, never as HTML.
 *
 * @module client/Components/LinkedText
 * @author Shafayat Ahmed Khan Chowdhury
 * @since 2026-12-07
 */
const URL_PATTERN = /(https?:\/\/[^\s<]+|www\.[^\s<]+)/gi

const countChar = (str, ch) => {
  let count = 0
  for (let i = 0; i < str.length; i += 1) {
    if (str[i] === ch) count += 1
  }
  return count
}

const splitTrailingPunctuation = (raw) => {
  let url = raw
  let trailing = ''

  while (url.length > 0) {
    const last = url[url.length - 1]
    if ('.,!?;:"\''.includes(last)) {
      trailing = last + trailing
      url = url.slice(0, -1)
      continue
    }
    if (last === ')' && countChar(url, ')') > countChar(url, '(')) {
      trailing = last + trailing
      url = url.slice(0, -1)
      continue
    }
    if (last === ']' && countChar(url, ']') > countChar(url, '[')) {
      trailing = last + trailing
      url = url.slice(0, -1)
      continue
    }
    break
  }

  return { url, trailing }
}

const toSafeHref = (url) => {
  const candidate = /^https?:\/\//i.test(url) ? url : `https://${url}`
  try {
    const parsed = new URL(candidate)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href
    }
  } catch {
    // Ignore malformed URLs and fall back to plain text
  }
  return null
}

function LinkedText({ text }) {
  if (!text) return null

  const source = String(text)
  const regex = new RegExp(URL_PATTERN.source, 'gi')
  const nodes = []
  let lastIndex = 0
  let match

  while ((match = regex.exec(source)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(source.slice(lastIndex, match.index))
    }

    const raw = match[0]
    const { url, trailing } = splitTrailingPunctuation(raw)
    const href = url ? toSafeHref(url) : null

    if (href) {
      nodes.push(
        <a
          key={`${match.index}-${href}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="dc-inline-link"
        >
          {url}
        </a>
      )
      if (trailing) nodes.push(trailing)
    } else {
      nodes.push(raw)
    }

    lastIndex = match.index + raw.length
  }

  if (nodes.length === 0) {
    return text
  }

  if (lastIndex < source.length) {
    nodes.push(source.slice(lastIndex))
  }

  return nodes
}

export default LinkedText
