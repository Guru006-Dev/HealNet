import axios from 'axios'
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPage } from '../../test/renderPage'
import HospitalsPage from '../HospitalsPage'

vi.mock('../../components/layout/AppLayout', () => ({ default: ({ children }) => children }))

afterEach(() => vi.restoreAllMocks())

describe('HospitalsPage', () => {
    it('lists hospitals with their shared-experience counts', async () => {
        vi.spyOn(axios, 'get').mockResolvedValue({ data: [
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
        vi.spyOn(axios, 'get').mockResolvedValue({ data: [] })
        renderPage(<HospitalsPage />)
        expect(await screen.findByText(/No hospitals yet/)).toBeTruthy()
    })

    it('has no buttons that do nothing', async () => {
        vi.spyOn(axios, 'get').mockResolvedValue({ data: [] })
        renderPage(<HospitalsPage />)
        await screen.findByText(/No hospitals yet/)
        expect(screen.queryByRole('button', { name: /Generate Report|Cardiology/ })).toBeNull()
    })
})
