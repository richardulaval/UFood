import { onMounted, onBeforeUnmount } from 'vue'

export function clickOutsideToClose(refs, closeFn) {
  const handleClickOutside = (event) => {
    const target = event.target

    const clickedOutside = refs.every((r) => {
      const el = r?.value
      return !el || !el.contains(target)
    })

    if (clickedOutside) closeFn()
  }

  onMounted(() => document.addEventListener('click', handleClickOutside))
  onBeforeUnmount(() => document.removeEventListener('click', handleClickOutside))
}
