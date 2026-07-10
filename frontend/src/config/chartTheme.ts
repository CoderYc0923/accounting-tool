import type { ChartOptions, ScriptableContext } from 'chart.js';

type PieChartOptions = ChartOptions<'pie'>;
type BarChartOptions = ChartOptions<'bar'>;
type LineChartOptions = ChartOptions<'line'>;

export const CHART_COLORS = {
  light: {
    primary: '#36B37E',
    expense: '#E85D4C',
    income: '#22A06B',
    grid: '#EEF1F4',
    text: '#86909C',
    surface: '#FFFFFF',
    pieBorder: '#FFFFFF',
    lineGradientTop: 'rgba(54, 179, 126, 0.25)',
    lineGradientBottom: 'rgba(54, 179, 126, 0)',
  },
  dark: {
    primary: '#4EC991',
    expense: '#FF7A6B',
    income: '#3DD68C',
    grid: '#2A3038',
    text: '#A8B0BB',
    surface: '#1F2937',
    pieBorder: '#1F2937',
    lineGradientTop: 'rgba(78, 201, 145, 0.35)',
    lineGradientBottom: 'rgba(78, 201, 145, 0)',
  },
} as const;

export const PIE_FALLBACK_COLORS = [
  '#36B37E',
  '#5B8DEF',
  '#E85D4C',
  '#FF8C38',
  '#9B6BFF',
  '#22A06B',
  '#F5A623',
  '#6B7280',
];

export function isDarkMode(): boolean {
  return document.documentElement.classList.contains('dark');
}

export function getChartPalette() {
  return isDarkMode() ? CHART_COLORS.dark : CHART_COLORS.light;
}

function parseHex(hex: string): { r: number; g: number; b: number } | null {
  const normalized = hex.trim().replace('#', '');
  if (!/^[0-9A-Fa-f]{3}$|^[0-9A-Fa-f]{6}$/.test(normalized)) return null;
  const full =
    normalized.length === 3
      ? normalized.split('').map((c) => c + c).join('')
      : normalized;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  switch (max) {
    case r:
      h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      break;
    case g:
      h = ((b - r) / d + 2) / 6;
      break;
    default:
      h = ((r - g) / d + 4) / 6;
  }
  return [h * 360, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function harmonizePieColor(raw: string | undefined, index: number): string {
  if (!raw) return PIE_FALLBACK_COLORS[index % PIE_FALLBACK_COLORS.length];
  const rgb = parseHex(raw);
  if (!rgb) return PIE_FALLBACK_COLORS[index % PIE_FALLBACK_COLORS.length];
  const [h, s, l] = rgbToHsl(rgb.r, rgb.g, rgb.b);
  if (l > 92 || l < 8 || s < 8) {
    return PIE_FALLBACK_COLORS[index % PIE_FALLBACK_COLORS.length];
  }
  const clampedS = Math.min(75, Math.max(55, s));
  const clampedL = Math.min(60, Math.max(45, l));
  return hslToHex(h, clampedS, clampedL);
}

export function harmonizePieColors(raw: string[]): string[] {
  return raw.map((color, index) => harmonizePieColor(color, index));
}

export function createLineGradient(context: ScriptableContext<'line'>): CanvasGradient | string {
  const chart = context.chart;
  const { ctx, chartArea } = chart;
  if (!chartArea) return getChartPalette().lineGradientTop;
  const palette = getChartPalette();
  const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
  gradient.addColorStop(0, palette.lineGradientTop);
  gradient.addColorStop(1, palette.lineGradientBottom);
  return gradient;
}

function formatTooltipValue(value: unknown): string {
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);
  return `¥${num.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function getBaseChartOptions(type: 'pie'): PieChartOptions;
export function getBaseChartOptions(type: 'bar'): BarChartOptions;
export function getBaseChartOptions(type: 'line'): LineChartOptions;
export function getBaseChartOptions(type: 'pie' | 'bar' | 'line'): PieChartOptions | BarChartOptions | LineChartOptions {
  const palette = getChartPalette();

  const base = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: {
          color: palette.text,
          boxWidth: 10,
          padding: 16,
          usePointStyle: false,
          font: { size: 11, family: '-apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif' },
        },
      },
      tooltip: {
        backgroundColor: palette.surface,
        titleColor: palette.text,
        bodyColor: isDarkMode() ? '#E5E7EB' : '#1D2129',
        borderColor: palette.grid,
        borderWidth: 1,
        cornerRadius: 8,
        padding: 10,
      },
    },
  };

  if (type === 'pie') {
    return {
      ...base,
      plugins: {
        ...base.plugins,
        tooltip: {
          ...base.plugins.tooltip,
          callbacks: {
            label(context) {
              const label = context.label || '';
              return `${label}: ${formatTooltipValue(context.parsed)}`;
            },
          },
        },
      },
    } satisfies PieChartOptions;
  }

  if (type === 'line') {
    return {
      ...base,
      plugins: {
        ...base.plugins,
        legend: { display: false },
        tooltip: {
          ...base.plugins.tooltip,
          callbacks: {
            label(context) {
              return `月支出: ${formatTooltipValue(context.parsed.y)}`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: palette.text, font: { size: 11 } },
        },
        y: {
          grid: { color: palette.grid },
          ticks: {
            color: palette.text,
            font: { size: 11 },
            callback(value) {
              return `¥${Number(value).toLocaleString('zh-CN')}`;
            },
          },
          border: { display: false },
        },
      },
    } satisfies LineChartOptions;
  }

  return {
    ...base,
    plugins: {
      ...base.plugins,
      tooltip: {
        ...base.plugins.tooltip,
        callbacks: {
          label(context) {
            const label = context.dataset.label ? `${context.dataset.label}: ` : '';
            return label + formatTooltipValue(context.parsed.y);
          },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: palette.text, font: { size: 11 } },
      },
      y: {
        grid: { color: palette.grid },
        ticks: {
          color: palette.text,
          font: { size: 11 },
          callback(value) {
            return `¥${Number(value).toLocaleString('zh-CN')}`;
          },
        },
        border: { display: false },
      },
    },
  } satisfies BarChartOptions;
}

export function getBarDatasetColors() {
  const palette = getChartPalette();
  return { expense: palette.expense, income: palette.income };
}

export function getLineDatasetStyle() {
  const palette = getChartPalette();
  return {
    borderColor: palette.primary,
    borderWidth: 2,
    pointBackgroundColor: palette.primary,
    pointBorderColor: palette.surface,
    pointBorderWidth: 2,
    pointRadius: 3,
    pointHoverRadius: 6,
    tension: 0.4,
    fill: true as const,
  };
}

export function getPieSliceStyle() {
  const palette = getChartPalette();
  return {
    borderWidth: 2,
    borderColor: palette.pieBorder,
    offset: 2,
  };
}

export function getRankAccentStyle(rank: number): { backgroundColor: string; color: string } {
  const palette = getChartPalette();
  const map: Record<number, string> = {
    0: palette.expense,
    1: palette.primary,
    2: palette.income,
  };
  const color = map[rank] ?? palette.text;
  return {
    backgroundColor: `${color}26`,
    color,
  };
}