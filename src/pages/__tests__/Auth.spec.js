import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import Auth from '../Auth.vue'
import { useAuth } from '@/composables/useAuth'
import { useRouter } from 'vue-router'

vi.mock('@/composables/useAuth', () => ({
  useAuth: vi.fn(),
}))

vi.mock('vue-router', () => ({
  useRouter: vi.fn(),
}))

describe('Auth.vue', () => {
  let mockLoginInstance
  let mockSignupInstance
  let mockRouterPush

  beforeEach(() => {
    vi.clearAllMocks()

    mockLoginInstance = vi.fn()
    mockSignupInstance = vi.fn()
    mockRouterPush = vi.fn()

    useAuth.mockReturnValue({
      login: mockLoginInstance,
      signup: mockSignupInstance,
      isAuthLoading: { value: false },
    })

    useRouter.mockReturnValue({
      push: mockRouterPush,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  const testUser = {
    name: 'John Doe',
    email: 'john.doe@gmail.com',
    password: 'password',
  }

  const getEmailInput = (wrapper) => wrapper.find('input[placeholder="john.doe@gmail.com"]')
  const getPasswordInput = (wrapper) => wrapper.find('input[type="password"]')
  const getNameInput = (wrapper) => wrapper.find('input[placeholder="John Doe"]')
  const getSubmitButton = (wrapper) => wrapper.find('button[type="submit"]')
  const getToggleLink = (wrapper) => wrapper.find('a')
  const getErrorNotification = (wrapper) => wrapper.find('.notification.is-danger')

  it('renders login form', () => {
    const wrapper = mount(Auth)

    expect(getEmailInput(wrapper).exists()).toBe(true)
    expect(getPasswordInput(wrapper).exists()).toBe(true)
    expect(getSubmitButton(wrapper).text()).toBe('Login')
  })

  it('switches to signup mode when toggle link is clicked', async () => {
    const wrapper = mount(Auth)

    await getToggleLink(wrapper).trigger('click')

    expect(getNameInput(wrapper).exists()).toBe(true)
    expect(getEmailInput(wrapper).exists()).toBe(true)
    expect(getPasswordInput(wrapper).exists()).toBe(true)
    expect(getSubmitButton(wrapper).text()).toBe('Sign Up')
  })

  it('redirects to Home on successful login', async () => {
    mockLoginInstance.mockResolvedValue({ success: true })
    const wrapper = mount(Auth)
    await getEmailInput(wrapper).setValue(testUser.email)
    await getPasswordInput(wrapper).setValue(testUser.password)

    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(mockLoginInstance).toHaveBeenCalledWith(testUser.email, testUser.password)
    expect(mockRouterPush).toHaveBeenCalledWith({ name: 'Home' })
  })

  it('displays error message on failed login', async () => {
    const errorMsg = 'Invalid email or password'
    mockLoginInstance.mockResolvedValue({ success: false, error: errorMsg })
    const wrapper = mount(Auth)
    await getEmailInput(wrapper).setValue(testUser.email)
    await getPasswordInput(wrapper).setValue('wrongpassword')

    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(getErrorNotification(wrapper).text()).toContain(errorMsg)
  })

  it('shows success message on successful signup', async () => {
    mockSignupInstance.mockResolvedValue({ success: true })
    const wrapper = mount(Auth)
    await getToggleLink(wrapper).trigger('click')
    await getNameInput(wrapper).setValue(testUser.name)
    await getEmailInput(wrapper).setValue(testUser.email)
    await getPasswordInput(wrapper).setValue(testUser.password)

    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(mockSignupInstance).toHaveBeenCalledWith(
      testUser.name,
      testUser.email,
      testUser.password,
    )
    expect(getSubmitButton(wrapper).text()).toBe('Login')
    expect(wrapper.find('.notification').text()).toContain(
      'Account created successfully! Please log in.',
    )
  })

  it('displays error message on failed signup', async () => {
    const errorMsg = 'Failed to create account.'
    mockSignupInstance.mockResolvedValue({ success: false, error: errorMsg })
    const wrapper = mount(Auth)
    await getToggleLink(wrapper).trigger('click')
    await getNameInput(wrapper).setValue(testUser.name)
    await getEmailInput(wrapper).setValue('existing@example.com')
    await getPasswordInput(wrapper).setValue(testUser.password)

    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(getErrorNotification(wrapper).text()).toContain(errorMsg)
  })
})
