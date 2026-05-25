import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi, afterEach } from 'vitest'
import NavSidePanel from '../NavSidePanel.vue'

vi.mock('@/api/User', () => ({
  getUserId: vi.fn(() => 'user-1'),
  getUserById: vi.fn(() =>
    Promise.resolve({ id: 'user-1', name: 'Tester', email: 'tester@example.com' }),
  ),
  getUserFavorites: vi.fn(() => Promise.resolve({ items: [] })),
}))

vi.mock('@/api/Favorites', () => ({
  createFavoriteList: vi.fn(),
  deleteFavoriteList: vi.fn(),
  updateFavoriteList: vi.fn(),
  getFavoriteListById: vi.fn(),
}))

describe('NavSidePanel', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('renders Lists heading and Recently Visited', async () => {
    const wrapper = mount(NavSidePanel, {
      props: { isOwner: false, viewRecent: true },
    })
    await flushPromises()

    expect(wrapper.get('h2').text()).toBe('Lists')
    expect(wrapper.text()).toContain('Recently Visited')

    wrapper.unmount()
  })

  it('shows Add list when user is owner', async () => {
    const wrapper = mount(NavSidePanel, {
      props: { isOwner: true, viewRecent: true },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Add list')

    wrapper.unmount()
  })
})
