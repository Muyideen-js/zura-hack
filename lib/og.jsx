// Shared look for link previews (X, WhatsApp, LinkedIn…): 1200×630, site colors, no radius.
export const OG_SIZE = { width: 1200, height: 630 };

const INK = '#080808';
const PAPER = '#f3f2ed';
const MUTE = 'rgba(243, 242, 237, 0.62)';
const RULE = 'rgba(243, 242, 237, 0.16)';
const SIGNAL = '#d4ff3d';
const SIGNAL_INK = '#0b0d00';

export function OgCard({ kicker, title, subtitle, facts = [], tag = '#zurahack' }) {
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '64px 72px', background: INK, color: PAPER, fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ fontSize: 36, fontWeight: 700, letterSpacing: -1 }}>Zura Hack</div>
          <div style={{ display: 'flex', padding: '6px 12px', background: SIGNAL, color: SIGNAL_INK, fontSize: 20, fontWeight: 700, letterSpacing: 2 }}>{kicker}</div>
        </div>
        <div style={{ fontSize: 24, color: MUTE }}>zura.com.ng</div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ fontSize: title.length > 28 ? 76 : 96, fontWeight: 700, lineHeight: 1, letterSpacing: -3, maxWidth: 1000 }}>{title}</div>
        {subtitle && <div style={{ fontSize: 32, color: MUTE, maxWidth: 960, lineHeight: 1.3 }}>{subtitle}</div>}
      </div>

      <div style={{ display: 'flex', alignItems: 'stretch', borderTop: `2px solid ${RULE}`, paddingTop: 28 }}>
        {facts.map(([k, v]) => (
          <div key={k} style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, paddingRight: 24 }}>
            <div style={{ fontSize: 18, color: MUTE, letterSpacing: 2, textTransform: 'uppercase' }}>{k}</div>
            <div style={{ fontSize: 32, fontWeight: 700 }}>{v}</div>
          </div>
        ))}
        <div style={{ display: 'flex', alignItems: 'flex-end', color: SIGNAL, fontSize: 32, fontWeight: 700 }}>{tag}</div>
      </div>
    </div>
  );
}
