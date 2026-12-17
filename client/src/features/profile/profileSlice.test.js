import { configureStore } from '@reduxjs/toolkit'
import axios from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'
import profileReducer, { getPublicProfile, getUserProfile } from './profileSlice'
import { badgeLabel } from './badgeLabels'

const makeStore = () => configureStore({ reducer: { profile: profileReducer, auth: () => ({ user: null }) } })
const fail = (status) => Object.assign(new Error('fail'), { response: { status, data: { message: 'User not found' } } })

afterEach(() => vi.restoreAllMocks())

describe('public profile status', () => {
    it("is not affected by the sidebar's own profile request failing", async () => {
        vi.spyOn(axios, 'get').mockRejectedValue(fail(401))
        const store = makeStore()
        await store.dispatch(getUserProfile())
        expect(store.getState().profile.publicProfileStatus).toBe('idle')
    })

    it('clears an earlier "not found" when the next profile loads', async () => {
        const store = makeStore()
        vi.spyOn(axios, 'get').mockRejectedValueOnce(fail(404))
        await store.dispatch(getPublicProfile('nobody'))
        expect(store.getState().profile.publicProfileStatus).toBe('failed')

        vi.spyOn(axios, 'get').mockResolvedValueOnce({ data: { user: { name: 'Asha' }, experiences: [] } })
        const pending = store.dispatch(getPublicProfile('asha'))
        expect(store.getState().profile.publicProfileStatus).toBe('loading')
        await pending
        expect(store.getState().profile).toMatchObject({ publicProfileStatus: 'loaded', publicProfileError: '' })
    })
})

describe('badge labels', () => {
    it('never calls a contributor "verified"', () => {
        expect(badgeLabel('verified')).toBe('Top Contributor')
        expect(badgeLabel('contributor')).toBe('Community Hero')
        expect(badgeLabel(undefined)).toBe('New Member')
    })
})
