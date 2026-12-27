/** The same quiet axes and tooltip on every chart. */
export const axis = { stroke: 'var(--chart-grid)', tickLine: false, tick: { fill: 'var(--chart-axis)', fontSize: 11 } };

export const axisTitle = { fill: 'var(--chart-axis)', fontSize: 11 };

export const tooltip = {
  contentStyle: { backgroundColor: 'var(--chart-tooltip)', border: '1px solid var(--chart-grid)', borderRadius: 8, fontSize: 12 },
  labelStyle: { color: 'var(--chart-text)', fontWeight: 600 },
  itemStyle: { color: 'var(--chart-text)' },
  cursor: { fill: 'var(--chart-grid)', opacity: 0.5 },
};
