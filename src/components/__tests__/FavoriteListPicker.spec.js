import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import FavoriteListPicker from '../FavoriteListPicker.vue'

const apiMocks = vi.hoisted(() => ({
  getUserId: vi.fn(() => 'user-1'),
  getUserById: vi.fn(() => Promise.resolve({ id: 'user-1', email: 'tester@example.com' })),
  getUserFavorites: vi.fn(),
}))

vi.mock('@/api/User', () => ({
  getUserId: apiMocks.getUserId,
  getUserById: apiMocks.getUserById,
  getUserFavorites: apiMocks.getUserFavorites,
  createFavoriteList: vi.fn(),
  updateFavoriteList: vi.fn(),
}))

describe('FavoriteListPicker', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    apiMocks.getUserId.mockReturnValue('user-1')
    apiMocks.getUserById.mockResolvedValue({ id: 'user-1', email: 'tester@example.com' })
  })

  it('renders the empty state when the user has no favorite lists', async () => {
    apiMocks.getUserFavorites.mockResolvedValue({ items: [] })

    const wrapper = mount(FavoriteListPicker, {
      props: {
        open: true,
        restaurantId: 'rest-1',
        restaurantName: 'Sushi Place',
      },
    })

    await flushPromises()

    expect(wrapper.text()).toContain('Add "Sushi Place" to your lists')
    expect(wrapper.text()).toContain("You don't have any lists yet.")
    expect(wrapper.text()).toContain('Create your first list')
  })

  it('renders the existing favorite lists with the right names and checked state', async () => {
    apiMocks.getUserFavorites.mockResolvedValue({
      items: [
        {
          id: 'list-1',
          name: 'Best picks',
          restaurants: [{ id: 'rest-1' }],
        },
        {
          id: 'list-2',
          name: 'To try',
          restaurants: [{ id: 'rest-2' }],
        },
      ],
    })

    const wrapper = mount(FavoriteListPicker, {
      props: {
        open: true,
        restaurantId: 'rest-1',
        restaurantName: 'Sushi Place',
      },
    })

    await flushPromises()

    const checkboxes = wrapper.findAll('input[type="checkbox"]')

    expect(wrapper.text()).toContain('Best picks')
    expect(wrapper.text()).toContain('To try')
    expect(checkboxes).toHaveLength(2)
    expect(checkboxes[0].element.checked).toBe(true)
    expect(checkboxes[1].element.checked).toBe(false)
  })

  it('does not fetch user data when mounted closed and logged out', async () => {
    apiMocks.getUserId.mockReturnValue(undefined)

    mount(FavoriteListPicker, {
      props: {
        open: false,
        restaurantId: 'rest-1',
        restaurantName: 'Sushi Place',
      },
    })

    await flushPromises()

    expect(apiMocks.getUserById).not.toHaveBeenCalled()
    expect(apiMocks.getUserFavorites).not.toHaveBeenCalled()
  })
})
