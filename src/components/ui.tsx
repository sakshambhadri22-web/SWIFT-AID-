import { Loader2 } from 'lucide-react';

export function Spinner({ size = 20 }: { size?: number }) {
  return (
    <div
      className="premium-spinner"
      style={{ width: size, height: size, borderWidth: Math.max(2, Math.floor(size / 10)) }}
    />
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12">
      <div className="premium-spinner" />
      {label && <span className="text-xs text-text-secondary font-mono">{label}</span>}
    </div>
  );
}

export function Card({
  children,
  className = '',
  accent,
  glow,
}: {
  children: React.ReactNode;
  className?: string;
  accent?: string;
  glow?: boolean;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-lg p-4 mb-3 card-hover ${className}`}
      style={{
        background: glow ? 'rgba(255,255,255,0.03)' : 'rgba(15,24,40,0.8)',
        backdropFilter: 'blur(10px)',
        border: '1px solid rgba(255,255,255,0.06)',
      }}
    >
      {accent && (
        <div
          className="absolute top-0 left-0 right-0 h-px"
          style={{ background: `linear-gradient(90deg, ${accent}, transparent)` }}
        />
      )}
      {children}
    </div>
  );
}

export function Badge({
  children,
  color = '#64748B',
  className = '',
}: {
  children: React.ReactNode;
  color?: string;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono font-bold ${className}`}
      style={{
        background: `${color}1A`,
        border: `1px solid ${color}40`,
        color,
        fontSize: '8.5px',
      }}
    >
      {children}
    </span>
  );
}

export function StatPill({
  label,
  value,
  color,
}: {
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <div
      className="rounded-md p-3 text-center transition-all duration-200 hover:bg-white/5"
      style={{
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.07)',
      }}
    >
      <div
        className="font-heading text-xl font-extrabold leading-none"
        style={{ color }}
      >
        {value}
      </div>
      <div
        className="mt-1 font-mono uppercase"
        style={{ fontSize: '9px', color: '#8899BB', letterSpacing: '0.5px' }}
      >
        {label}
      </div>
    </div>
  );
}

export function InfoCell({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <div
      className="rounded-md px-3 py-2.5 transition-all duration-200"
      style={{
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.06)',
      }}
    >
      <div
        className="font-mono uppercase"
        style={{ fontSize: '8px', color: '#445566', letterSpacing: '0.8px', marginBottom: '4px' }}
      >
        {label}
      </div>
      <div className="text-[12.5px] font-semibold" style={{ color: color || '#F0F6FF' }}>
        {value}
      </div>
    </div>
  );
}

export function EmptyState({ label }: { label: string }) {
  return (
    <div className="py-8 text-center text-sm text-text-muted">
      {label}
    </div>
  );
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  className = '',
  disabled,
  type = 'button',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'red' | 'teal' | 'ghost' | 'amber' | 'blue';
  className?: string;
  disabled?: boolean;
  type?: 'button' | 'submit';
}) {
  const variants: Record<string, { bg: string; color: string; shadow: string }> = {
    primary: {
      bg: 'linear-gradient(135deg, #FF1F3D, #CC0020)',
      color: '#FFFFFF',
      shadow: '0 4px 20px rgba(255,31,61,0.3)',
    },
    red: {
      bg: 'linear-gradient(135deg, #FF1F3D, #CC0020)',
      color: '#FFFFFF',
      shadow: '0 4px 20px rgba(255,31,61,0.3)',
    },
    teal: {
      bg: 'linear-gradient(135deg, #00E5A0, #00B880)',
      color: '#000000',
      shadow: '0 4px 20px rgba(0,229,160,0.25)',
    },
    amber: {
      bg: 'linear-gradient(135deg, #F59E0B, #D97706)',
      color: '#000000',
      shadow: '0 4px 20px rgba(245,158,11,0.25)',
    },
    blue: {
      bg: 'linear-gradient(135deg, #0EA5E9, #0284C7)',
      color: '#FFFFFF',
      shadow: '0 4px 20px rgba(14,165,233,0.25)',
    },
    ghost: {
      bg: 'rgba(255,255,255,0.04)',
      color: '#F0F6FF',
      shadow: 'none',
    },
  };
  const v = variants[variant] || variants.primary;
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`no-tap rounded-md font-heading text-sm font-bold transition-all duration-150 disabled:opacity-50 ${className}`}
      style={{
        background: v.bg,
        color: v.color,
        border: variant === 'ghost' ? '1px solid rgba(255,255,255,0.1)' : 'none',
        boxShadow: v.shadow,
        padding: '14px 20px',
      }}
    >
      <span className="inline-flex items-center justify-center gap-2">{children}</span>
    </button>
  );
}

export function Toggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      onClick={onChange}
      className="no-tap relative transition-all duration-300"
      style={{
        width: 46,
        height: 26,
        borderRadius: 13,
        background: checked ? 'linear-gradient(135deg, #00E5A0, #00B880)' : 'rgba(255,255,255,0.1)',
        border: checked ? '1px solid #00E5A0' : '1px solid rgba(255,255,255,0.1)',
        boxShadow: checked ? '0 0 12px rgba(0,229,160,0.4)' : 'none',
      }}
    >
      <div
        className="absolute top-0.5 rounded-full transition-all duration-300"
        style={{
          width: 20,
          height: 20,
          background: checked ? '#000000' : '#FFFFFF',
          boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
          transform: checked ? 'translateX(20px)' : 'translateX(2px)',
        }}
      />
    </button>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <div className="section-label">{children}</div>;
}
