import axios from 'axios'
import { fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { renderPage } from '../../test/renderPage'
import ComparePage from '../ComparePage'

vi.mock('../../components/layout/AppLayout', () => ({ default: ({ children }) => children }))
afterEach(() => vi.restoreAllMocks())

const result = (entity, cost) => ({ entity, cost, totalCases: 4, successRate: 50, complicationRate: 0, avgRecoveryDays: 5 })
const compare = async (rankedResults) => {
    const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: { rankedResults } })
    renderPage(<ComparePage />)
    fireEvent.change(screen.getByLabelText('Condition *'), { target: { value: 'Migraine' } })
    fireEvent.change(screen.getByLabelText('Treatment (Optional)'), { target: { value: 'Surgery' } })
    fireEvent.change(screen.getByLabelText('Priority Metric *'), { target: { value: 'lowestCost' } })
    for (const name of ['Apollo', 'AIIMS']) {
        const input = screen.getByPlaceholderText('Type and press Enter...')
        fireEvent.change(input, { target: { value: name } })
        fireEvent.keyDown(input, { key: 'Enter' })
    }
    fireEvent.click(screen.getByRole('button', { name: /Compare Options/ }))
    await screen.findByText('Comparison Results')
    return post
}

it('compares what people paid for one treatment', async () => {
    const post = await compare([
        result('AIIMS', { median: 25000, lowest: 20000, highest: 150000, count: 3 }),
        result('Apollo', { median: 80000, lowest: 80000, highest: 80000, count: 1 }),
    ])
    expect(post.mock.calls[0][1]).toMatchObject({ treatment: 'Surgery', filters: { priority: 'lowestCost' } })
    expect(screen.getByText('₹25,000')).toBeTruthy()
    expect(screen.getByText('₹20,000 to ₹1,50,000, from 3 people')).toBeTruthy()
    expect(screen.getByText('From 1 person')).toBeTruthy()
    expect(screen.getByText('Ranked by: Lowest Cost')).toBeTruthy()

    // Picking another priority must not relabel results that were ranked by the old one
    fireEvent.change(screen.getByLabelText('Priority Metric *'), { target: { value: 'highestSuccess' } })
    expect(screen.getByText('Ranked by: Lowest Cost')).toBeTruthy()
})

it('picks no cheapest option when nobody shared a cost', async () => {
    await compare([result('AIIMS', null), result('Apollo', null)])
    expect(screen.getAllByText('No costs shared yet')).toHaveLength(2)
    expect(screen.queryByText('TOP PICK')).toBeNull()
})
