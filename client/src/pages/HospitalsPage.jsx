import { useState, useEffect } from 'react'
import { useSelector } from 'react-redux'
import axios from 'axios'
import AppLayout from '../components/layout/AppLayout'
import {
    Building2, MapPin, Star, Users,
    ChevronRight,
    Award,
    BrainCircuit
} from 'lucide-react'
import HospitalIntelligence from '../components/HospitalIntelligence'


function scoreColor(s) {
    if (s === null || s === undefined) return '#64748b'
    if (s >= 90) return '#059669'
    if (s >= 80) return '#d97706'
    return '#dc2626'
}

function HospitalCard({ h, onClick, condition }) {
    return (
        <div className="hn-feed-card" style={{ cursor: 'pointer', border: '1.5px solid #e2e8f0', transition: 'transform 0.2s, box-shadow 0.2s' }} onClick={() => onClick(h)}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
                <div style={{ position: 'relative' }}>
                    <div className="hn-hosp-score" style={{ background: `${scoreColor(h.score)}18`, color: scoreColor(h.score), borderRadius: 16 }}>
                        {h.score ?? '--'}
                    </div>
                    {h.score >= 90 && (
                        <div style={{ position: 'absolute', top: -5, right: -5, background: '#2563eb', borderRadius: '50%', padding: 4, border: '2px solid white' }}>
                            <Award size={10} color="white" />
                        </div>
                    )}
                </div>

                <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                        <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>{h.name}</h3>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>
                            <MapPin size={12} /> {h.city}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>
                            <Users size={12} /> {h.cases ? `${h.cases} shared experience${h.cases === 1 ? '' : 's'}${condition ? ` for ${condition}` : ''}, ${h.score}% positive` : 'No shared experiences yet'}
                        </div>
                    </div>

                </div>

                <ChevronRight size={18} color="#94a3b8" style={{ marginTop: 4 }} />
            </div>
        </div>
    )
}

function HospitalDetail({ h, onClose }) {
    return (
        <div style={{ animation: 'slideIn 0.3s ease' }}>
            <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 20 }}>
                <ChevronRight size={16} style={{ transform: 'rotate(180deg)' }} /> Back to Hospital Intelligence
            </button>

            <div style={{ background: 'white', borderRadius: 24, padding: 32, border: '1.5px solid #e2e8f0', boxShadow: '0 8px 30px rgba(0,0,0,0.03)', marginBottom: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
                    <div style={{ width: 80, height: 80, borderRadius: 20, background: `${scoreColor(h.score)}10`, color: scoreColor(h.score), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', fontWeight: 900 }}>
                        {h.score ?? '--'}
                    </div>
                    <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
                            <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 900, color: '#0f172a' }}>{h.name}</h1>
                        </div>
                        <div style={{ display: 'flex', gap: 16, alignItems: 'center', color: '#64748b', fontSize: '0.9rem', fontWeight: 600 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><MapPin size={16} /> {h.city}</div>
                            <div style={{ color: scoreColor(h.score), fontWeight: 800 }}>
                                {h.cases ? `${h.score}% positive outcomes from ${h.cases} shared experience${h.cases === 1 ? '' : 's'}` : 'No shared experiences yet'}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <HospitalIntelligence hospitalId={h._id || h.id} />
        </div>
    )
}

function HospitalsPage() {
    const { user } = useSelector((state) => state.auth)
    const [selected, setSelected] = useState(null)
    const [hospitals, setHospitals] = useState([])
    const [loading, setLoading] = useState(true)
    const [conditions, setConditions] = useState([])
    const [condition, setCondition] = useState('')

    const config = user?.token ? { headers: { Authorization: `Bearer ${user.token}` } } : {}

    useEffect(() => {
        axios.get('/api/hospitals/conditions', config)
            .then(res => setConditions(res.data))
            .catch(() => setConditions([]))
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.token])

    useEffect(() => {
        let current = true // ignore a slower answer for a condition the user has already changed
        setLoading(true)
        axios.get('/api/hospitals/all', { ...config, params: condition ? { condition } : {} })
            .then(res => { if (current) setHospitals(res.data) })
            .catch(err => console.log('Could not load hospitals', err))
            .finally(() => { if (current) setLoading(false) })
        return () => { current = false }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.token, condition])

    return (
        <AppLayout>
            <div style={{ maxWidth: 1000, margin: '0 auto' }}>
                {!selected && (
                    <div style={{ marginBottom: 32 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 20 }}>
                            <div>
                                <h1 style={{ fontSize: '1.75rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>Hospital Intelligence</h1>
                                <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '0.9rem' }}>
                                    {condition
                                        ? `Hospitals ranked by outcomes for ${condition}. Hospitals with more shared experiences rank higher than a few lucky ones.`
                                        : 'Outcomes patients have shared, hospital by hospital.'}
                                </p>
                            </div>
                            {conditions.length > 0 && (
                                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.75rem', fontWeight: 700, color: '#475569' }}>
                                    Condition
                                    <select
                                        value={condition}
                                        onChange={e => setCondition(e.target.value)}
                                        style={{ padding: '8px 12px', borderRadius: 10, border: '1.5px solid #e2e8f0', background: 'white', fontSize: '0.85rem', color: '#0f172a', minWidth: 200 }}
                                    >
                                        <option value="">All conditions</option>
                                        {conditions.map(c => <option key={c.condition} value={c.condition}>{c.condition} ({c.cases})</option>)}
                                    </select>
                                </label>
                            )}
                        </div>
                    </div>
                )}

                {selected ? (
                    <HospitalDetail h={selected} onClose={() => setSelected(null)} />
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        {loading && <p style={{ color: '#64748b' }}>Loading hospitals...</p>}
                        {!loading && hospitals.length === 0 && <p style={{ color: '#64748b' }}>
                            {condition ? `No shared experiences for ${condition} yet.` : 'No hospitals yet. They appear here once someone shares an experience.'}
                        </p>}
                        {!loading && hospitals.map(h => (
                            <HospitalCard key={h._id || h.id} h={h} onClick={setSelected} condition={condition} />
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    )
}

export default HospitalsPage
