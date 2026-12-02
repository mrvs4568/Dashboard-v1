import * as echarts from 'echarts';
import { Component, ChangeDetectionStrategy, signal, computed, inject } from '@angular/core';

import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NgxEchartsModule, provideEchartsCore } from 'ngx-echarts';
import { EChartsOption } from 'echarts';
import { ThemeService } from '../../core/services/theme.service';
import {
  LucideChartNoAxesColumnIncreasing,
  LucideCalendar,
  LucideFilter,
  LucideDownload,
  LucideCircleDollarSign,
  LucideUsers,
  LucideArrowUpRight,
  LucideArrowDownRight,
  LucideMap,
  LucideZap
} from '@lucide/angular';

@Component({
  providers: [provideEchartsCore({ echarts })],
  selector: 'app-analytics',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
    NgxEchartsModule,
    LucideChartNoAxesColumnIncreasing,
    LucideCalendar,
    LucideFilter,
    LucideDownload,
    LucideCircleDollarSign,
    LucideUsers,
    LucideArrowUpRight,
    LucideArrowDownRight,
    LucideMap,
    LucideZap
],
  templateUrl: './analytics.component.html',
  styleUrls: ['./analytics.component.scss']
})
export class AnalyticsComponent {
  private themeService = inject(ThemeService);
  readonly isDark = this.themeService.isDarkMode;

  readonly selectedRange = signal('Last 30 Days');
  readonly ranges = ['Today', 'Last 7 Days', 'Last 30 Days', 'This Year'];

  setRange(range: string) {
    if (this.ranges.includes(range)) {
      this.selectedRange.set(range);
    }
  }


  readonly rangeMultiplier = computed(() => {
    switch (this.selectedRange()) {
      case 'Today': return 1 / 30;
      case 'Last 7 Days': return 7 / 30;
      case 'This Year': return 12;
      default: return 1;
    }
  });

  readonly summary = computed(() => {
    const m = this.rangeMultiplier();
    const revenue = Math.round(2482900 * m * 100) / 100;
    const users = Math.round(148500 * m);
    const orders = Math.round(29383 * m);
    const visitors = Math.round(859152 * m);

    return {
      revenue,
      users,
      orders,
      visitors,
      conversion: orders / visitors * 100,
      averageOrder: revenue / orders,
      sessions: Math.round(4200 * m),
      pageViews: Math.round(12800 * m),
      activeSessions: 1240,
      sales: Math.round(12500 * m),
      bounceRate: 24
    };
  });

  formatCurrency(value: number): string {
    return value.toLocaleString('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2
    });
  }

  readonly kpis = computed(() => {
    const d = this.summary();

    return [
      {
        label: 'Total Revenue',
        value: this.formatCurrency(d.revenue),
        delta: '+12.5%', trend: 'up', color: 'purple'
      },
      {
        label: 'Total Users',
        value: d.users.toLocaleString('en-US'),
        delta: '+8.2%', trend: 'up', color: 'blue'
      },
      {
        label: 'Conversion Rate',
        value: d.conversion.toFixed(2) + '%',
        delta: '-1.4%', trend: 'down', color: 'cyan'
      },
      {
        label: 'Avg. Order Value',
        value: this.formatCurrency(d.averageOrder),
        delta: '+4.3%', trend: 'up', color: 'emerald'
      },
      {
        label: 'Active Sessions',
        value: d.activeSessions.toLocaleString('en-US'),
        delta: '+22.1%', trend: 'up', color: 'pink'
      }
    ];
  });


  readonly chartLabels = computed(() => {
    switch (this.selectedRange()) {
      case 'Today':
        return ['00:00', '04:00', '08:00',
                '12:00', '16:00', '20:00'];
      case 'Last 7 Days':
        return Array.from(
          { length: 7 }, (_, i) => `Day ${i + 1}`
        );
      case 'This Year':
        return Array.from(
          { length: 12 }, (_, i) => `Month ${i + 1}`
        );
      default:
        return ['Days 1-6', 'Days 7-12',
                'Days 13-18', 'Days 19-24', 'Days 25-30'];
    }
  });

  private distribute(
    total: number,
    weights: number[],
    precision = 1
  ): number[] {
    const target = Math.round(total * precision);
    const weightTotal = weights.reduce((a, b) => a + b, 0);

    const values = weights.map(
      weight => Math.floor(target * weight / weightTotal)
    );

    values[values.length - 1] +=
      target - values.reduce((a, b) => a + b, 0);

    return values.map(value => value / precision);
  }

  readonly revenueSeries = computed(() =>
    this.distribute(
      this.summary().revenue,
      this.chartLabels().map((_, i) => 10 + i * 2),
      100
    )
  );

  readonly salesSeries = computed(() =>
    this.distribute(
      this.summary().sales,
      this.chartLabels().map((_, i) => 8 + (i * 7 % 13))
    )
  );

  readonly funnelData = computed(() => {
    const d = this.summary();

    return [
      {
        value: d.visitors,
        name: 'Visitors',
        itemStyle: { color: '#7c3aed' }
      },
      {
        value: Math.round(d.visitors * 0.28),
        name: 'Add to Cart',
        itemStyle: { color: '#6366f1' }
      },
      {
        value: Math.round(d.visitors * 0.12),
        name: 'Checkout',
        itemStyle: { color: '#06b6d4' }
      },
      {
        value: d.orders,
        name: 'Purchase',
        itemStyle: { color: '#10b981' }
      }
    ];
  });


  readonly compareEnabled = signal(false);

  toggleComparison(): void {
    this.compareEnabled.update(value => !value);
  }

  readonly previousRevenue = computed(() =>
    this.distribute(
      this.summary().revenue * 0.89,
      this.chartLabels().map((_, i) => 10 + i * 2),
      100
    )
  );

  readonly previousSales = computed(() =>
    this.distribute(
      Math.round(this.summary().sales * 0.92),
      this.chartLabels().map((_, i) => 8 + (i * 7 % 13))
    )
  );

  private withComparison(
    options: EChartsOption,
    previous: number[]
  ): EChartsOption {
    if (!this.compareEnabled()) return options;

    const series = Array.isArray(options.series)
      ? options.series
      : options.series ? [options.series] : [];

    return {
      ...options,
      legend: {
        top: 0,
        left: 'center',
        data: ['Current', 'Previous (Demo)'],
        textStyle: {
          color: this.isDark() ? '#cbd5e1' : '#475569'
        }
      },
      grid: {
        left: '3%', right: '4%',
        bottom: '3%', top: '18%',
        containLabel: true
      },
      series: [
        ...series.map(item => ({ ...item, name: 'Current' })),
        {
          name: 'Previous (Demo)',
          type: 'line',
          data: previous,
          smooth: true,
          symbol: 'none',
          lineStyle: {
            type: 'dashed',
            width: 2,
            color: '#94a3b8'
          },
          itemStyle: { color: '#94a3b8' }
        }
      ]
    };
  }

  buildCsv(): string {
    const d = this.summary();
    const compare = this.compareEnabled();

    const rows = [
      ['Data Type', 'Period', 'Metric', 'Current', 'Previous (Demo)'],
      ['Demo', this.selectedRange(), 'Revenue',
        d.revenue.toFixed(2),
        compare ? this.previousRevenue()
          .reduce((a, b) => a + b, 0).toFixed(2) : ''],
      ['Demo', this.selectedRange(), 'Sales',
        String(d.sales),
        compare ? String(this.previousSales()
          .reduce((a, b) => a + b, 0)) : ''],
      ['Demo', this.selectedRange(), 'Users', String(d.users), ''],
      ['Demo', this.selectedRange(), 'Orders', String(d.orders), ''],
      ['Demo', this.selectedRange(), 'Visitors', String(d.visitors), ''],
      ['Demo', this.selectedRange(), 'Conversion (%)',
        d.conversion.toFixed(2), ''],
      ['Demo', this.selectedRange(), 'Average Order',
        d.averageOrder.toFixed(2), ''],
      ['Demo', this.selectedRange(), 'Sessions', String(d.sessions), ''],
      ['Demo', this.selectedRange(), 'Page Views', String(d.pageViews), ''],
      ['Demo', this.selectedRange(), 'Bounce Rate (%)',
        String(d.bounceRate), '']
    ];

    return rows.map(row => row.map(value =>
      '"' + value.replace(/"/g, '""') + '"'
    ).join(',')).join('\r\n');
  }

  exportCsv(): void {
    const blob = new Blob(
      ['\uFEFF', this.buildCsv()],
      { type: 'text/csv;charset=utf-8;' }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'analytics-insights-' +
      this.selectedRange().toLowerCase().replace(/ /g, '-') +
      '.csv';

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // Revenue Options
  readonly revenueChartOptions = computed<EChartsOption>(() => this.withComparison({
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: this.isDark() ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.9)',
      borderColor: 'rgba(139, 92, 246, 0.2)',
      textStyle: { color: this.isDark() ? '#fff' : '#0f172a' },
      axisPointer: { lineStyle: { color: 'rgba(139, 92, 246, 0.3)' } }
    },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '10%', containLabel: true },
    xAxis: {
      type: 'category',
      data: this.chartLabels(),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#64748b' }
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: this.isDark() ? 'rgba(148, 163, 184, 0.05)' : 'rgba(15, 23, 42, 0.05)' } },
      axisLabel: { color: '#64748b' }
    },
    series: [{
      data: this.revenueSeries(),
      type: 'line',
      smooth: true,
      symbol: 'circle',
      symbolSize: 8,
      itemStyle: { color: '#7c3aed' },
      lineStyle: { width: 4, color: '#7c3aed' },
      areaStyle: {
        color: {
          type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [{ offset: 0, color: 'rgba(124, 58, 237, 0.2)' }, { offset: 1, color: 'transparent' }]
        }
      }
    }]
  }, this.previousRevenue()));

  // Sales Options
  readonly salesChartOptions = computed<EChartsOption>(() => this.withComparison({
    backgroundColor: 'transparent',
    tooltip: {
        trigger: 'axis',
        backgroundColor: this.isDark() ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.9)',
        borderColor: 'rgba(139, 92, 246, 0.2)',
        textStyle: { color: this.isDark() ? '#fff' : '#0f172a' },
    },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '10%', containLabel: true },
    xAxis: { type: 'category', data: this.chartLabels(), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: '#64748b' } },
    yAxis: { type: 'value', splitLine: { lineStyle: { color: this.isDark() ? 'rgba(148, 163, 184, 0.05)' : 'rgba(15, 23, 42, 0.05)' } }, axisLabel: { color: '#64748b' } },
    series: [{
      data: this.salesSeries(),
      type: 'bar',
      barWidth: '40%',
      itemStyle: {
        borderRadius: [6, 6, 0, 0],
        color: {
          type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [{ offset: 0, color: '#6366f1' }, { offset: 1, color: '#06b6d4' }]
        }
      }
    }]
  }, this.previousSales()));

  // Funnel Options
  readonly funnelOptions = computed<EChartsOption>(() => ({
    backgroundColor: 'transparent',
    tooltip: {
        backgroundColor: this.isDark() ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.9)',
        borderColor: 'rgba(139, 92, 246, 0.2)',
        textStyle: { color: this.isDark() ? '#fff' : '#0f172a' },
    },
    series: [{
      type: 'funnel',
      left: '10%', top: 10, bottom: 10, width: '80%',
      minSize: '0%', maxSize: '100%',
      sort: 'descending', gap: 2,
      label: { show: true, position: 'inside', color: '#fff' },
      itemStyle: { borderColor: 'transparent', borderWidth: 0 },
      data: this.funnelData()
    }]
  }));

  // Traffic Options
  readonly trafficOptions = computed<EChartsOption>(() => ({
    backgroundColor: 'transparent',
    tooltip: {
        backgroundColor: this.isDark() ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.9)',
        borderColor: 'rgba(139, 92, 246, 0.2)',
        textStyle: { color: this.isDark() ? '#fff' : '#0f172a' },
    },
    series: [{
      type: 'pie',
      radius: ['60%', '85%'],
      avoidLabelOverlap: false,
      label: { show: false },
      data: [
        { value: 45, name: 'Search', itemStyle: { color: '#7c3aed' } },
        { value: 25, name: 'Direct', itemStyle: { color: '#06b6d4' } },
        { value: 15, name: 'Social', itemStyle: { color: '#ec4899' } },
        { value: 10, name: 'Email', itemStyle: { color: '#f59e0b' } },
        { value: 5, name: 'Other', itemStyle: { color: '#10b981' } }
      ]
    }]
  }));


  private compactChart(
    data: number[],
    color: string,
    type: 'line' | 'bar' = 'line'
  ): EChartsOption {
    return {
      backgroundColor: 'transparent',
      grid: { left: 5, right: 5, top: 8, bottom: 8 },
      tooltip: {
        trigger: 'axis',
        textStyle: {
          color: this.isDark() ? '#ffffff' : '#0f172a'
        },
        backgroundColor: this.isDark() ? '#1e293b' : '#ffffff'
      },
      xAxis: {
        type: 'category',
        show: false,
        data: data.map((_, i) => `Point ${i + 1}`)
      },
      yAxis: {
        type: 'value',
        show: false
      },
      series: type === 'line' ? [{
        type: 'line',
        data,
        smooth: true,
        symbol: 'none',
        lineStyle: { color, width: 2 },
        itemStyle: { color },
        areaStyle: { color, opacity: 0.12 }
      }] : [{
        type: 'bar',
        data,
        itemStyle: { color, borderRadius: [4, 4, 0, 0] },
        barMaxWidth: 18
      }]
    };
  }

  readonly activityOptions = computed(() =>
    this.compactChart(
      this.distribute(
        this.summary().sessions,
        [6, 8, 5, 9, 12, 8, 11, 13, 9, 14]
      ),
      '#6366f1',
      'bar'
    )
  );

  readonly growthOptions = computed(() => {
    const users = this.summary().users;

    return this.compactChart(
      [0.62, 0.68, 0.65, 0.79, 0.83, 0.91, 1]
        .map(value => Math.round(users * value)),
      '#10b981'
    );
  });

  readonly retentionOptions = computed(() =>
    this.compactChart(
      [100, 86, 78, 71, 65, 59, 54],
      '#06b6d4',
      'bar'
    )
  );

  readonly predictedRevenue = computed(() =>
    Math.round(this.summary().revenue * 1.08 * 100) / 100
  );

  readonly predictionOptions = computed(() =>
    this.compactChart(
      [0.82, 0.86, 0.84, 0.92, 0.96, 1, 1.08]
        .map(value => Math.round(
          this.summary().revenue * value
        )),
      '#8b5cf6'
    )
  );

  readonly heatmap = computed(() =>
    Array.from({ length: 28 }, (_, i) =>
      1 + ((i * 7 + this.ranges.indexOf(
        this.selectedRange()
      )) % 4)
    )
  );

  readonly countries = [
    { name: 'US', percentage: 45 },
    { name: 'IN', percentage: 18 },
    { name: 'UK', percentage: 12 },
    { name: 'Other', percentage: 25 }
  ];


  readonly bottomMetrics = computed(() => {
    const d = this.summary();

    return [
      { label: 'Revenue',
        value: this.formatCurrency(d.revenue), trend: 'up' },
      { label: 'Users',
        value: d.users.toLocaleString('en-US'), trend: 'up' },
      { label: 'Orders',
        value: d.orders.toLocaleString('en-US'), trend: 'down' },
      { label: 'Conversion',
        value: d.conversion.toFixed(2) + '%', trend: 'down' },
      { label: 'Sessions',
        value: d.sessions.toLocaleString('en-US'), trend: 'up' },
      { label: 'Page Views',
        value: d.pageViews.toLocaleString('en-US'), trend: 'up' },
      { label: 'Bounce Rate',
        value: d.bounceRate + '%', trend: 'down' },
      { label: 'Avg Time',
        value: '4m 32s', trend: 'up' }
    ];
  });
}
