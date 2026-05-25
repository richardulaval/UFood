import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import VisitModal from '../VisitModal.vue'
import { useVisitModal } from '@/composables/useVisitModal'

vi.mock('vue-router', () => ({
  useRouter: vi.fn(() => ({ push: vi.fn() })),
}))

vi.mock('@/api/Visits', () => ({
  createVisit: vi.fn(),
}))

vi.mock('@/api/User', () => ({
  getUserId: vi.fn(() => 'user-1'),
}))

describe('VisitModal', () => {
  beforeEach(() => {
    const { openModal } = useVisitModal()
    openModal('rest-1', 'Sushi Place')
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('shows a date error when submitting without a date', async () => {
    const wrapper = mount(VisitModal)

    const submitBtn = wrapper.findAll('button').find((b) => b.text() === 'Submit')
    await submitBtn.trigger('click')

    expect(wrapper.text()).toContain('Date is required')
    wrapper.unmount()
  })

  it('shows a rating error when submitting with a valid date but no rating', async () => {
    const wrapper = mount(VisitModal)

    const today = new Date().toISOString().split('T')[0]
    await wrapper.find('input[type="date"]').setValue(today)

    const submitBtn = wrapper.findAll('button').find((b) => b.text() === 'Submit')
    await submitBtn.trigger('click')

    expect(wrapper.text()).toContain('Please select a rating between 1 and 5')
    wrapper.unmount()
  })
})
