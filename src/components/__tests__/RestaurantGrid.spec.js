import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import RestaurantGrid from '../RestaurantGrid.vue'

vi.mock('@/composables/useVisitModal', () => ({
  useVisitModal: () => ({
    openModal: vi.fn(),
  }),
}))

const baseProps = {
  restaurants: [],
  pageNumber: 0,
  totalRestaurants: 0,
  limitPerPage: 10,
}

describe('RestaurantGrid', () => {
  it('renders restaurant name when restaurants are provided', () => {
    const wrapper = mount(RestaurantGrid, {
      props: {
        ...baseProps,
        totalRestaurants: 1,
        restaurants: [
          {
            id: 'r1',
            name: 'Test Bistro',
            rating: 3,
            price_range: 2,
            genres: ['Italian'],
            pictures: ['https://example.com/photo.jpg'],
          },
        ],
      },
      global: {
        stubs: { RouterLink: RouterLinkStub },
      },
    })

    expect(wrapper.text()).toContain('Test Bistro')
  })

  it('shows empty message when there are no restaurants', () => {
    const wrapper = mount(RestaurantGrid, {
      props: {
        ...baseProps,
        restaurants: [],
        totalRestaurants: 0,
      },
      global: {
        stubs: { RouterLink: RouterLinkStub },
      },
    })

    expect(wrapper.text()).toContain('No restaurant found')
  })
})
