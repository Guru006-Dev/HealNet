import axios from 'axios'
import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPage } from '../../test/renderPage'
import HospitalsPage from '../HospitalsPage'

vi.mock('../../components/layout/AppLayout', () => ({ default: ({ children }) => children }))

afterEach(() => vi.restoreAllMocks())

// Answers the page's two requests: the condition list and the hospital list
const mockApi = ({ hospitals = [], conditions = [] } = {}) => vi.spyOn(axios, 'get').mockImplementation(async (url, config) => ({
    data: url.endsWith('/conditions') ? conditions : typeof hospitals === 'function' ? hospitals(config?.params?.condition) : hospitals,
}))

describe('HospitalsPage', () => {
    it('lists hospitals with their shared-experience counts', async () => {
        mockApi({ hospitals: [
            { _id: 'h1', name: 'AIIMS', city: 'New Delhi', cases: 22, score: 77 },
            { _id: 'h2', name: 'Kauvery Hospital', city: 'Coimbatore', cases: 0, score: null },
        ] })
        renderPage(<HospitalsPage />)
        expect(screen.getByText('Loading hospitals...')).toBeTruthy()
        expect(await screen.findByText('AIIMS')).toBeTruthy()
        expect(screen.getByText(/22 shared experiences/)).toBeTruthy()
        expect(screen.getByText(/No shared experiences yet/)).toBeTruthy()
    })

    it('says so when there are no hospitals', async () => {
        mockApi()
        renderPage(<HospitalsPage />)
        expect(await screen.findByText(/No hospitals yet/)).toBeTruthy()
    })

    it('has no buttons that do nothing', async () => {
        mockApi()
        renderPage(<HospitalsPage />)
        await screen.findByText(/No hospitals yet/)
        expect(screen.queryByRole('button', { name: /Generate Report|Cardiology/ })).toBeNull()
    })

    it('ranks hospitals for the condition picked', async () => {
        const get = mockApi({
            conditions: [{ condition: 'Migraine', cases: 12 }, { condition: 'Asthma', cases: 1 }],
            hospitals: (condition) => condition === 'Migraine'
                ? [{ _id: 'h2', name: 'AIIMS', city: 'Delhi', cases: 7, score: 86 }]
                : [{ _id: 'h1', name: 'Apollo', city: 'Chennai', cases: 4, score: 50 }, { _id: 'h2', name: 'AIIMS', city: 'Delhi', cases: 8, score: 88 }],
        })
        renderPage(<HospitalsPage />)
        await screen.findByText('Apollo')

        const picker = await screen.findByLabelText('Condition')
        expect(within(picker).getByRole('option', { name: 'Migraine (12)' })).toBeTruthy()
        fireEvent.change(picker, { target: { value: 'Migraine' } })

        expect(await screen.findByText(/7 shared experiences for Migraine, 86% positive/)).toBeTruthy()
        expect(screen.queryByText('Apollo')).toBeNull()
        expect(get).toHaveBeenLastCalledWith('/api/hospitals/all', expect.objectContaining({ params: { condition: 'Migraine' } }))
    })

    it('says so when nobody has shared experiences for the condition', async () => {
        mockApi({ conditions: [{ condition: 'Asthma', cases: 1 }], hospitals: (c) => c ? [] : [{ _id: 'h1', name: 'Apollo', city: 'Chennai', cases: 1, score: 100 }] })
        renderPage(<HospitalsPage />)
        await screen.findByText('Apollo')
        fireEvent.change(await screen.findByLabelText('Condition'), { target: { value: 'Asthma' } })
        expect(await screen.findByText('No shared experiences for Asthma yet.')).toBeTruthy()
    })
})
