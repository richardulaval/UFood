import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import RestaurantPhotoCarousel from '../RestaurantPhotoCarousel.vue'

const swiperStub = {
  props: ['slidesPerView', 'loop'],
  template:
    '<div class="swiper-stub" :data-slides-per-view="slidesPerView" :data-loop="String(loop)"><slot /></div>',
}
const swiperSlideStub = { template: '<div class="swiper-slide-stub"><slot /></div>' }

describe('RestaurantPhotoCarousel', () => {
  it('renders Photos heading', () => {
    const wrapper = mount(RestaurantPhotoCarousel, {
      global: {
        stubs: {
          Swiper: swiperStub,
          SwiperSlide: swiperSlideStub,
        },
      },
    })

    expect(wrapper.text()).toContain('Photos')
  })

  it('renders one image per photo with alt text', () => {
    const wrapper = mount(RestaurantPhotoCarousel, {
      props: {
        restaurantName: 'Cafe Central',
        photos: ['https://example.com/a.jpg', 'https://example.com/b.jpg'],
      },
      global: {
        stubs: {
          Swiper: swiperStub,
          SwiperSlide: swiperSlideStub,
        },
      },
    })

    const imgs = wrapper.findAll('img')
    expect(imgs).toHaveLength(2)
    expect(imgs[0].attributes('alt')).toBe('Cafe Central photo 1')
    expect(imgs[1].attributes('alt')).toBe('Cafe Central photo 2')
  })

  it('disables loop when there are not enough photos', () => {
    const wrapper = mount(RestaurantPhotoCarousel, {
      props: {
        restaurantName: 'Cafe Central',
        photos: ['https://example.com/a.jpg', 'https://example.com/b.jpg'],
      },
      global: {
        stubs: {
          Swiper: swiperStub,
          SwiperSlide: swiperSlideStub,
        },
      },
    })

    const swiper = wrapper.get('.swiper-stub')
    expect(swiper.attributes('data-slides-per-view')).toBe('2')
    expect(swiper.attributes('data-loop')).toBe('false')
  })

  it('enables loop when there are more photos than slides per view', () => {
    const wrapper = mount(RestaurantPhotoCarousel, {
      props: {
        restaurantName: 'Cafe Central',
        photos: [
          'https://example.com/a.jpg',
          'https://example.com/b.jpg',
          'https://example.com/c.jpg',
          'https://example.com/d.jpg',
        ],
      },
      global: {
        stubs: {
          Swiper: swiperStub,
          SwiperSlide: swiperSlideStub,
        },
      },
    })

    const swiper = wrapper.get('.swiper-stub')
    expect(swiper.attributes('data-slides-per-view')).toBe('3')
    expect(swiper.attributes('data-loop')).toBe('true')
  })
})
