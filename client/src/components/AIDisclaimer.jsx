import { AlertTriangle } from 'lucide-react'

// Shown under every piece of AI-generated health content.
export default function AIDisclaimer({ emergency = false, style }) {
    return (
        <div role="note" style={{
            marginTop: 12, display: 'flex', alignItems: 'flex-start', gap: 6,
            padding: '7px 12px', borderRadius: 8, background: 'rgba(255,255,255,0.85)',
            fontSize: '0.73rem', lineHeight: 1.5, color: '#475569', ...style,
        }}>
            <AlertTriangle size={12} style={{ flexShrink: 0, marginTop: 3 }} aria-hidden="true" />
            <span>
                AI-generated information, not medical advice or a diagnosis. Always consult a qualified doctor.
                {emergency && <strong> If this may be an emergency, call your local emergency number (112 in India) now.</strong>}
            </span>
        </div>
    )
}
