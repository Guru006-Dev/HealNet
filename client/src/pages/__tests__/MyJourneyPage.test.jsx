import axios from 'axios'
import { fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderPage } from '../../test/renderPage'
import MyJourneyPage from '../MyJourneyPage'

vi.mock('../../components/layout/AppLayout', () => ({ default: ({ children }) => children }))

const ongoing = {
    _id: 'e1', condition: 'Migraine', hospital: 'Apollo', symptoms: [], treatment: 'Rest', outcome: 'ongoing',
    recoveryTime: '2 weeks', createdAt: '2026-01-01', outcomeHistory: [],
}
const saveOutcome = async (outcome) => {
    fireEvent.click(await screen.findByRole('button', { name: 'Update outcome' }))
    fireEvent.change(screen.getByRole('combobox'), { target: { value: outcome } })
    fireEvent.click(screen.getByRole('button', { name: 'Update Record' }))
}

beforeEach(() => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.spyOn(axios, 'get').mockResolvedValue({ data: [ongoing] })
})
afterEach(() => vi.restoreAllMocks())

describe('MyJourneyPage', () => {
    it('updates an ongoing entry and shows how it went', async () => {
        const put = vi.spyOn(axios, 'put').mockResolvedValue({ data: {
            ...ongoing, outcome: 'success', recoveryTime: '3 months',
            outcomeHistory: [{ outcome: 'ongoing', recoveryTime: '2 weeks', changedAt: '2026-04-01' }],
        } })
        renderPage(<MyJourneyPage />)
        await saveOutcome('success')

        expect(await screen.findByText(/Ongoing \(2 weeks\), until 1 Apr/)).toBeTruthy()
        expect(screen.getByText('Success (3 months), now')).toBeTruthy()
        expect(put.mock.calls[0][1].outcome).toBe('success')
        expect(screen.queryByRole('button', { name: 'Update Record' })).toBeNull()
    })

    it('keeps the form open with an error when saving fails', async () => {
        vi.spyOn(axios, 'put').mockRejectedValue(new Error('Network Error'))
        renderPage(<MyJourneyPage />)
        await saveOutcome('success')

        expect((await screen.findByRole('alert')).textContent).toContain('Network Error')
        expect(screen.getByRole('combobox').value).toBe('success')
    })
})
