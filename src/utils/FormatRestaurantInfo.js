export function formatRating(rating, maxStars = 5) {
  const fullStars = Math.floor(rating)
  const hasHalfStar = rating % 1 >= 0.5

  return Array.from({ length: maxStars }, (_, index) => {
    const starPosition = index + 1
    if (starPosition <= fullStars) {
      return 'fas fa-star accent'
    }
    if (starPosition === fullStars + 1 && hasHalfStar) {
      return 'fas fa-star-half-alt accent'
    }
    return 'far fa-star accent'
  })
}

export function formatPrice(price) {
  return '$'.repeat(price)
}

export function formatVisitDate(date) {
  if (!date) return ''
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}
