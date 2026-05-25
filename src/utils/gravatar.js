/**
 * Gravatar utility for generating profile picture URLs from email addresses.
 *
 * @param {string} email - User's email address
 * @param {Object} [options] - Optional: { size: number, default: string }
 *   - size: 1-2048 (default 80)
 *   - default: 'identicon' | 'mp' | 'monsterid' | 'retro' | 'robohash' | '404' | 'blank'
 * @returns {Promise<string|null>} Gravatar URL or null if email is invalid or hash generation fails
 */
export async function getGravatarUrl(email, options = {}) {
  const { size = 80, default: defaultImg = 'retro' } = options

  const trimmed = (email || '').trim().toLowerCase()
  if (!trimmed) return null

  const hash = await hashEmail(trimmed)
  if (!hash) return null

  const params = new URLSearchParams({ s: size, d: defaultImg })
  return `https://gravatar.com/avatar/${hash}?${params}`
}

/**
 * Creates SHA-256 hash of email for Gravatar.
 * Uses Web Crypto API to generate a hash of the email.
 * Returns the hash as a hexadecimal string.
 */
async function hashEmail(email) {
  try {
    const encoder = new TextEncoder()
    const data = encoder.encode(email)
    const hashBuffer = await crypto.subtle.digest('SHA-256', data)
    const hashArray = Array.from(new Uint8Array(hashBuffer))
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
  } catch {
    return null
  }
}
