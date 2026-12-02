import { Component, inject, computed, signal, ChangeDetectionStrategy } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { BaseChartDirective, provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { ChartConfiguration, ChartOptions } from 'chart.js';
import { CdkDragDrop, CdkDropList, CdkDrag, moveItemInArray, CdkDragHandle, CdkDragPlaceholder } from '@angular/cdk/drag-drop';

import { StatCardComponent } from '../../shared/components/stat-card/stat-card.component';
import { CreateWidgetModalComponent } from '../../shared/components/create-widget-modal/create-widget-modal';
import { ThemeService } from '../../core/services/theme.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  providers: [provideCharts(withDefaultRegisterables())],
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatCardModule,
    MatIconModule,
    MatDialogModule,
    BaseChartDirective,
    StatCardComponent,
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
    CdkDragPlaceholder
  ],
  template: `
    <div class="dashboard-container">
      <div class="header-row">

<h1 class="page-title">Dashboard</h1>
<div class="dashboard-actions">
  <button type="button" (click)="downloadReport()">
    <mat-icon>download</mat-icon>
    Export CSV
  </button>
  <select #widgetSelect aria-label="Select dashboard widget">
    <option value="">Select Widget</option>
    @for (widget of availableWidgets; track widget.id) {
      <option [value]="widget.id"
              [disabled]="rowWidgets.includes(widget.id)">
        {{ widget.label }}
      </option>
    }
  </select>
  <button type="button"
          [disabled]="!widgetSelect.value"
          (click)="addWidget(widgetSelect.value); widgetSelect.value = ''">
    <mat-icon>add</mat-icon>
    Add Widget
  </button>
  <button type="button" (click)="resetLayout()">
    <mat-icon>restart_alt</mat-icon>
    Reset Layout
  </button>
</div>

      </div>

      <p class="snapshot-label">Demo KPI Snapshot · Monthly Overview</p>
      <div class="stats-grid" cdkDropList cdkDropListOrientation="horizontal" (cdkDropListDropped)="onStatsDrop($event)">
        @for (stat of stats; track stat.label) {
          <app-stat-card
            cdkDrag
            [title]="stat.label"
            [value]="stat.value"
            [emoji]="stat.emoji"
            [iconBg]="stat.iconBg"
            [trend]="stat.trend"
            [trendValue]="stat.trendValue"
            >
            <div class="drag-placeholder" *cdkDragPlaceholder></div>
          </app-stat-card>
        }
      </div>

      <div class="content-row" cdkDropList (cdkDropListDropped)="onWidgetDrop($event)">
        @for (widgetId of rowWidgets; track widgetId) {
          @switch (widgetId) {
            <!-- Analytics Widget -->
            @case ('analytics') {
              <mat-card class="analytics-card" cdkDrag>
                <div class="drag-handle" cdkDragHandle>
                  <mat-icon>drag_indicator</mat-icon>
                </div>
                <div class="card-header">
                  <h4 class="card-title">Sales Analytics</h4>
<div class="chart-controls">
  <select aria-label="Sales chart period"
          [value]="chartPeriod()"
          (change)="setChartPeriod($any($event.target).value)">
    <option value="month">1 Month</option>
    <option value="quarter">3 Months</option>
    <option value="half">6 Months</option>
    <option value="year">12 Months</option>
  </select>
  <button type="button"
          [attr.aria-pressed]="compareEnabled()"
          [class.active]="compareEnabled()"
          (click)="compareEnabled.update(value => !value)">
    Compare
  </button>
</div>
                  <div class="legend-row">
                    <span class="legend-dot"></span>
                    <span class="legend-text">Demo Updates (30s)</span>
                  </div>
                </div>
                <div class="chart-wrapper">
                  <canvas baseChart
                    [data]="lineChartData()"
                    [options]="lineChartOptions()"
                    [type]="'line'">
                  </canvas>
                </div>

<button type="button"
        class="remove-widget-btn"
        aria-label="Remove widget"
        (click)="removeWidget(widgetId)">
  <mat-icon>close</mat-icon>
</button>
<div class="drag-placeholder" *cdkDragPlaceholder></div>

              </mat-card>
            }
            <!-- Recent Orders Widget -->
            @case ('orders') {
              <mat-card class="recent-orders-card" cdkDrag>
                <div class="drag-handle" cdkDragHandle>
                  <mat-icon>drag_indicator</mat-icon>
                </div>
                <div class="card-header">
                  <h4 class="card-title">Recent Orders</h4>
                </div>
                <div class="order-list">
                  @for (order of recentOrders; track order.name) {
                    <div class="order-item">
                      <div class="order-left">
                        <div class="order-avatar" [style.background-color]="order.color">
                          {{order.initials}}
                        </div>
                        <div class="order-info">
                          <p class="order-owner">{{order.name}}</p>
                          <p class="order-desc">{{order.item}}</p>
                        </div>
                      </div>
                      <span class="status-chip" [class]="order.status.toLowerCase()">
                        {{order.status}}
                      </span>
                    </div>
                  }
                </div>
                <button type="button" class="view-all-btn" routerLink="/orders">View All Orders</button>

<button type="button"
        class="remove-widget-btn"
        aria-label="Remove widget"
        (click)="removeWidget(widgetId)">
  <mat-icon>close</mat-icon>
</button>
<div class="drag-placeholder" *cdkDragPlaceholder></div>

              </mat-card>
            }
            <!-- Notifications Widget -->
            @case ('activity') {
              <mat-card class="notifications-card" cdkDrag>
                <div class="drag-handle" cdkDragHandle>
                  <mat-icon>drag_indicator</mat-icon>
                </div>
                <div class="card-header">
                  <h4 class="card-title">Recent Activity</h4>
                </div>
                <div class="activity-list">
                  @for (n of notifications(); track n.id) {
                    <div class="activity-item">
                      <div class="activity-icon" [class]="n.type">
                        <mat-icon>{{ n.type === 'stock' ? 'inventory_2' : (n.type === 'order' ? 'shopping_cart' : (n.type === 'alert' ? 'warning' : 'info')) }}</mat-icon>
                      </div>
                      <div class="activity-content">
                        <p class="activity-title">{{ n.title }}</p>
                        <p class="activity-time">{{ n.timestamp | date:'shortTime' }}</p>
                      </div>
                    </div>
                  }
                  @if (notifications().length === 0) {
                    <div class="empty-activity">
                      <mat-icon>history</mat-icon>
                      <p>No recent activity</p>
                    </div>
                  }
                </div>
                @if (notifications().length > 0) {
                  <button type="button" class="view-all-btn" (click)="notificationService.clearAll()">Clear Recent</button>
                }

<button type="button"
        class="remove-widget-btn"
        aria-label="Remove widget"
        (click)="removeWidget(widgetId)">
  <mat-icon>close</mat-icon>
</button>
<div class="drag-placeholder" *cdkDragPlaceholder></div>

              </mat-card>
            }
          }

          <!-- Dynamic Widgets -->
          @switch (widgetId) {
            @case ('inventory') {
              <mat-card class="analytics-card" cdkDrag>
                <div class="drag-handle" cdkDragHandle><mat-icon>drag_indicator</mat-icon></div>
                <div class="card-header"><h4 class="card-title">Inventory Status</h4></div>
                <div class="activity-list">
                  <div class="activity-item"><div class="activity-icon info"><mat-icon>inventory</mat-icon></div><div class="activity-content"><p class="activity-title">Warehouse A</p><p class="activity-time">85% Capacity</p></div></div>
                  <div class="activity-item"><div class="activity-icon info"><mat-icon>inventory</mat-icon></div><div class="activity-content"><p class="activity-title">Warehouse B</p><p class="activity-time">42% Capacity</p></div></div>
                </div>

<button type="button"
        class="remove-widget-btn"
        aria-label="Remove widget"
        (click)="removeWidget(widgetId)">
  <mat-icon>close</mat-icon>
</button>
<div class="drag-placeholder" *cdkDragPlaceholder></div>

              </mat-card>
            }
            @case ('satisfaction') {
              <mat-card class="analytics-card" cdkDrag>
                <div class="drag-handle" cdkDragHandle><mat-icon>drag_indicator</mat-icon></div>
                <div class="card-header"><h4 class="card-title">Customer Satisfaction</h4></div>
                <div class="empty-activity">
                  <mat-icon style="color: #00B69B">sentiment_very_satisfied</mat-icon>
                  <p>98% Positive Feedback</p>
                </div>

<button type="button"
        class="remove-widget-btn"
        aria-label="Remove widget"
        (click)="removeWidget(widgetId)">
  <mat-icon>close</mat-icon>
</button>
<div class="drag-placeholder" *cdkDragPlaceholder></div>

              </mat-card>
            }
            @case ('tasks') {
              <mat-card class="analytics-card" cdkDrag>
                <div class="drag-handle" cdkDragHandle><mat-icon>drag_indicator</mat-icon></div>
                <div class="card-header"><h4 class="card-title">Pending Tasks</h4></div>
                <div class="activity-list">
                  <div class="activity-item"><div class="activity-content"><p class="activity-title">Review Q3 Reports</p><p class="activity-time">Due in 2h</p></div></div>
                  <div class="activity-item"><div class="activity-content"><p class="activity-title">Approve Invoices</p><p class="activity-time">Due tomorrow</p></div></div>
                </div>

<button type="button"
        class="remove-widget-btn"
        aria-label="Remove widget"
        (click)="removeWidget(widgetId)">
  <mat-icon>close</mat-icon>
</button>
<div class="drag-placeholder" *cdkDragPlaceholder></div>

              </mat-card>
            }
          }
        }
      </div>

      <mat-card class="deals-card">
        <div class="card-header">
          <h4 class="card-title">Deals Details</h4>
        </div>
        <div class="table-responsive">
          <table class="deals-table">
            <thead>
              <tr>
                <th>Product Name</th>
                <th>Location</th>
                <th>Date - Time</th>
                <th>Piece</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              @for (deal of dealsDetails; track deal) {
                <tr>
                  <td>
                    <div class="product-info">
                      <div class="product-img" [style.background-image]="'url(' + deal.image + ')'"></div>
                      <span>{{deal.productName}}</span>
                    </div>
                  </td>
                  <td>{{deal.location}}</td>
                  <td>{{deal.dateTime}}</td>
                  <td>{{deal.piece}}</td>
                  <td>{{deal.amount}}</td>
                  <td>
                    <span class="status-chip" [class]="deal.status.toLowerCase()">
                      {{deal.status}}
                    </span>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </mat-card>
    </div>
    `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`

    .dashboard-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
    }

    .dashboard-actions button,
    .dashboard-actions select {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 40px;
      padding: 8px 14px;
      border: 1px solid var(--border-color);
      border-radius: 10px;
      background: var(--surface);
      color: var(--text-main);
      font-size: 13px;
      cursor: pointer;
    }

    .dashboard-actions button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .dashboard-actions button:hover:not(:disabled) {
      border-color: var(--primary);
      color: var(--primary);
    }

    .remove-widget-btn {
      align-self: flex-end;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      margin-top: 12px;
      border: 1px solid var(--border-color);
      border-radius: 8px;
      background: transparent;
      color: var(--text-muted);
      cursor: pointer;
    }

    .remove-widget-btn:hover {
      color: #E11D48;
    }


    .chart-controls {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .chart-controls select,
    .chart-controls button {
      min-height: 32px;
      padding: 6px 10px;
      border: 1px solid var(--border-color);
      border-radius: 8px;
      background: var(--surface);
      color: var(--text-main);
      font-size: 12px;
      cursor: pointer;
    }

    .chart-controls button.active {
      background: var(--primary);
      color: white;
    }

    .analytics-card .card-header {
      flex-wrap: wrap;
      gap: 12px;
    }

    .chart-wrapper {
      min-width: 0;
    }

    .dashboard-container {
      display: flex;
      flex-direction: column;
      gap: 32px;
      @media (max-width: 640px) {
        gap: 20px;
      }
    }

    .header-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
    }

    .page-title {
      font-size: 32px;
      font-weight: 800;
      letter-spacing: -0.04em;
      margin: 0;
      color: var(--text-main);
      background: linear-gradient(135deg, var(--text-main), var(--primary));
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 24px;
    }

    .cdk-drag-preview {
      box-sizing: border-box;
      border-radius: 24px;
      box-shadow: var(--shadow-lg);
      cursor: grabbing;
      opacity: 0.95;
      transform: scale(1.02);
      transition: transform 0.2s cubic-bezier(0.4, 0, 0.2, 1);
      background: var(--surface-glass);
      backdrop-filter: blur(20px);
      border: 1px solid var(--primary);
      z-index: 1000;
    }

    .cdk-drag-placeholder {
      opacity: 0.5;
      background: var(--primary-glow);
      border: 2px dashed var(--primary);
      border-radius: 24px;
      min-height: 200px;
    }

    .cdk-drag-animating {
      transition: transform 250ms cubic-bezier(0, 0, 0.2, 1);
    }

    .content-row.cdk-drop-list-dragging mat-card:not(.cdk-drag-placeholder),
    .stats-grid.cdk-drop-list-dragging app-stat-card:not(.cdk-drag-placeholder) {
      transition: transform 250ms cubic-bezier(0, 0, 0.2, 1);
    }

    .drag-handle {
      position: absolute;
      top: 20px;
      right: 20px;
      width: 32px;
      height: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 10px;
      background: rgba(0, 0, 0, 0.03);
      color: var(--text-muted);
      opacity: 0;
      cursor: grab;
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
      z-index: 20;

      &:active {
        cursor: grabbing;
      }

      &:hover {
        background: var(--bg-color);
        color: var(--primary);
        opacity: 1 !important;
      }

      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }
    }

    mat-card.analytics-card, mat-card.recent-orders-card, mat-card.notifications-card, mat-card.deals-card {
      position: relative;
      border-radius: 20px !important;
      background: var(--surface-glass) !important;
      backdrop-filter: blur(20px);
      border: 1px solid var(--border-highlight) !important;
      box-shadow: var(--shadow-premium) !important;
      transition: all 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
      display: flex;
      flex-direction: column;
      height: 100%;
      box-sizing: border-box;

      &:hover .drag-handle {
        opacity: 0.6;
      }

      &:hover {
        transform: translateY(-2px);
        box-shadow: var(--shadow-lg), inset 0 1px 0 0 rgba(255,255,255,0.6) !important;
      }
    }

    .content-row {
      display: grid;
      grid-template-columns: 2fr 1fr 1.2fr;
      gap: 24px;
      align-items: stretch;

      @media (max-width: 1600px) {
        grid-template-columns: 1.5fr 1fr 1fr;
      }

      @media (max-width: 1400px) {
        grid-template-columns: 1.5fr 1fr;
      }

      @media (max-width: 1024px) {
        grid-template-columns: 1fr;
      }
    }

    .analytics-card, .recent-orders-card, .notifications-card, .deals-card {
      padding: 24px;
      @media (max-width: 640px) {
        padding: 20px;
      }
    }

    .notifications-card {
       @media (max-width: 1400px) {
          grid-column: span 1;
       }
       @media (max-width: 1280px) {
          order: 3;
       }
    }

    .deals-card {
      margin-top: 8px;
    }

    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
      flex-shrink: 0;
    }

    .card-title {
      font-size: 18px;
      font-weight: 800;
      letter-spacing: -0.03em;
      margin: 0;
      color: var(--text-main);
    }

    .legend-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .legend-dot {
      width: 10px;
      height: 10px;
      background-color: var(--primary);
      border-radius: 50%;
    }

    .legend-text {
      font-size: 12px;
      opacity: 0.5;
    }

    .chart-wrapper {
      flex: 1;
      width: 100%;
      min-height: 250px;
      position: relative;
    }

    .order-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-top: auto;
      flex: 1;
    }

    .order-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px;
      border-radius: 12px;
      transition: background 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);

      &:hover {
        background: var(--bg-color);
      }
    }

    .order-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .order-avatar {
      width: 36px;
      height: 36px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-size: 13px;
      font-weight: 700;
      box-shadow: inset 0 1px 0 0 rgba(255,255,255,0.4);
    }

    .order-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .order-owner {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: -0.01em;
      margin: 0;
      color: var(--text-main);
    }

    .order-desc {
      font-size: 11px;
      font-weight: 500;
      color: var(--text-muted);
      margin: 0;
    }

    .status-chip {
      padding: 6px 14px;
      border-radius: 100px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 90px;
      border: 1px solid transparent;
      &.done, &.delivered { background: rgba(16, 185, 129, 0.1); color: #10B981; border-color: rgba(16, 185, 129, 0.2); }
      &.pending { background: rgba(245, 158, 11, 0.1); color: #F59E0B; border-color: rgba(245, 158, 11, 0.2); }
      &.canceled { background: rgba(225, 29, 72, 0.1); color: #E11D48; border-color: rgba(225, 29, 72, 0.2); }
    }

    .activity-list {
       display: flex;
       flex-direction: column;
       gap: 16px;
       margin-top: 8px;
    }

    .activity-item {
       display: flex;
       align-items: center;
       gap: 12px;
       padding: 8px;
       border-radius: 12px;
       transition: background 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);

       &:hover {
         background: var(--bg-color);
       }
    }

    .activity-icon {
       width: 36px;
       height: 36px;
       border-radius: 10px;
       display: flex;
       align-items: center;
       justify-content: center;
       box-shadow: inset 0 1px 0 0 rgba(255,255,255,0.2);

       &.stock { background: rgba(225, 29, 72, 0.1); color: #E11D48; }
       &.order { background: rgba(139, 92, 246, 0.1); color: #8B5CF6; }
       &.info { background: rgba(79, 70, 229, 0.1); color: #4F46E5; }

       mat-icon { font-size: 18px; width: 18px; height: 18px; }
    }

    .activity-content {
       flex: 1;
       overflow: hidden;
    }

    .activity-title {
       font-size: 13px;
       font-weight: 700;
       margin: 0 0 2px 0;
       white-space: nowrap;
       overflow: hidden;
       text-overflow: ellipsis;
       color: var(--text-main);
       letter-spacing: -0.01em;
    }

    .activity-time {
       font-size: 11px;
       font-weight: 500;
       color: var(--text-muted);
       margin: 0;
    }

    .empty-activity {
       text-align: center;
       padding: 32px 0;
       color: var(--text-muted);
       mat-icon { font-size: 40px; width: 40px; height: 40px; opacity: 0.5; margin-bottom: 8px; }
       p { font-size: 14px; font-weight: 600; margin: 0; }
    }

    .view-all-btn {
      width: 100%;
      margin-top: 16px;
      padding: 12px;
      border: 1px solid var(--border-color);
      background: transparent;
      color: var(--text-main);
      font-size: 13px;
      font-weight: 700;
      border-radius: 12px;
      cursor: pointer;
      transition: all 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);

      &:hover {
        background: var(--bg-color);
        border-color: var(--primary);
        color: var(--primary);
        transform: translateY(-1px);
        box-shadow: var(--shadow-sm);
      }
    }

    .table-responsive {
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
      margin: 0 -24px;
      padding: 0 24px;
      @media (max-width: 640px) {
        margin: 0 -16px;
        padding: 0 16px;
      }
    }

    .deals-table {
      width: 100%;
      min-width: 800px;
      border-collapse: separate;
      border-spacing: 0 8px;

      th {
        text-align: left;
        font-size: 12px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        padding: 12px 16px;
        color: var(--text-muted);
        border-bottom: 1px solid var(--border-color);
      }
      td {
        padding: 16px;
        font-size: 14px;
        font-weight: 500;
        color: var(--text-main);
        background: var(--bg-color);
        transition: background 0.2s;

        &:first-child { border-top-left-radius: 12px; border-bottom-left-radius: 12px; }
        &:last-child { border-top-right-radius: 12px; border-bottom-right-radius: 12px; }
      }
      tr:hover td {
        background: var(--surface);
        box-shadow: inset 0 0 0 1px var(--primary);
      }
    }

    .product-info {
      display: flex;
      align-items: center;
      gap: 12px;
      font-weight: 600;
    }

    .product-img {
      width: 36px;
      height: 36px;
      border-radius: 8px;
      background-size: cover;
      background-position: center;
      background-color: var(--bg-color);
    }

    :host {
      display: block;
      min-width: 0;
      container-type: inline-size;
    }

    .snapshot-label {
      margin: 0 0 -12px;
      font-size: 12px;
      font-weight: 600;
      color: var(--text-muted);
    }

    .stats-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }

    .content-row {
      grid-template-columns: minmax(0, 2fr)
                             minmax(0, 1fr)
                             minmax(0, 1fr);
    }

    .content-row > mat-card,
    .stats-grid > app-stat-card,
    .order-left,
    .order-info {
      min-width: 0;
    }

    .order-owner,
    .order-desc {
      overflow-wrap: anywhere;
    }

    .order-avatar,
    .status-chip,
    .activity-icon {
      flex-shrink: 0;
    }

    .dashboard-actions select {
      max-width: 100%;
    }

    .chart-wrapper {
      height: 280px;
      min-height: 250px;
    }

    .drag-handle {
      opacity: 0.6;
    }

    .card-header {
      padding-right: 32px;
      flex-wrap: wrap;
      gap: 10px;
    }

    @container (max-width: 1250px) {
      .stats-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .content-row {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    @container (max-width: 720px) {
      .stats-grid,
      .content-row {
        grid-template-columns: minmax(0, 1fr);
        gap: 16px;
      }

      .dashboard-actions {
        width: 100%;
      }

      .dashboard-actions button {
        flex: 1 1 auto;
        justify-content: center;
      }

      .dashboard-actions select {
        flex: 1 1 100%;
      }

      .chart-wrapper {
        height: 250px;
      }

      .order-item {
        padding: 8px 0;
        gap: 8px;
      }

      .status-chip {
        min-width: 0;
        padding: 5px 8px;
        font-size: 10px;
      }

      .notifications-card {
        order: initial;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .dashboard-container * {
        transition: none !important;
      }
    }

  `]
})
export class DashboardComponent {
  private dashboardService = inject(DashboardService);
  private dialog = inject(MatDialog);
  notificationService = inject(NotificationService);
  themeService = inject(ThemeService);

  notifications = this.notificationService.notifications;


  private readonly layoutStorageKey = 'dashboard-v1-main-layout';

  constructor() {
    this.restoreLayout();
  }

  private saveLayout(): void {
    try {
      localStorage.setItem(
        this.layoutStorageKey,
        JSON.stringify({
          stats: this.stats.map(stat => stat.label),
          widgets: this.rowWidgets
        })
      );
    } catch {
      // Storage may be unavailable.
    }
  }

  private restoreLayout(): void {
    try {
      const raw = localStorage.getItem(this.layoutStorageKey);
      if (!raw) return;

      const saved = JSON.parse(raw);

      if (
        Array.isArray(saved.stats) &&
        saved.stats.length === this.stats.length &&
        new Set(saved.stats).size === this.stats.length &&
        saved.stats.every((label: unknown) =>
          this.stats.some(stat => stat.label === label)
        )
      ) {
        this.stats = [...this.stats].sort(
          (a, b) => saved.stats.indexOf(a.label) -
                    saved.stats.indexOf(b.label)
        );
      }

      const allowed = [
        'analytics', 'orders', 'activity',
        'inventory', 'satisfaction', 'tasks'
      ];

      if (
        Array.isArray(saved.widgets) &&
        new Set(saved.widgets).size === saved.widgets.length &&
        saved.widgets.every((id: unknown) =>
          typeof id === 'string' && allowed.includes(id)
        )
      ) {
        this.rowWidgets = [...saved.widgets];
      }
    } catch {
      // Keep defaults when stored data is invalid.
    }
  }

  onStatsDrop(event: CdkDragDrop<any[]>) {
    const newStats = [...this.stats];
    moveItemInArray(newStats, event.previousIndex, event.currentIndex);
    this.stats = newStats;
    this.saveLayout();
  }

  onWidgetDrop(event: CdkDragDrop<string[]>) {
    const newWidgets = [...this.rowWidgets];
    moveItemInArray(newWidgets, event.previousIndex, event.currentIndex);
    this.rowWidgets = newWidgets;
    this.saveLayout();
  }


  readonly availableWidgets = [
    { id: 'analytics', label: 'Sales Analytics' },
    { id: 'orders', label: 'Recent Orders' },
    { id: 'activity', label: 'Recent Activity' },
    { id: 'inventory', label: 'Inventory Status' },
    { id: 'satisfaction', label: 'Customer Satisfaction' },
    { id: 'tasks', label: 'Pending Tasks' }
  ];

  rowWidgets = ['analytics', 'orders', 'activity'];

  addWidget(id: string): void {
    if (!this.availableWidgets.some(w => w.id === id)) return;
    if (this.rowWidgets.includes(id)) return;

    this.rowWidgets = [...this.rowWidgets, id];
    this.saveLayout();
  }

  removeWidget(id: string): void {
    this.rowWidgets = this.rowWidgets.filter(w => w !== id);
    this.saveLayout();
  }

  resetLayout(): void {
    this.rowWidgets = ['analytics', 'orders', 'activity'];

    const order = [
      'Total User',
      'Total Order',
      'Total Sales',
      'Total Pending'
    ];

    this.stats = [...this.stats].sort(
      (a, b) => order.indexOf(a.label) - order.indexOf(b.label)
    );

    this.saveLayout();
  }


  stats = [
    { label: 'Total User', value: '40,689', emoji: '👥', iconBg: 'rgba(72, 128, 255, 0.1)', trend: 'up' as const, trendValue: '8.5%' },
    { label: 'Total Order', value: '10,293', emoji: '📦', iconBg: 'rgba(255, 168, 0, 0.1)', trend: 'up' as const, trendValue: '1.3%' },
    { label: 'Total Sales', value: '$89,000', emoji: '💰', iconBg: 'rgba(0, 182, 155, 0.1)', trend: 'down' as const, trendValue: '4.3%' },
    { label: 'Total Pending', value: '2,040', emoji: '⏳', iconBg: 'rgba(249, 60, 101, 0.1)', trend: 'up' as const, trendValue: '1.8%' },
  ];

  recentOrders = [
    { name: 'John Doe', item: 'Apple Watch Series 4', status: 'Done', initials: 'JD', color: '#4880FF' },
    { name: 'Moni Roy', item: 'iPhone 12 Pro', status: 'Pending', initials: 'MR', color: '#F93C65' },
    { name: 'Aman Khan', item: 'Samsung Note 10', status: 'Canceled', initials: 'AK', color: '#40C0E0' },
  ];

  dealsDetails = [
    { productName: 'Apple Watch', location: '6096 Marline Crossings', dateTime: '12.09.2019 - 12.53 PM', piece: 423, amount: '$34,295', status: 'Delivered', image: 'https://images.unsplash.com/photo-1544117519-31a4b719223d?w=100&h=100&fit=crop' },
    { productName: 'iPhone Pro Max', location: '6096 Marline Crossings', dateTime: '12.09.2019 - 12.53 PM', piece: 423, amount: '$34,295', status: 'Pending', image: 'https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?w=100&h=100&fit=crop' },
    { productName: 'Macbook Pro', location: '6096 Marline Crossings', dateTime: '12.09.2019 - 12.53 PM', piece: 423, amount: '$34,295', status: 'Canceled', image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=100&h=100&fit=crop' },
    { productName: 'Apple Watch', location: '6096 Marline Crossings', dateTime: '12.09.2019 - 12.53 PM', piece: 423, amount: '$34,295', status: 'Delivered', image: 'https://images.unsplash.com/photo-1544117519-31a4b719223d?w=100&h=100&fit=crop' },
  ];

  // Real-time sales data from mock API
  salesData = toSignal(this.dashboardService.getRealTimeSalesData(), { initialValue: [65, 59, 80, 81, 56, 55, 40, 70, 80, 90, 85, 95] });



  buildCsv(): string {
    const escape = (value: unknown): string =>
      '"' + String(value).replace(/"/g, '""') + '"';

    const rows: unknown[][] = [
      ['Data Type', 'Section', 'Metric', 'Value', 'Previous']
    ];

    for (const stat of this.stats) {
      rows.push([
        'Demo',
        'KPI Snapshot',
        stat.label,
        stat.value,
        ''
      ]);
    }

    const chart = this.lineChartData();

    chart.labels?.forEach((label, index) => {
      rows.push([
        'Demo',
        'Sales Analytics',
        label,
        chart.datasets[0].data[index],
        this.compareEnabled()
          ? chart.datasets[1]?.data[index] ?? ''
          : ''
      ]);
    });

    return rows.map(row =>
      row.map(escape).join(',')
    ).join('\r\n');
  }

  downloadReport(): void {
    const blob = new Blob(
      ['\uFEFF', this.buildCsv()],
      { type: 'text/csv;charset=utf-8;' }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `dashboard-report-${this.chartPeriod()}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  chartPeriod = signal<'month' | 'quarter' | 'half' | 'year'>('year');
  compareEnabled = signal(false);

  setChartPeriod(value: string): void {
    if (
      value === 'month' ||
      value === 'quarter' ||
      value === 'half' ||
      value === 'year'
    ) {
      this.chartPeriod.set(value);
    }
  }

  chartLength = computed(() => ({
    month: 1,
    quarter: 3,
    half: 6,
    year: 12
  })[this.chartPeriod()]);

  lineChartData = computed<ChartConfiguration<'line'>['data']>(() => {
    const isDark = this.themeService.isDarkMode();
    const data = this.salesData().slice(-this.chartLength());
    const primaryColor = isDark ? '#60A5FA' : '#2563EB';

    return {
      datasets: [
        {
          data: data,
          label: 'Sales',
          backgroundColor: isDark ? 'rgba(96, 165, 250, 0.15)' : 'rgba(37, 99, 235, 0.1)',
          borderColor: primaryColor,
          pointBackgroundColor: isDark ? '#0B1120' : '#fff',
          pointBorderColor: primaryColor,
          pointHoverBackgroundColor: primaryColor,
          pointHoverBorderColor: '#fff',
          fill: true,
          tension: 0.4,
          borderWidth: 3
        },
        ...(this.compareEnabled() ? [{
          data: data.map(value => Math.round(value * 0.9)),
          label: 'Previous period (demo)',
          borderColor: '#94A3B8',
          backgroundColor: 'transparent',
          borderDash: [6, 4],
          fill: false,
          tension: 0.4,
          borderWidth: 2
        }] : [])
      ],
      labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].slice(-this.chartLength())
    };
  });

  lineChartOptions = computed<ChartOptions<'line'>>(() => {
    const isDark = this.themeService.isDarkMode();
    const primaryColor = isDark ? '#60A5FA' : '#2563EB';
    const color = isDark ? 'rgba(255, 255, 255, 0.6)' : 'rgba(15, 23, 42, 0.6)';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';

    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: this.compareEnabled() },
        tooltip: {
          backgroundColor: isDark ? '#1E293B' : '#fff',
          titleColor: isDark ? '#F8FAFC' : '#0F172A',
          bodyColor: primaryColor,
          borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
          borderWidth: 1,
          padding: 12,
          displayColors: false
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          grid: { color: gridColor },
          border: { display: false },
          ticks: {
            color: color,
            font: { size: 10, weight: 600 }
          }
        },
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: color,
            font: { size: 10, weight: 600 }
          }
        }
      }
    };
  });
}

