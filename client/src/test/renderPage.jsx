import { configureStore } from '@reduxjs/toolkit'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { render } from '@testing-library/react'
import authReducer from '../features/auth/authSlice'
import profileReducer from '../features/profile/profileSlice'
import experienceReducer from '../features/experiences/experienceSlice'

export const testUser = { _id: 'me', name: 'Test User', username: 'tester', token: 'test-token' }

/** Renders a page inside a fresh store and a router at the given URL. */
export const renderPage = (element, { path = '/', url = '/' } = {}) => {
    const store = configureStore({
        reducer: { auth: authReducer, profile: profileReducer, experiences: experienceReducer },
        preloadedState: { auth: { user: testUser, isError: false, isSuccess: false, isLoading: false, message: '' } },
    })
    const utils = render(
        <Provider store={store}>
            <MemoryRouter initialEntries={[url]}>
                <Routes><Route path={path} element={element} /></Routes>
            </MemoryRouter>
        </Provider>
    )
    return { store, ...utils }
}
