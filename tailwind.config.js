/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#050A14',
        'bg-secondary': '#0A1020',
        'bg-card': '#0F1828',
        'bg-elevated': '#162030',
        card: '#0F1828',
        card2: '#162030',
        line: 'rgba(255,255,255,0.06)',
        red: {
          DEFAULT: '#FF1F3D',
          glow: 'rgba(255,31,61,0.3)',
        },
        teal: {
          DEFAULT: '#00E5A0',
          glow: 'rgba(0,229,160,0.25)',
        },
        blue: {
          DEFAULT: '#0EA5E9',
          glow: 'rgba(14,165,233,0.25)',
        },
        amber: '#F59E0B',
        green: '#10B981',
        purple: '#8B5CF6',
        'text-primary': '#F0F6FF',
        'text-secondary': '#8899BB',
        'text-muted': '#445566',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        heading: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      borderRadius: {
        sm: '8px',
        md: '12px',
        lg: '16px',
        xl: '24px',
      },
      animation: {
        'pulse-ring': 'pulseRing 2s ease-out infinite',
        'pulse-ring2': 'pulseRing 2s ease-out infinite 0.5s',
        'pulse-ring3': 'pulseRing 2s ease-out infinite 1s',
        'sos-ring': 'sosRing 3s ease-in-out infinite',
        'sos-ring2': 'sosRing 3s ease-in-out infinite 0.5s',
        'sos-ring3': 'sosRing 3s ease-in-out infinite 1s',
        'dash': 'dash 1s linear infinite',
        'fade-in': 'fadeIn 0.4s ease-out',
        'panel-enter': 'panelEnter 0.25s ease',
        'slide-up': 'slideUp 0.4s ease-out',
        'pulse-border': 'pulseBorder 1.5s ease-in-out infinite',
        'shimmer': 'shimmer 1.5s linear infinite',
        'live-pulse': 'livePulse 1.5s infinite',
        'notif-pulse': 'notifPulse 2s infinite',
        'pin-pulse': 'pinPulse 2s infinite',
        'active-step': 'activeStep 1s infinite',
        'emergency-pulse': 'emergencyPulse 2s infinite',
        'accordion-open': 'accordionOpen 0.3s ease',
        'checkmark': 'checkmark 0.5s ease',
        'button-press': 'buttonPress 0.15s ease',
      },
      keyframes: {
        pulseRing: {
          '0%': { transform: 'scale(0.8)', opacity: '0.8' },
          '100%': { transform: 'scale(2.2)', opacity: '0' },
        },
        sosRing: {
          '0%, 100%': { transform: 'scale(1)', opacity: '0.5' },
          '50%': { transform: 'scale(1.04)', opacity: '1' },
        },
        dash: {
          to: { strokeDashoffset: '-20' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        panelEnter: {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        slideUp: {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        pulseBorder: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(255,31,61,0.5)' },
          '50%': { boxShadow: '0 0 0 6px rgba(255,31,61,0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        livePulse: {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.4', transform: 'scale(0.8)' },
        },
        notifPulse: {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.3)' },
        },
        pinPulse: {
          '0%, 100%': {
            boxShadow: '0 0 0 4px rgba(255,31,61,0.2), 0 0 16px rgba(255,31,61,0.6)',
          },
          '50%': {
            boxShadow: '0 0 0 8px rgba(255,31,61,0.1), 0 0 24px rgba(255,31,61,0.4)',
          },
        },
        activeStep: {
          '0%, 100%': { boxShadow: '0 0 12px rgba(255,31,61,0.5)' },
          '50%': { boxShadow: '0 0 20px rgba(255,31,61,0.8)' },
        },
        emergencyPulse: {
          '0%, 100%': { borderColor: 'rgba(255,31,61,0.2)', boxShadow: 'none' },
          '50%': { borderColor: 'rgba(255,31,61,0.6)', boxShadow: '0 0 20px rgba(255,31,61,0.1)' },
        },
        accordionOpen: {
          from: { opacity: '0', transform: 'translateY(-8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        checkmark: {
          '0%': { transform: 'scale(0) rotate(-45deg)', opacity: '0' },
          '60%': { transform: 'scale(1.2) rotate(5deg)' },
          '100%': { transform: 'scale(1) rotate(0)', opacity: '1' },
        },
        buttonPress: {
          '0%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(0.96)' },
          '100%': { transform: 'scale(1)' },
        },
      },
    },
  },
  plugins: [],
};
