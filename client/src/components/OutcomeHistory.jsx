/** Earlier outcomes of an experience, oldest first, ending with today's. `labels` maps an outcome to { label }. */
export function OutcomeHistory({ exp, labels }) {
    if (!exp.outcomeHistory?.length) return null
    const label = (outcome) => labels[outcome]?.label || outcome

    return (
        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0 0 12px' }}>
            <strong>How it went:</strong>
            <ol style={{ margin: '4px 0 0', paddingLeft: 18, lineHeight: 1.6 }}>
                {exp.outcomeHistory.map((h, i) => (
                    <li key={i}>
                        {label(h.outcome)} ({h.recoveryTime}), until {new Date(h.changedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </li>
                ))}
                <li><strong>{label(exp.outcome)} ({exp.recoveryTime}), now</strong></li>
            </ol>
        </div>
    )
}
