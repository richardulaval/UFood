import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import UserCard from '@/components/UserCard.vue'

const users = [
  {
    id: 1,
    name: 'John',
    avatarUrl:
      'https://images.unsplash.com/photo-1546961329-78bef0414d7c?q=80&w=687&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D',
  },
]

describe('UserCard', () => {
  it('renders username and avatar', () => {
    const wrapper = mount(UserCard, {
      props: {
        canEdit: false,
        users: users,
        pageNumber: 0,
        totalUsers: 1,
      },
      global: {
        stubs: { RouterLink: RouterLinkStub },
      },
    })

    expect(wrapper.text()).toContain('John')
    const img = wrapper.get('img')
    expect(img.attributes('src')).toBe(
      'https://images.unsplash.com/photo-1546961329-78bef0414d7c?q=80&w=687&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D',
    )
  })

  it('renders "Unknown user" if username is missing', () => {
    const wrapper = mount(UserCard, {
      props: {
        canEdit: false,
        users: [
          {
            id: 1,
            avatarUrl:
              'https://images.unsplash.com/photo-1546961329-78bef0414d7c?q=80&w=687&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D',
          },
        ],
        pageNumber: 0,
        totalUsers: 1,
      },
      global: {
        stubs: { RouterLink: RouterLinkStub },
      },
    })

    expect(wrapper.text()).toContain('Unknown user')
  })

  it('renders delete button when canEdit is true', () => {
    const wrapper = mount(UserCard, {
      props: {
        canEdit: true,
        users: users,
        pageNumber: 0,
        totalUsers: 1,
      },
      global: {
        stubs: { RouterLink: RouterLinkStub },
      },
    })

    expect(wrapper.find('.button-delete').exists()).toBe(true)
  })

  it('hides delete button when canEdit is false', () => {
    const wrapper = mount(UserCard, {
      props: {
        canEdit: false,
        users: users,
        pageNumber: 0,
        totalUsers: 1,
      },
      global: {
        stubs: { RouterLink: RouterLinkStub },
      },
    })

    expect(wrapper.find('.button-delete').exists()).toBe(false)
  })

  it('emits remove-user-from-following when delete is clicked', async () => {
    const wrapper = mount(UserCard, {
      props: {
        canEdit: true,
        users: users,
        pageNumber: 0,
        totalUsers: 1,
      },
      global: {
        stubs: { RouterLink: RouterLinkStub },
      },
    })

    await wrapper.find('.button-delete').trigger('click')
    expect(wrapper.emitted('remove-user-from-following')).toBeTruthy()
    expect(wrapper.emitted('remove-user-from-following')[0]).toEqual([1])
  })

  it('emits update-page when next-button is clicked', async () => {
    const wrapper = mount(UserCard, {
      props: {
        canEdit: false,
        users: users,
        pageNumber: 0,
        totalUsers: 20,
      },
      global: {
        stubs: { RouterLink: RouterLinkStub },
      },
    })

    const buttons = wrapper.findAll('.grid-pagination button')
    await buttons[1].trigger('click')
    expect(wrapper.emitted('update-page')).toBeTruthy()
    expect(wrapper.emitted('update-page')[0]).toEqual([1])
  })

  it('emits update-page when previous button is clicked', async () => {
    const wrapper = mount(UserCard, {
      props: {
        canEdit: false,
        users: users,
        pageNumber: 1,
        totalUsers: 20,
      },
      global: {
        stubs: { RouterLink: RouterLinkStub },
      },
    })

    const buttons = wrapper.findAll('.grid-pagination button')
    await buttons[0].trigger('click')
    expect(wrapper.emitted('update-page')).toBeTruthy()
    expect(wrapper.emitted('update-page')[0]).toEqual([0])
  })
})
