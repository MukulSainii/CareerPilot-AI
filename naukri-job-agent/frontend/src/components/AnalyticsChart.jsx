import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Box, Typography, useTheme } from '@mui/material';
import EmptyState from './EmptyState';
import BarChartOutlinedIcon from '@mui/icons-material/BarChartOutlined';

function CustomTooltip({ active, payload, label }) {
  const theme = useTheme();
  if (!active || !payload || !payload.length) return null;

  return (
    <Box
      sx={{
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: '10px',
        px: 1.5,
        py: 1,
        boxShadow:
          theme.palette.mode === 'dark'
            ? '0 8px 24px rgba(0, 0, 0, 0.5)'
            : '0 8px 20px rgba(15, 23, 42, 0.08)',
      }}
    >
      {label && (
        <Typography variant="caption" fontWeight={700} color="text.primary" sx={{ display: 'block', mb: 0.5 }}>
          {label}
        </Typography>
      )}
      {payload.map((entry) => (
        <Box
          key={entry.name || entry.dataKey}
          sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.15 }}
        >
          <Box
            sx={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              bgcolor: entry.color || entry.fill,
            }}
          />
          <Typography variant="caption" color="text.secondary">
            {entry.name}:
          </Typography>
          <Typography variant="caption" fontWeight={700} color="text.primary">
            {entry.value}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

function AnalyticsChart({
  type = 'area',
  data = [],
  height = 280,
  xKey = 'period',
  series = [],
  pieNameKey = 'status',
  pieValueKey = 'value',
  emptyTitle = 'No chart data yet',
  emptyDescription = 'Start discovering jobs and preparing applications to populate analytics.',
}) {
  const theme = useTheme();
  const gridColor = theme.palette.custom?.chartGrid || theme.palette.divider;
  const textColor = theme.palette.text.secondary;

  const pieColors = [
    theme.palette.primary.main,
    theme.palette.secondary.main,
    theme.palette.success.main,
    theme.palette.warning.main,
    theme.palette.error.main,
    '#8B5CF6',
    '#14B8A6',
    '#F97316',
  ];

  if (!data || data.length === 0) {
    return (
      <Box sx={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <EmptyState
          compact
          icon={<BarChartOutlinedIcon />}
          title={emptyTitle}
          description={emptyDescription}
        />
      </Box>
    );
  }

  return (
    <Box sx={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        {type === 'area' ? (
          <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
            <defs>
              {series.map((s) => (
                <linearGradient key={s.dataKey} id={`grad-${s.dataKey}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={s.color} stopOpacity={0.28} />
                  <stop offset="95%" stopColor={s.color} stopOpacity={0.01} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            <XAxis
              dataKey={xKey}
              tick={{ fill: textColor, fontSize: 12 }}
              axisLine={{ stroke: gridColor }}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: textColor, fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
            {series.map((s) => (
              <Area
                key={s.dataKey}
                type="monotone"
                dataKey={s.dataKey}
                name={s.name}
                stroke={s.color}
                strokeWidth={2.2}
                fill={`url(#grad-${s.dataKey})`}
                activeDot={{ r: 5 }}
              />
            ))}
          </AreaChart>
        ) : type === 'bar' ? (
          <BarChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            <XAxis
              dataKey={xKey}
              tick={{ fill: textColor, fontSize: 11 }}
              axisLine={{ stroke: gridColor }}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: textColor, fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: theme.palette.action.hover }} />
            {series.length > 1 && <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />}
            {series.map((s) => (
              <Bar
                key={s.dataKey}
                dataKey={s.dataKey}
                name={s.name}
                fill={s.color}
                radius={[6, 6, 0, 0]}
                maxBarSize={42}
              />
            ))}
          </BarChart>
        ) : (
          <PieChart>
            <Pie
              data={data}
              dataKey={pieValueKey}
              nameKey={pieNameKey}
              cx="50%"
              cy="46%"
              innerRadius={56}
              outerRadius={88}
              paddingAngle={3}
            >
              {data.map((entry, idx) => (
                <Cell key={`${entry[pieNameKey]}-${idx}`} fill={pieColors[idx % pieColors.length]} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
          </PieChart>
        )}
      </ResponsiveContainer>
    </Box>
  );
}

export default AnalyticsChart;
