import axios from 'axios'
import { act, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPage } from '../../test/renderPage'
import { getPublicProfile } from '../../features/profile/profileSlice'
import ProfilePage from '../ProfilePage'

// The page is what's under test; the layout's own requests are not
vi.mock('../../components/layout/AppLayout', () => ({ default: ({ children }) => children }))

const profile = (overrides = {}) => ({
    user: { _id: 'u1', name: 'Asha Rao', username: 'asha', createdAt: '2026-01-01', contributorBadge: 'new', ...overrides },
    experiences: [],
})
const notFound = Object.assign(new Error('fail'), { response: { status: 404, data: { message: 'User not found' } } })
const open = (username) => renderPage(<ProfilePage />, { path: '/profile/:username', url: `/profile/${username}` })

afterEach(() => vi.restoreAllMocks())

describe('ProfilePage', () => {
    it('shows the profile once it loads', async () => {
        vi.spyOn(axios, 'get').mockResolvedValue({ data: profile() })
        open('asha')
        expect(screen.queryByText('Profile Not Found')).toBeNull()
        expect(await screen.findByText('Asha Rao')).toBeTruthy()
        expect(screen.queryByText('Profile Not Found')).toBeNull()
    })

    it('shows "Profile Not Found" for a missing profile', async () => {
        vi.spyOn(axios, 'get').mockRejectedValue(notFound)
        open('nobody')
        expect(await screen.findByText('Profile Not Found')).toBeTruthy()
    })

    it('loads the next profile after a missing one', async () => {
        const get = vi.spyOn(axios, 'get').mockRejectedValueOnce(notFound)
        const { store } = open('nobody')
        expect(await screen.findByText('Profile Not Found')).toBeTruthy()

        get.mockResolvedValueOnce({ data: profile() })
        await act(() => store.dispatch(getPublicProfile('asha')))
        expect(await screen.findByText('Asha Rao')).toBeTruthy()
        expect(screen.queryByText('Profile Not Found')).toBeNull()
    })

    it('labels a top contributor without claiming they are verified', async () => {
        vi.spyOn(axios, 'get').mockResolvedValue({ data: profile({ contributorBadge: 'verified' }) })
        const { container } = open('asha')
        await screen.findByText('Asha Rao')
        expect(screen.getAllByText('Top Contributor').length).toBeGreaterThan(0)
        expect(container.textContent).not.toMatch(/verified/i)
    })
})
