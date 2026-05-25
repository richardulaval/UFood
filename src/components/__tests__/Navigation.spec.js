import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const mocks = vi.hoisted(() => {
  const createMockRef = (initialValue) => {
    let inner = initialValue
    return {
      __v_isRef: true,
      get value() {
        return inner
      },
      set value(next) {
        inner = next
      },
    }
  }

  const currentUser = createMockRef(null)
  const route = { fullPath: '/' }

  return {
    currentUser,
    route,
    logout: vi.fn(),
    push: vi.fn(),
    userLocationLabel: createMockRef('Click to locate'),
    isLocatingUser: createMockRef(false),
    refreshUserLocation: vi.fn(),
    getRestaurants: vi.fn(),
    searchUsers: vi.fn(),
    getGravatarUrl: vi.fn(),
    getCurrentLocation: vi.fn(),
    getAddressFromCoordinates: vi.fn(),
    initNavbar: vi.fn(() => ({
      cleanup: vi.fn(),
      closeAll: vi.fn(),
    })),
  }
})

vi.mock('@/composables/useAuth', () => ({
  useAuth: () => ({
    currentUser: mocks.currentUser,
    logout: mocks.logout,
  }),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mocks.push,
  }),
  useRoute: () => mocks.route,
}))

vi.mock('@/api/Restaurant', () => ({
  getRestaurants: mocks.getRestaurants,
}))

vi.mock('@/api/User', () => ({
  searchUsers: mocks.searchUsers,
}))

vi.mock('@/utils/gravatar', () => ({
  getGravatarUrl: mocks.getGravatarUrl,
}))

vi.mock('@/composables/useUserLocation', () => ({
  useUserLocation: () => ({
    userLocationLabel: mocks.userLocationLabel,
    isLocatingUser: mocks.isLocatingUser,
    refreshUserLocation: mocks.refreshUserLocation,
  }),
}))

vi.mock('@/utils/GeoLocation.js', () => ({
  getCurrentLocation: mocks.getCurrentLocation,
  getAddressFromCoordinates: mocks.getAddressFromCoordinates,
}))

vi.mock('@/composables/initNavbar.js', () => ({
  initNavbar: mocks.initNavbar,
}))

vi.mock('@/composables/ClickOutsideToClose', () => ({
  clickOutsideToClose: vi.fn(),
}))

import Navigation from '../Navigation.vue'

function mountNavigation() {
  return mount(Navigation, {
    global: {
      stubs: {
        RouterLink: {
          name: 'RouterLink',
          props: ['to'],
          template: '<a><slot /></a>',
        },
        transition: false,
      },
    },
  })
}

async function runDebouncedSearch(wrapper, value) {
  const input = wrapper.get('input')
  await input.setValue(value)
  await vi.advanceTimersByTimeAsync(251)
  await flushPromises()
}

describe('Navigation (minimal)', () => {
  beforeEach(() => {
    vi.useFakeTimers()

    mocks.currentUser.value = null
    mocks.route.fullPath = '/'
    mocks.push.mockReset()
    mocks.logout.mockReset()
    mocks.userLocationLabel.value = 'Click to locate'
    mocks.isLocatingUser.value = false
    mocks.refreshUserLocation.mockReset()
    mocks.getRestaurants.mockReset()
    mocks.searchUsers.mockReset()
    mocks.getGravatarUrl.mockReset()
    mocks.getCurrentLocation.mockReset()
    mocks.getAddressFromCoordinates.mockReset()
    mocks.initNavbar.mockClear()

    mocks.getGravatarUrl.mockResolvedValue(null)
    mocks.getRestaurants.mockResolvedValue({ items: [] })
    mocks.searchUsers.mockResolvedValue({ items: [] })
  })

  afterEach(() => {
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('renders logged-out state with Login and restaurant-only placeholder', async () => {
    const wrapper = mountNavigation()
    await flushPromises()

    expect(wrapper.text()).toContain('Login')
    expect(wrapper.get('input').attributes('placeholder')).toBe('Search for restaurants')
  })

  it('renders logged-in state with user area and combined search placeholder', async () => {
    mocks.currentUser.value = {
      id: 'user-1',
      name: 'Alice',
      email: 'alice@example.com',
    }
    mocks.getGravatarUrl.mockResolvedValue('https://gravatar.test/alice')

    const wrapper = mountNavigation()
    await flushPromises()

    expect(wrapper.text()).toContain('Alice')
    expect(wrapper.get('input').attributes('placeholder')).toBe('Search for restaurants or users')
  })

  it('calls restaurant search after debounce and renders dropdown items', async () => {
    mocks.getRestaurants.mockResolvedValue({
      items: [{ id: 'r1', name: 'Sushi Place', genres: ['Japanese'] }],
    })

    const wrapper = mountNavigation()
    await runDebouncedSearch(wrapper, 'su')

    expect(mocks.getRestaurants).toHaveBeenCalledWith({
      q: 'su',
      page: 0,
      limit: 30,
    })
    expect(wrapper.find('.search-dropdown').exists()).toBe(true)
    expect(wrapper.text()).toContain('Sushi Place')
  })

  it('does not render user suggestions when logged out', async () => {
    mocks.getRestaurants.mockResolvedValue({ items: [] })
    mocks.searchUsers.mockResolvedValue({
      items: [{ id: 'u2', name: '"Bob"', email: '"bob@example.com"' }],
    })

    const wrapper = mountNavigation()
    await runDebouncedSearch(wrapper, 'bo')

    expect(mocks.searchUsers).toHaveBeenCalled()
    expect(wrapper.text()).not.toContain('Bob')
  })

  it('navigates to selected restaurant with keyboard Enter', async () => {
    mocks.getRestaurants.mockResolvedValue({
      items: [
        { id: 'r1', name: 'Sushi Place', genres: ['Japanese'] },
        { id: 'r2', name: 'Soup House', genres: ['Comfort'] },
      ],
    })

    const wrapper = mountNavigation()
    const input = wrapper.get('input')

    await runDebouncedSearch(wrapper, 'su')
    await input.trigger('keydown', { key: 'ArrowDown' })
    await input.trigger('keydown', { key: 'ArrowDown' })
    await input.trigger('keydown', { key: 'Enter' })
    await flushPromises()

    expect(mocks.push).toHaveBeenCalledWith({
      name: 'Restaurant',
      params: { name: 'r2' },
    })
  })
})
