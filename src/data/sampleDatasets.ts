import { Dataset } from '../types/analytics';

export const SAMPLE_DATASETS: Dataset[] = [
  {
    id: 'sample-market-index',
    name: 'Market Equity & Sector Volume (2024–2026)',
    description:
      'Monthly composite market index valuation, trading volume, institutional inflow, volatility index, and sector momentum across 36 trading periods.',
    source: 'sample',
    createdAt: '2026-11-01',
    defaultDateColumn: 'Month',
    defaultTargetColumn: 'Market_Cap_Index',
    columns: [
      { name: 'Month', type: 'date', missingCount: 0, uniqueCount: 36 },
      { name: 'Market_Cap_Index', type: 'numeric', missingCount: 0, uniqueCount: 36 },
      { name: 'Trading_Volume_M', type: 'numeric', missingCount: 0, uniqueCount: 36 },
      { name: 'Net_Inflow_M', type: 'numeric', missingCount: 0, uniqueCount: 36 },
      { name: 'Momentum_Pct', type: 'numeric', missingCount: 0, uniqueCount: 36 },
      { name: 'Volatility_VIX', type: 'numeric', missingCount: 0, uniqueCount: 36 },
    ],
    rows: [
      { Month: '2024-01', Market_Cap_Index: 1425.0, Trading_Volume_M: 184.0, Net_Inflow_M: 18.2, Momentum_Pct: 2.84, Volatility_VIX: 14.1 },
      { Month: '2024-02', Market_Cap_Index: 1389.0, Trading_Volume_M: 179.0, Net_Inflow_M: 17.6, Momentum_Pct: 2.79, Volatility_VIX: 14.8 },
      { Month: '2024-03', Market_Cap_Index: 1512.0, Trading_Volume_M: 196.0, Net_Inflow_M: 19.4, Momentum_Pct: 2.95, Volatility_VIX: 13.9 },
      { Month: '2024-04', Market_Cap_Index: 1584.0, Trading_Volume_M: 205.0, Net_Inflow_M: 20.1, Momentum_Pct: 3.04, Volatility_VIX: 13.4 },
      { Month: '2024-05', Market_Cap_Index: 1648.0, Trading_Volume_M: 214.0, Net_Inflow_M: 21.1, Momentum_Pct: 3.12, Volatility_VIX: 13.0 },
      { Month: '2024-06', Market_Cap_Index: 1713.0, Trading_Volume_M: 221.0, Net_Inflow_M: 21.9, Momentum_Pct: 3.18, Volatility_VIX: 12.8 },
      { Month: '2024-07', Market_Cap_Index: 1682.0, Trading_Volume_M: 216.0, Net_Inflow_M: 21.4, Momentum_Pct: 3.09, Volatility_VIX: 13.6 },
      { Month: '2024-08', Market_Cap_Index: 1765.0, Trading_Volume_M: 229.0, Net_Inflow_M: 22.4, Momentum_Pct: 3.21, Volatility_VIX: 12.9 },
      { Month: '2024-09', Market_Cap_Index: 1842.0, Trading_Volume_M: 238.0, Net_Inflow_M: 23.4, Momentum_Pct: 3.29, Volatility_VIX: 12.4 },
      { Month: '2024-10', Market_Cap_Index: 1926.0, Trading_Volume_M: 251.0, Net_Inflow_M: 24.5, Momentum_Pct: 3.38, Volatility_VIX: 12.1 },
      { Month: '2024-11', Market_Cap_Index: 2284.0, Trading_Volume_M: 312.0, Net_Inflow_M: 29.8, Momentum_Pct: 3.85, Volatility_VIX: 15.2 },
      { Month: '2024-12', Market_Cap_Index: 2419.0, Trading_Volume_M: 334.0, Net_Inflow_M: 31.6, Momentum_Pct: 3.96, Volatility_VIX: 16.1 },
      { Month: '2025-01', Market_Cap_Index: 1794.0, Trading_Volume_M: 224.0, Net_Inflow_M: 22.6, Momentum_Pct: 3.11, Volatility_VIX: 14.4 },
      { Month: '2025-02', Market_Cap_Index: 1831.0, Trading_Volume_M: 229.0, Net_Inflow_M: 23.1, Momentum_Pct: 3.16, Volatility_VIX: 13.7 },
      { Month: '2025-03', Market_Cap_Index: 1945.0, Trading_Volume_M: 246.0, Net_Inflow_M: 24.7, Momentum_Pct: 3.31, Volatility_VIX: 12.9 },
      { Month: '2025-04', Market_Cap_Index: 2018.0, Trading_Volume_M: 254.0, Net_Inflow_M: 25.6, Momentum_Pct: 3.39, Volatility_VIX: 12.5 },
      { Month: '2025-05', Market_Cap_Index: 2092.0, Trading_Volume_M: 263.0, Net_Inflow_M: 26.4, Momentum_Pct: 3.44, Volatility_VIX: 12.8 },
      { Month: '2025-06', Market_Cap_Index: 3185.0, Trading_Volume_M: 271.0, Net_Inflow_M: 41.2, Momentum_Pct: 4.62, Volatility_VIX: 18.3 },
      { Month: '2025-07', Market_Cap_Index: 2146.0, Trading_Volume_M: 269.0, Net_Inflow_M: 27.1, Momentum_Pct: 3.48, Volatility_VIX: 13.1 },
      { Month: '2025-08', Market_Cap_Index: 2219.0, Trading_Volume_M: 278.0, Net_Inflow_M: 27.9, Momentum_Pct: 3.55, Volatility_VIX: 12.6 },
      { Month: '2025-09', Market_Cap_Index: 2294.0, Trading_Volume_M: 289.0, Net_Inflow_M: 28.9, Momentum_Pct: 3.61, Volatility_VIX: 12.2 },
      { Month: '2025-10', Market_Cap_Index: 2387.0, Trading_Volume_M: 302.0, Net_Inflow_M: 30.1, Momentum_Pct: 3.69, Volatility_VIX: 12.0 },
      { Month: '2025-11', Market_Cap_Index: 2762.0, Trading_Volume_M: 368.0, Net_Inflow_M: 35.6, Momentum_Pct: 4.14, Volatility_VIX: 14.6 },
      { Month: '2025-12', Market_Cap_Index: 2924.0, Trading_Volume_M: 391.0, Net_Inflow_M: 37.8, Momentum_Pct: 4.26, Volatility_VIX: 14.9 },
      { Month: '2026-01', Market_Cap_Index: 2248.0, Trading_Volume_M: 281.0, Net_Inflow_M: 28.3, Momentum_Pct: 3.49, Volatility_VIX: 13.2 },
      { Month: '2026-02', Market_Cap_Index: 2315.0, Trading_Volume_M: 289.0, Net_Inflow_M: 29.1, Momentum_Pct: 3.54, Volatility_VIX: 12.9 },
      { Month: '2026-03', Market_Cap_Index: 2436.0, Trading_Volume_M: 306.0, Net_Inflow_M: 30.7, Momentum_Pct: 3.68, Volatility_VIX: 12.4 },
      { Month: '2026-04', Market_Cap_Index: 1492.0, Trading_Volume_M: 311.0, Net_Inflow_M: 18.9, Momentum_Pct: 2.31, Volatility_VIX: 26.4 },
      { Month: '2026-05', Market_Cap_Index: 2564.0, Trading_Volume_M: 324.0, Net_Inflow_M: 32.2, Momentum_Pct: 3.81, Volatility_VIX: 12.8 },
      { Month: '2026-06', Market_Cap_Index: 2639.0, Trading_Volume_M: 332.0, Net_Inflow_M: 33.1, Momentum_Pct: 3.88, Volatility_VIX: 12.5 },
      { Month: '2026-07', Market_Cap_Index: 2612.0, Trading_Volume_M: 329.0, Net_Inflow_M: 32.8, Momentum_Pct: 3.84, Volatility_VIX: 12.7 },
      { Month: '2026-08', Market_Cap_Index: 2698.0, Trading_Volume_M: 341.0, Net_Inflow_M: 33.9, Momentum_Pct: 3.93, Volatility_VIX: 12.1 },
      { Month: '2026-09', Market_Cap_Index: 2784.0, Trading_Volume_M: 353.0, Net_Inflow_M: 34.9, Momentum_Pct: 4.02, Volatility_VIX: 11.9 },
      { Month: '2026-10', Market_Cap_Index: 2879.0, Trading_Volume_M: 367.0, Net_Inflow_M: 36.1, Momentum_Pct: 4.11, Volatility_VIX: 11.7 },
      { Month: '2026-11', Market_Cap_Index: 3325.0, Trading_Volume_M: 438.0, Net_Inflow_M: 42.1, Momentum_Pct: 4.52, Volatility_VIX: 13.3 },
      { Month: '2026-12', Market_Cap_Index: 3498.0, Trading_Volume_M: 462.0, Net_Inflow_M: 44.3, Momentum_Pct: 4.64, Volatility_VIX: 13.7 },
    ],
  },
  {
    id: 'sample-retail-revenue',
    name: 'Retail Revenue & Demand (2024–2026)',
    description:
      'Monthly omnichannel revenue, marketing expenditure, unit orders, and conversion rate across 36 periods.',
    source: 'sample',
    createdAt: '2026-11-01',
    defaultDateColumn: 'Month',
    defaultTargetColumn: 'Revenue_USD',
    columns: [
      { name: 'Month', type: 'date', missingCount: 0, uniqueCount: 36 },
      { name: 'Revenue_USD', type: 'numeric', missingCount: 0, uniqueCount: 36 },
      { name: 'Ad_Spend_USD', type: 'numeric', missingCount: 0, uniqueCount: 36 },
      { name: 'Orders', type: 'numeric', missingCount: 0, uniqueCount: 36 },
      { name: 'Conversion_Pct', type: 'numeric', missingCount: 0, uniqueCount: 36 },
    ],
    rows: [
      { Month: '2024-01', Revenue_USD: 142500, Ad_Spend_USD: 18400, Orders: 1820, Conversion_Pct: 2.84 },
      { Month: '2024-02', Revenue_USD: 138900, Ad_Spend_USD: 17900, Orders: 1765, Conversion_Pct: 2.79 },
      { Month: '2024-03', Revenue_USD: 151200, Ad_Spend_USD: 19600, Orders: 1940, Conversion_Pct: 2.95 },
      { Month: '2024-04', Revenue_USD: 158400, Ad_Spend_USD: 20500, Orders: 2015, Conversion_Pct: 3.04 },
      { Month: '2024-05', Revenue_USD: 164800, Ad_Spend_USD: 21400, Orders: 2110, Conversion_Pct: 3.12 },
      { Month: '2024-06', Revenue_USD: 171300, Ad_Spend_USD: 22100, Orders: 2190, Conversion_Pct: 3.18 },
      { Month: '2024-07', Revenue_USD: 168200, Ad_Spend_USD: 21600, Orders: 2145, Conversion_Pct: 3.09 },
      { Month: '2024-08', Revenue_USD: 176500, Ad_Spend_USD: 22900, Orders: 2240, Conversion_Pct: 3.21 },
      { Month: '2024-09', Revenue_USD: 184200, Ad_Spend_USD: 23800, Orders: 2340, Conversion_Pct: 3.29 },
      { Month: '2024-10', Revenue_USD: 192600, Ad_Spend_USD: 25100, Orders: 2450, Conversion_Pct: 3.38 },
      { Month: '2024-11', Revenue_USD: 228400, Ad_Spend_USD: 31200, Orders: 2980, Conversion_Pct: 3.85 },
      { Month: '2024-12', Revenue_USD: 241900, Ad_Spend_USD: 33400, Orders: 3160, Conversion_Pct: 3.96 },
      { Month: '2025-01', Revenue_USD: 179400, Ad_Spend_USD: 22400, Orders: 2260, Conversion_Pct: 3.11 },
      { Month: '2025-02', Revenue_USD: 183100, Ad_Spend_USD: 22900, Orders: 2310, Conversion_Pct: 3.16 },
      { Month: '2025-03', Revenue_USD: 194500, Ad_Spend_USD: 24600, Orders: 2475, Conversion_Pct: 3.31 },
      { Month: '2025-04', Revenue_USD: 201800, Ad_Spend_USD: 25400, Orders: 2560, Conversion_Pct: 3.39 },
      { Month: '2025-05', Revenue_USD: 209200, Ad_Spend_USD: 26300, Orders: 2640, Conversion_Pct: 3.44 },
      { Month: '2025-06', Revenue_USD: 318500, Ad_Spend_USD: 27100, Orders: 4120, Conversion_Pct: 4.62 },
      { Month: '2025-07', Revenue_USD: 214600, Ad_Spend_USD: 26900, Orders: 2710, Conversion_Pct: 3.48 },
      { Month: '2025-08', Revenue_USD: 221900, Ad_Spend_USD: 27800, Orders: 2795, Conversion_Pct: 3.55 },
      { Month: '2025-09', Revenue_USD: 229400, Ad_Spend_USD: 28900, Orders: 2890, Conversion_Pct: 3.61 },
      { Month: '2025-10', Revenue_USD: 238700, Ad_Spend_USD: 30200, Orders: 3010, Conversion_Pct: 3.69 },
      { Month: '2025-11', Revenue_USD: 276200, Ad_Spend_USD: 36800, Orders: 3560, Conversion_Pct: 4.14 },
      { Month: '2025-12', Revenue_USD: 292400, Ad_Spend_USD: 39100, Orders: 3780, Conversion_Pct: 4.26 },
    ],
  },
  {
    id: 'sample-saas-metrics',
    name: 'SaaS Subscription & Retention Cohort',
    description:
      'Monthly recurring revenue (MRR), active seats, churn rate, NPS, and support ticket volume across 30 months.',
    source: 'sample',
    createdAt: '2026-11-20',
    defaultDateColumn: 'Period',
    defaultTargetColumn: 'MRR_USD',
    columns: [
      { name: 'Period', type: 'date', missingCount: 0, uniqueCount: 30 },
      { name: 'MRR_USD', type: 'numeric', missingCount: 0, uniqueCount: 30 },
      { name: 'Active_Accounts', type: 'numeric', missingCount: 0, uniqueCount: 30 },
      { name: 'Churn_Rate_Pct', type: 'numeric', missingCount: 0, uniqueCount: 28 },
      { name: 'NPS_Score', type: 'numeric', missingCount: 0, uniqueCount: 24 },
      { name: 'Support_Tickets', type: 'numeric', missingCount: 0, uniqueCount: 29 },
    ],
    rows: Array.from({ length: 30 }, (_, i) => {
      const year = 2024 + Math.floor((i + 6) / 12);
      const month = ((i + 6) % 12) + 1;
      const period = `${year}-${String(month).padStart(2, '0')}`;
      const enterpriseDeal = i === 22;
      const accounts = Math.round(410 + i * 24 + Math.pow(i, 1.25) * 2.1);
      const mrr = Math.round(62000 + i * 4850 + Math.pow(i, 1.48) * 195 + (enterpriseDeal ? 48000 : 0));
      const churn = Number(Math.max(1.2, 3.8 - i * 0.065 + (i === 14 ? 1.9 : 0)).toFixed(2));
      const nps = Math.round(38 + i * 0.72 - (i === 14 ? 9 : 0));
      const tickets = Math.round(190 + accounts * 0.24 + (i === 14 ? 145 : 0));
      return {
        Period: period,
        MRR_USD: mrr,
        Active_Accounts: accounts,
        Churn_Rate_Pct: churn,
        NPS_Score: nps,
        Support_Tickets: tickets,
      };
    }),
  },
  {
    id: 'sample-energy-grid',
    name: 'Regional Grid Load & Commodities',
    description:
      'Daily peak megawatt electricity demand alongside ambient temperature, solar irradiance, wind output, and spot pricing over 45 days.',
    source: 'sample',
    createdAt: '2026-12-01',
    defaultDateColumn: 'Date',
    defaultTargetColumn: 'Spot_Price_MWh',
    columns: [
      { name: 'Date', type: 'date', missingCount: 0, uniqueCount: 45 },
      { name: 'Spot_Price_MWh', type: 'numeric', missingCount: 0, uniqueCount: 45 },
      { name: 'Grid_Load_MW', type: 'numeric', missingCount: 0, uniqueCount: 45 },
      { name: 'Temp_C', type: 'numeric', missingCount: 0, uniqueCount: 42 },
      { name: 'Solar_MW', type: 'numeric', missingCount: 0, uniqueCount: 44 },
      { name: 'Wind_MW', type: 'numeric', missingCount: 0, uniqueCount: 44 },
    ],
    rows: Array.from({ length: 45 }, (_, i) => {
      const dateObj = new Date(Date.UTC(2026, 9, 15 + i));
      const dateStr = dateObj.toISOString().slice(0, 10);
      const heatwave = i === 18 || i === 19;
      const temp = Number((17.5 - i * 0.19 + Math.sin(i * 0.45) * 3.4 + (heatwave ? 11.5 : 0)).toFixed(1));
      const solar = Number(Math.max(120, 680 - i * 4.2 + Math.cos(i * 0.7) * 140).toFixed(0));
      const wind = Number(Math.max(180, 520 + Math.sin(i * 0.9) * 240).toFixed(0));
      const load = Math.round(
        3450 + Math.abs(temp - 19) * 58 + i * 6.5 + (i % 7 >= 5 ? -290 : 120) + (heatwave ? 780 : 0)
      );
      const price = Number((48 + (load - 3400) * 0.036 - (wind + solar) * 0.012 + (heatwave ? 42 : 0)).toFixed(2));
      return {
        Date: dateStr,
        Spot_Price_MWh: price,
        Grid_Load_MW: load,
        Temp_C: temp,
        Solar_MW: solar,
        Wind_MW: wind,
      };
    }),
  },
];
