import { useState, useEffect } from 'react'
import { useSelector } from 'react-redux'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import AppLayout from '../components/layout/AppLayout'
import {
    Building2, MapPin, Star, Users,
    ChevronRight, Filter,
    Award,
    BrainCircuit
} from 'lucide-react'
import HospitalIntelligence from '../components/HospitalIntelligence'

const CONDITIONS = ['All', 'Cardiology', 'Neurology', 'Orthopaedics', 'Oncology', 'Fertility']

function scoreColor(s) {
    if (s === null || s === undefined) return '#64748b'
    if (s >= 90) return '#059669'
    if (s >= 80) return '#d97706'
    return '#dc2626'
}

function HospitalCard({ h, onClick }) {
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
                            <Users size={12} /> {h.cases ? `${h.cases} shared experiences, ${h.score}% positive` : 'No shared experiences yet'}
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
                                {h.cases ? `${h.score}% positive outcomes from ${h.cases} shared experiences` : 'No shared experiences yet'}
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
    const [filter, setFilter] = useState('All')
    const [hospitals, setHospitals] = useState([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const fetchHospitals = async () => {
            try {
                const config = user?.token ? {
                    headers: { Authorization: `Bearer ${user.token}` }
                } : {}

                const res = await axios.get('/api/hospitals/all', config)
                setHospitals(res.data)
            } catch (err) {
                console.log("Could not load hospitals", err)
            } finally {
                setLoading(false)
            }
        }
        fetchHospitals()
    }, [user])

    return (
        <AppLayout>
            <div style={{ maxWidth: 1000, margin: '0 auto' }}>
                {!selected && (
                    <div style={{ marginBottom: 32 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 20 }}>
                            <div>
                                <h1 style={{ fontSize: '1.75rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>Hospital Intelligence</h1>
                                <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '0.9rem' }}>Outcomes patients have shared, hospital by hospital.</p>
                            </div>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <button style={{ background: '#f1f5f9', border: 'none', padding: '10px 16px', borderRadius: 10, fontSize: '0.8rem', fontWeight: 700, color: '#475569', cursor: 'pointer' }}>Generate Report</button>
                            </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px', background: 'white', borderRadius: 16, border: '1px solid #e2e8f0' }}>
                            <Filter size={16} color="#94a3b8" />
                            <div style={{ display: 'flex', gap: 10, overflowX: 'auto' }}>
                                {CONDITIONS.map(c => (
                                    <button
                                        key={c}
                                        onClick={() => setFilter(c)}
                                        style={{
                                            whiteSpace: 'nowrap', padding: '6px 14px', borderRadius: 10, border: '1.5px solid',
                                            fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s',
                                            background: filter === c ? '#0f172a' : 'transparent',
                                            color: filter === c ? 'white' : '#64748b',
                                            borderColor: filter === c ? '#0f172a' : '#e2e8f0'
                                        }}
                                    >
                                        {c}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {selected ? (
                    <HospitalDetail h={selected} onClose={() => setSelected(null)} />
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        {hospitals.map(h => (
                            <HospitalCard key={h._id || h.id} h={h} onClick={setSelected} />
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    )
}

export default HospitalsPage
