import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building2, TrendingUp, Flame } from 'lucide-react'
import axios from 'axios'

function RightSidebar() {
    const navigate = useNavigate()
    const [trending, setTrending] = useState([])
    const [treatmentSuccess, setTreatmentSuccess] = useState([])
    const [trustScores, setTrustScores] = useState([])

    useEffect(() => {
        // Load trending conditions
        axios.get('/api/analytics/trending-conditions').then(r => setTrending(r.data)).catch(() => { })
        // Load treatment success
        axios.get('/api/analytics/treatment-success?condition=Migraine').then(r => setTreatmentSuccess(r.data)).catch(() => { })
        // Load hospital trust scores
        axios.get('/api/analytics/hospital-trust?limit=4').then(r => setTrustScores(r.data)).catch(() => { })
    }, [])

    const hospitals = trustScores.map(h => ({ name: h.name, rate: `${Math.round(h.trustScore)}%`, cases: h.totalCases }))
    const trendingList = trending.slice(0, 5).map(t => ({ tag: t.condition, count: `${t.count} cases` }))
    const treatmentList = treatmentSuccess.slice(0, 3).map(t => ({ label: t.treatment, pct: Math.round(t.successRate), cases: t.sampleSize }))

    return (
        <aside className="hn-right">

            {/* Hospital Trust Scores */}
            <div className="hn-panel">
                <div className="hn-panel-title">
                    <div className="hn-panel-title-dot" />
                    <Building2 size={13} />
                    Hospital Trust Scores
                </div>
                {hospitals.length === 0 && <div style={{ fontSize: '0.75rem', color: '#64748b' }}>No data yet.</div>}
                {hospitals.map((h, i) => (
                    <div key={i} className="hn-hospital-row">
                        <div className="hn-hospital-rank">#{i + 1}</div>
                        <div className="hn-hospital-info">
                            <div className="hn-hospital-name">{h.name}</div>
                            <div className="hn-hospital-sub">{h.cases.toLocaleString()} cases analyzed</div>
                        </div>
                        <span className="hn-hospital-score">{h.rate}</span>
                    </div>
                ))}
                <button
                    onClick={() => navigate('/hospitals')}
                    style={{
                        marginTop: 10, width: '100%', background: 'none', border: '1px solid #bfdbfe',
                        borderRadius: 8, padding: '6px 0', fontSize: '0.75rem', fontWeight: 600,
                        color: '#2563eb', cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s',
                    }}
                    onMouseOver={e => { e.currentTarget.style.background = '#eff6ff' }}
                    onMouseOut={e => { e.currentTarget.style.background = 'none' }}
                >
                    View all hospitals →
                </button>
            </div>

            {/* Trending Today */}
            <div className="hn-panel">
                <div className="hn-panel-title">
                    <div className="hn-panel-title-dot" style={{ background: '#d97706' }} />
                    <Flame size={13} />
                    Trending Today
                </div>
                {trendingList.length === 0 && <div style={{ fontSize: '0.75rem', color: '#64748b' }}>No data yet.</div>}
                {trendingList.map((t, i) => (
                    <div
                        key={i}
                        className="hn-trend-item"
                        style={{ cursor: 'pointer' }}
                        onClick={() => navigate(`/?condition=${encodeURIComponent(t.tag)}`)}
                    >
                        <span className="hn-trend-tag">{t.tag}</span>
                        <span className="hn-trend-count">{t.count}</span>
                    </div>
                ))}
            </div>

            {/* Treatment Analytics */}
            <div className="hn-panel">
                <div className="hn-panel-title">
                    <div className="hn-panel-title-dot" style={{ background: '#059669' }} />
                    <TrendingUp size={13} />
                    Treatment Success
                </div>
                <div style={{ fontSize: '0.75rem', color: '#475569', marginBottom: 10 }}>
                    Most successful for <strong>Migraine</strong>:
                </div>
                {treatmentList.length === 0 && <div style={{ fontSize: '0.75rem', color: '#64748b' }}>No data yet.</div>}
                {treatmentList.map((t, i) => (
                    <div key={i} style={{ marginBottom: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: 3 }}>
                            <span style={{ fontWeight: 600, color: '#0f172a' }}>{t.label}</span>
                            <span style={{ color: '#059669', fontWeight: 700, whiteSpace: 'nowrap' }}>{t.pct}% <span style={{ color: '#64748b', fontWeight: 500 }}>of {t.cases}</span></span>
                        </div>
                        <div style={{ height: 5, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${t.pct}%`, background: 'linear-gradient(90deg,#059669,#34d399)', borderRadius: 999, transition: 'width 0.8s' }} />
                        </div>
                    </div>
                ))}
            </div>

            {/* Gamified Contribution Nudge */}
            <div className="hn-nudge" style={{ background: 'linear-gradient(135deg, #1e293b, #0f172a)', borderColor: '#334155', color: 'white', position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', top: -10, left: -15, opacity: 0.08 }}>
                    <Flame size={60} color="#f59e0b" />
                </div>
                <div className="hn-nudge-title" style={{ color: '#bae6fd', fontSize: '0.82rem', marginBottom: '5px' }}>
                    🌟 Become a Community MVP
                </div>
                <div className="hn-nudge-sub" style={{ color: '#94a3b8', fontSize: '0.7rem', marginBottom: '10px', position: 'relative', zIndex: 1, lineHeight: 1.4 }}>
                    Share your health journey to unlock AI insights and help others make safer decisions.
                </div>
                <button
                    className="hn-nudge-btn"
                    onClick={() => navigate('/share-experience')}
                    style={{ background: 'linear-gradient(90deg, #38bdf8, #0284c7)', color: 'white', width: '100%', boxShadow: '0 4px 15px rgba(2,132,199,0.4)', padding: '6px 12px', fontSize: '0.75rem' }}
                >
                    Publish My Journey 🚀
                </button>
            </div>

        </aside>
    )
}

export default RightSidebar
