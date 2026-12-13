const { hairlineWidth } = require('nativewind/theme');

/** @type {import('tailwindcss').Config} */
module.exports = {
darkMode: 'class',
content: ['./App.tsx', './src/**/*.{ts,tsx}', './app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
presets: [require('nativewind/preset')],
theme: {
  extend: {
    colors: {
      background: 'var(--background)',
      'card-foreground': 'var(--cardForeground)',
      'popover-foreground': 'var(--popoverForeground)',
      'primary-foreground': 'var(--primaryForeground)',
      'secondary-foreground': 'var(--secondaryForeground)',
      'tertiary-foreground': 'var(--tertiaryForeground)',
      'muted-foreground': 'var(--mutedForeground)',
      'accent-foreground': 'var(--accentForeground)',
      'destructive-foreground': 'var(--destructiveForeground)',
      'success-foreground': 'var(--successForeground)',
      'warning-foreground': 'var(--warningForeground)',
      'notification-foreground': 'var(--notificationForeground)',

      foreground: 'var(--foreground)',
      card: 'var(--card)',
      cardForeground: 'var(--cardForeground)',
      popover: 'var(--popover)',
      popoverForeground: 'var(--popoverForeground)',
      primary: 'var(--primary)',
      primaryForeground: 'var(--primaryForeground)',
      secondary: 'var(--secondary)',
      secondaryForeground: 'var(--secondaryForeground)',
      tertiary: 'var(--tertiary)',
      tertiaryForeground: 'var(--tertiaryForeground)',
      muted: 'var(--muted)',
      mutedForeground: 'var(--mutedForeground)',
      accent: 'var(--accent)',
      accentForeground: 'var(--accentForeground)',
      destructive: 'var(--destructive)',
      destructiveForeground: 'var(--destructiveForeground)',
      success: 'var(--success)',
      successForeground: 'var(--successForeground)',
      warning: 'var(--warning)',
      warningForeground: 'var(--warningForeground)',
      border: 'var(--border)',
      input: 'var(--input)',
      ring: 'var(--ring)',
      overlay: 'var(--overlay)',
      notification: 'var(--notification)',
      notificationForeground: 'var(--notificationForeground)',
      authBackground: 'var(--authBackground)',
      authCard: 'var(--authCard)',
      authForeground: 'var(--authForeground)',
      authPrimary: 'var(--authPrimary)',
      authPrimaryForeground: 'var(--authPrimaryForeground)',
      authSecondary: 'var(--authSecondary)',
      authSecondaryForeground: 'var(--authSecondaryForeground)',
      markerBorder: 'var(--markerBorder)',
    },
    fontSize: {
      h1: ['var(--h1-fontSize)', { fontWeight: 'var(--h1-fontWeight)' }],
      h2: ['var(--h2-fontSize)', { fontWeight: 'var(--h2-fontWeight)' }],
      h3: ['var(--h3-fontSize)', { fontWeight: 'var(--h3-fontWeight)' }],
      h4: ['var(--h4-fontSize)', { fontWeight: 'var(--h4-fontWeight)' }],
      h5: ['var(--h5-fontSize)', { fontWeight: 'var(--h5-fontWeight)' }],
      h6: ['var(--h6-fontSize)', { fontWeight: 'var(--h6-fontWeight)' }],
      body: ['var(--body-fontSize)', { fontWeight: 'var(--body-fontWeight)' }],
      caption: ['var(--caption-fontSize)', { fontWeight: 'var(--caption-fontWeight)' }],
      button: ['var(--button-fontSize)', { fontWeight: 'var(--button-fontWeight)' }],
    },
    fontFamily: { h4: ["var(--h4-fontFamily)"] },
    borderWidth: {
      hairline: hairlineWidth(),
    },
    keyframes: {
      'accordion-down': {
        from: { height: '0' },
        to: { height: 'var(--radix-accordion-content-height)' },
      },
      'accordion-up': {
        from: { height: 'var(--radix-accordion-content-height)' },
        to: { height: '0' },
      },
    },
    animation: {
      'accordion-down': 'accordion-down 0.2s ease-out',
      'accordion-up': 'accordion-up 0.2s ease-out',
    },
  },
},
plugins: [require('tailwindcss-animate')],
corePlugins: {
  backgroundOpacity: true,
  textOpacity: true,
  borderOpacity: true,
  divideOpacity: true,
},
safelist: [
  {
    pattern:
      /^(bg|text|border|ring|outline)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(50|100|200|300|400|500|600|700|800|900|950)$/,
  },
  {
    pattern: /^(bg|text|border|ring|outline)-(transparent|current|inherit|black|white)$/,
  },
  {
    pattern:
      /^(m|p)[xytrbl]?-(0|px|0.5|1|1.5|2|2.5|3|3.5|4|5|6|7|8|9|10|11|12|14|16|20|24|28|32|36|40|44|48|52|56|60|64|72|80|96)$/,
  },
  {
    pattern:
      /^(w|h|min-w|min-h|max-w|max-h)-(0|px|0.5|1|1.5|2|2.5|3|3.5|4|5|6|7|8|9|10|11|12|14|16|20|24|28|32|36|40|44|48|52|56|60|64|72|80|96|auto|full|screen|min|max|fit)$/,
  },
  {
    pattern: /^border(-[xytrbl])?-(0|2|4|8|hairline)$/,
  },
  {
    pattern: /^rounded(-[xytrbl])?(-[lr])?-(none|sm|md|lg|xl|2xl|3xl|full)$/,
  },
  {
    pattern: /^text-(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl|8xl|9xl)$/,
  },
  {
    pattern: /^font-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)$/,
  },
  {
    pattern: /^leading-(none|tight|snug|normal|relaxed|loose|3|4|5|6|7|8|9|10)$/,
  },
  {
    pattern: /^tracking-(tighter|tight|normal|wide|wider|widest)$/,
  },
  {
    pattern: /^text-(left|center|right|justify|start|end)$/,
  },
  {
    pattern: /^(flex|grid|inline-flex|inline-grid|block|inline-block|inline|hidden)$/,
  },
  {
    pattern: /^flex-(row|row-reverse|col|col-reverse|wrap|wrap-reverse|nowrap)$/,
  },
  {
    pattern:
      /^(justify|items|content|self)-(start|end|center|between|around|evenly|stretch|baseline|auto)$/,
  },
  {
    pattern: /^flex-(1|auto|initial|none)$/,
  },
  {
    pattern: /^(grow|shrink)(-0)?$/,
  },
  {
    pattern: /^grid-cols-([1-9]|1[0-2]|none|subgrid)$/,
  },
  {
    pattern: /^grid-rows-([1-6]|none|subgrid)$/,
  },
  {
    pattern: /^col-span-([1-9]|1[0-2]|full)$/,
  },
  {
    pattern: /^row-span-([1-6]|full)$/,
  },
  {
    pattern: /^gap-([0-9]|1[0-6]|20|24|28|32|36|40|44|48|52|56|60|64|72|80|96)$/,
  },
  {
    pattern: /^(relative|absolute|fixed|sticky|static)$/,
  },
  {
    pattern:
      /^(top|right|bottom|left|inset)-(0|px|0.5|1|1.5|2|2.5|3|3.5|4|5|6|7|8|9|10|11|12|14|16|20|24|28|32|36|40|44|48|52|56|60|64|72|80|96|auto|full)$/,
  },
  {
    pattern: /^z-([0-9]|10|20|30|40|50|auto)$/,
  },
  {
    pattern: /^opacity-([0-9]|[1-9][0-9]|100)$/,
  },
  {
    pattern: /^shadow(-sm|-md|-lg|-xl|-2xl|-inner|-none)?$/,
  },
  {
    pattern:
      /^shadow-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(50|100|200|300|400|500|600|700|800|900|950)$/,
  },
  {
    pattern: /^(overflow|overflow-x|overflow-y)-(auto|hidden|clip|visible|scroll)$/,
  },
  'animate-spin',
  'animate-ping',
  'animate-pulse',
  'animate-bounce',
  'animate-accordion-down',
  'animate-accordion-up',
],
};