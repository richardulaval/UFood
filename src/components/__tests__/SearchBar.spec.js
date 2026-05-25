import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import SearchBar from '../SearchBar.vue'

describe('SearchBar', () => {
  it('renders the default placeholder', () => {
    const wrapper = mount(SearchBar)

    const input = wrapper.get('input')
    expect(input.attributes('placeholder')).toBe('Search')
  })

  it('renders a custom placeholder', () => {
    const wrapper = mount(SearchBar, {
      props: {
        placeholder: 'Search for restaurants',
      },
    })

    const input = wrapper.get('input')
    expect(input.attributes('placeholder')).toBe('Search for restaurants')
  })

  it('reflects modelValue in the input', () => {
    const wrapper = mount(SearchBar, {
      props: {
        modelValue: 'pizza',
      },
    })

    expect(wrapper.get('input').element.value).toBe('pizza')
  })

  it('emits update:modelValue when the user types', async () => {
    const wrapper = mount(SearchBar, {
      props: {
        modelValue: '',
      },
    })

    await wrapper.get('input').setValue('sushi')

    expect(wrapper.emitted('update:modelValue')).toBeTruthy()
    expect(wrapper.emitted('update:modelValue')[0]).toEqual(['sushi'])
  })

  it('emits focus, blur and keydown events', async () => {
    const wrapper = mount(SearchBar)

    const input = wrapper.get('input')

    await input.trigger('focus')
    await input.trigger('keydown', { key: 'Enter' })
    await input.trigger('blur')

    expect(wrapper.emitted('focus')).toHaveLength(1)
    expect(wrapper.emitted('keydown')).toHaveLength(1)
    expect(wrapper.emitted('blur')).toHaveLength(1)
    expect(wrapper.emitted('keydown')[0][0].key).toBe('Enter')
  })
})
