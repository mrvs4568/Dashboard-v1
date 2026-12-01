import { Component, ChangeDetectionStrategy, signal, computed } from '@angular/core';

import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';

type PlanId = 'starter' | 'standard' | 'premium';
type BillingCycle = 'monthly' | 'yearly';

interface PlanSelection {
  planId: PlanId;
  billing: BillingCycle;
}

@Component({
  selector: 'app-pricing',
  imports: [MatIconModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pricing-container">
      <div class="header-section">
        <h1 class="page-title">Pricing</h1>
        <p class="page-subtitle">Choose the right plan for your business needs</p>
      </div>

      <div class="billing-section">
        <div class="billing-toggle" role="group"
          aria-label="Billing cycle">

          <button type="button"
            [class.active]="billingCycle() === 'monthly'"
            [attr.aria-pressed]="billingCycle() === 'monthly'"
            (click)="setBilling('monthly')">
            Monthly
          </button>

          <button type="button"
            [class.active]="billingCycle() === 'yearly'"
            [attr.aria-pressed]="billingCycle() === 'yearly'"
            (click)="setBilling('yearly')">
            Yearly
            <span class="saving-label">Save 20%</span>
          </button>
        </div>

        <p class="demo-notice">
          Demo pricing only. No payment or real subscription
          will be created.
        </p>

        <div class="current-plan">
          <mat-icon>verified</mat-icon>
          Current demo plan:
          <strong>{{ currentPlan().name }}</strong>
          · {{ selection().billing === 'monthly'
            ? 'Monthly' : 'Yearly' }}
        </div>

        @if (notice()) {
          <p class="selection-notice" role="status">
            {{ notice() }}
          </p>
        }
      </div>

      <div class="pricing-grid">
        @for (plan of plans; track plan.id) {
          <div class="pricing-card"
            [class.featured]="plan.id === 'standard'"
            [class.selected-plan]="isCurrent(plan.id)">

            <div class="card-header">
              @if (plan.id === 'standard') {
                <div class="badge">Recommended</div>
              }

              <span class="plan-name">{{ plan.name }}</span>

              <div class="price">
                <span class="currency">$</span>
                <span class="amount">
                  {{ formatPrice(priceFor(plan.id)) }}
                </span>
                <span class="period">/month</span>
              </div>

              <p class="billing-detail">
                @if (billingCycle() === 'yearly') {
                  &#36;{{ formatPrice(annualPrice(plan.id)) }}
                  billed yearly
                } @else {
                  Billed monthly
                }
              </p>

              @if (billingCycle() === 'yearly' && plan.monthly > 0) {
                <p class="annual-saving">
                  Save &#36;{{ formatPrice(annualSavings(plan.id)) }}/year
                </p>
              }
            </div>

            <div class="card-body">
              <ul class="features-list">
                @for (feature of plan.features; track feature.label) {
                  <li [class.disabled]="!feature.included">
                    <mat-icon>
                      {{ feature.included ? 'check_circle' : 'cancel' }}
                    </mat-icon>
                    {{ feature.label }}
                  </li>
                }
              </ul>
            </div>

            <div class="card-footer">
              <button mat-flat-button
                class="plan-btn"
                [class.primary]="plan.id === 'standard'"
                [class.secondary]="plan.id !== 'standard'"
                [disabled]="isCurrent(plan.id)"
                (click)="selectPlan(plan.id)">
                {{ isCurrent(plan.id)
                  ? 'Current Plan' : 'Select ' + plan.name }}
              </button>
            </div>
          </div>
        }
      </div>

      @if (pendingSelection(); as pending) {
        <section class="confirmation-panel"
          aria-label="Confirm demo plan selection">

          <h2>Confirm Plan Selection</h2>

          <p>
            Switch to <strong>{{ planName(pending.planId) }}</strong>
            with {{ pending.billing }} billing?
          </p>

          <p>
            Demo total:
            <strong>
              &#36;{{ formatPrice(selectionPrice(pending)) }}
              /{{ pending.billing === 'yearly' ? 'year' : 'month' }}
            </strong>
          </p>

          <p class="demo-notice">
            No payment will be collected.
          </p>

          <div class="confirmation-actions">
            <button mat-stroked-button
              (click)="cancelSelection()">
              Cancel
            </button>

            <button mat-flat-button
              color="primary"
              (click)="confirmSelection()">
              Confirm Selection
            </button>
          </div>
        </section>
      }

      <section class="comparison-section">
        <h2 class="section-title">Compare Plans</h2>

        <div class="comparison-scroll"
          tabindex="0"
          aria-label="Scrollable plan comparison">

          <table class="comparison-table">
            <thead>
              <tr>
                <th scope="col">Features</th>

                @for (plan of plans; track plan.id) {
                  <th scope="col">{{ plan.name }}</th>
                }
              </tr>
            </thead>

            <tbody>
              @for (row of comparisonRows; track row.name) {
                <tr>
                  <th scope="row">{{ row.name }}</th>

                  @for (value of row.values; track $index) {
                    <td>{{ value }}</td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <div class="faq-section">
        <h2 class="section-title">Frequently Asked Questions</h2>
        <div class="faq-grid">
          <div class="faq-item">
            <h3>Can I change plans later?</h3>
            <p>Yes. Select another plan and confirm your choice. Your demo selection is saved in this browser.</p>
          </div>
          <div class="faq-item">
            <h3>Is there a free trial available?</h3>
            <p>This is a frontend pricing demonstration. No live trial, subscription or payment processing is enabled.</p>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .billing-section {
      text-align: center;
      margin-bottom: 40px;
    }

    .billing-toggle {
      display: inline-flex;
      max-width: 100%;
      padding: 5px;
      gap: 4px;
      background: var(--surface);
      border: 1px solid var(--border-color);
      border-radius: 12px;
    }

    .billing-toggle button {
      padding: 12px 18px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      color: var(--text-main);
      font-weight: 600;
      cursor: pointer;
    }

    .billing-toggle button.active {
      background: var(--primary);
      color: white;
    }

    .saving-label {
      display: inline-block;
      margin-left: 5px;
      font-size: 11px;
    }

    .demo-notice, .billing-detail {
      color: var(--text-muted);
      font-size: 13px;
      line-height: 1.5;
    }

    .current-plan {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      align-items: center;
      gap: 6px;
      padding: 12px;
      color: var(--text-main);
    }

    .current-plan mat-icon {
      color: #10b981;
    }

    .annual-saving, .selection-notice {
      color: color-mix(
        in srgb, var(--text-main) 40%, #10b981
      );
      font-size: 13px;
      font-weight: 600;
    }

    .confirmation-panel {
      padding: 24px;
      margin-bottom: 32px;
      background: var(--surface);
      color: var(--text-main);
      border: 1px solid var(--primary);
      border-radius: 16px;
    }

    .confirmation-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 12px;
    }

    .comparison-section {
      margin-bottom: 48px;
    }

    .comparison-scroll {
      overflow-x: auto;
      border: 1px solid var(--border-color);
      border-radius: 16px;
    }

    .comparison-table {
      width: 100%;
      min-width: 520px;
      border-collapse: collapse;
      background: var(--surface);
      color: var(--text-main);
    }

    .comparison-table th,
    .comparison-table td {
      padding: 16px;
      border-bottom: 1px solid var(--border-color);
      text-align: center;
      font-size: 14px;
    }

    .comparison-table th:first-child {
      text-align: left;
    }

    .comparison-table thead {
      background: var(--bg-color);
    }

    .pricing-card.selected-plan {
      box-shadow: inset 0 0 0 1px var(--primary);
    }

    .plan-btn:disabled {
      opacity: .65;
      cursor: default;
      transform: none;
    }

    .pricing-container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 24px;
      animation: fadeIn 0.6s cubic-bezier(0.16, 1, 0.3, 1);
    }

    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(20px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .header-section {
      text-align: center;
      margin-bottom: 64px;
      @media (max-width: 640px) {
        margin-bottom: 32px;
      }
    }

    .page-title {
      font-size: 42px;
      font-weight: 800;
      color: var(--text-main);
      margin: 0 0 12px 0;
      letter-spacing: -1.5px;
      @media (max-width: 640px) {
        font-size: 32px;
      }
    }

    .page-subtitle {
      font-size: 18px;
      color: var(--text-main);
      opacity: 0.6;
      margin: 0;
    }

    .pricing-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 32px;
      margin-bottom: 80px;

      @media (max-width: 1024px) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      @media (max-width: 768px) {
        grid-template-columns: 1fr;
        gap: 24px;
      }
    }

    .pricing-card {
      background: var(--surface);
      border: 1px solid var(--border-color);
      border-radius: 24px;
      min-width: 0;
      padding: clamp(20px, 3vw, 40px);
      display: flex;
      flex-direction: column;
      transition: all 0.3s ease;
      position: relative;

      &:hover {
        transform: translateY(-8px);
        box-shadow: 0 20px 40px rgba(0,0,0,0.08);
        border-color: var(--primary);
      }

      @media (max-width: 640px) {
        padding: 32px;
      }
    }

    .pricing-card.featured {
      border: 2px solid var(--primary);
      background: var(--surface);
      transform: none;
      z-index: 10;

      @media (max-width: 1024px) {
        transform: none;
      }

      .plan-name { color: var(--primary); }
    }

    .badge {
      position: absolute;
      top: 0;
      left: 50%;
      transform: translate(-50%, -50%);
      background: var(--primary);
      color: white;
      padding: 6px 16px;
      border-radius: 99px;
      font-size: 12px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 1px;
    }

    .card-header {
      text-align: center;
      margin-bottom: 32px;
    }

    .plan-name {
      font-size: 20px;
      font-weight: 800;
      color: var(--text-main);
      margin-bottom: 16px;
      display: block;
    }

    .price {
      display: flex;
      align-items: baseline;
      justify-content: center;
      gap: 4px;

      .currency { font-size: 24px; font-weight: 700; color: var(--text-main); opacity: 0.8; }
      .amount { font-size: clamp(32px, 4vw, 56px); font-weight: 800; color: var(--text-main); letter-spacing: -2px; }
      .period { font-size: 16px; color: var(--text-main); opacity: 0.5; font-weight: 600; }
    }

    .card-body {
      flex: 1;
      margin-bottom: 40px;
    }

    .features-list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 16px;

      li {
        display: flex;
        align-items: center;
        gap: 12px;
        font-size: 15px;
        font-weight: 600;
        color: var(--text-main);
        opacity: 0.9;

        mat-icon { font-size: 20px; width: 20px; height: 20px; color: #10b981; }

        &.disabled {
          opacity: 0.4;
          mat-icon { color: var(--text-main); }
        }
      }
    }

    .plan-btn {
      width: 100%;
      height: 52px;
      border-radius: 12px;
      font-weight: 800;
      font-size: 15px;
      transition: all 0.2s;

      &.primary {
        background: var(--primary);
        color: white;
      }

      &.secondary {
        background: var(--bg-color);
        color: var(--text-main);
        border: 1px solid var(--border-color);
      }

      &:hover {
        transform: scale(1.02);
      }
    }

    .faq-section {
      text-align: center;
    }

    .section-title {
      font-size: 32px;
      font-weight: 800;
      color: var(--text-main);
      margin-bottom: 48px;
    }

    .faq-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 40px;
      text-align: left;

      @media (max-width: 768px) {
        grid-template-columns: 1fr;
        gap: 24px;
      }
    }

    .faq-item {
      h3 { font-size: 18px; font-weight: 800; color: var(--text-main); margin-bottom: 12px; }
      p { color: var(--text-main); opacity: 0.7; line-height: 1.6; margin: 0; }
    }
  `]
})
export class PricingComponent {
  private readonly storageKey = 'dashstack-pricing-v1';

  readonly annualDiscount = 0.20;

  readonly plans = [
    {
      id: 'starter' as PlanId,
      name: 'Starter',
      monthly: 0,
      features: [
        { label: 'Free Custom Domain', included: true },
        { label: '2 GB Storage', included: true },
        { label: 'Basic Support', included: true },
        { label: 'Advanced Analytics', included: false },
        { label: 'Custom Reports', included: false }
      ]
    },
    {
      id: 'standard' as PlanId,
      name: 'Standard',
      monthly: 49,
      features: [
        { label: 'Free Custom Domain', included: true },
        { label: '20 GB Storage', included: true },
        { label: 'Priority Support', included: true },
        { label: 'Advanced Analytics', included: true },
        { label: 'Custom Reports', included: false }
      ]
    },
    {
      id: 'premium' as PlanId,
      name: 'Premium',
      monthly: 99,
      features: [
        { label: 'Free Custom Domain', included: true },
        { label: 'Unlimited Storage', included: true },
        { label: '24/7 Premium Support', included: true },
        { label: 'Advanced Analytics', included: true },
        { label: 'Custom Reports', included: true }
      ]
    }
  ];

  readonly comparisonRows = [
    {
      name: 'Custom domain',
      values: ['Included', 'Included', 'Included']
    },
    {
      name: 'Storage',
      values: ['2 GB', '20 GB', 'Unlimited']
    },
    {
      name: 'Support',
      values: ['Basic', 'Priority', '24/7 Premium']
    },
    {
      name: 'Advanced analytics',
      values: ['Not included', 'Included', 'Included']
    },
    {
      name: 'Custom reports',
      values: ['Not included', 'Not included', 'Included']
    }
  ];

  readonly selection = signal<PlanSelection>(
    this.restoreSelection()
  );

  readonly billingCycle = signal<BillingCycle>(
    this.selection().billing
  );

  readonly pendingSelection = signal<PlanSelection | null>(null);

  readonly notice = signal('');

  readonly currentPlan = computed(() =>
    this.plans.find(
      plan => plan.id === this.selection().planId
    ) ?? this.plans[0]
  );

  private validPlan(id: unknown): id is PlanId {
    return this.plans.some(plan => plan.id === id);
  }

  private validBilling(value: unknown): value is BillingCycle {
    return value === 'monthly' || value === 'yearly';
  }

  private round(value: number): number {
    return Math.round(value * 100) / 100;
  }

  monthlyPrice(id: PlanId): number {
    return this.plans.find(
      plan => plan.id === id
    )?.monthly ?? 0;
  }

  annualPrice(id: PlanId): number {
    return this.round(
      this.monthlyPrice(id) * 12 *
      (1 - this.annualDiscount)
    );
  }

  annualSavings(id: PlanId): number {
    return this.round(
      this.monthlyPrice(id) * 12 - this.annualPrice(id)
    );
  }

  priceFor(id: PlanId): number {
    return this.billingCycle() === 'yearly'
      ? this.round(this.annualPrice(id) / 12)
      : this.monthlyPrice(id);
  }

  formatPrice(value: number): string {
    return Number.isInteger(value)
      ? String(value)
      : value.toFixed(2);
  }

  planName(id: PlanId): string {
    return this.plans.find(
      plan => plan.id === id
    )?.name ?? '';
  }

  selectionPrice(value: PlanSelection): number {
    return value.billing === 'yearly'
      ? this.annualPrice(value.planId)
      : this.monthlyPrice(value.planId);
  }

  setBilling(value: BillingCycle): void {
    if (!this.validBilling(value)) return;

    this.billingCycle.set(value);
    this.pendingSelection.set(null);
    this.notice.set('');
  }

  isCurrent(id: PlanId): boolean {
    return this.selection().planId === id &&
      this.selection().billing === this.billingCycle();
  }

  selectPlan(id: PlanId): void {
    if (!this.validPlan(id) || this.isCurrent(id)) return;

    this.notice.set('');

    this.pendingSelection.set({
      planId: id,
      billing: this.billingCycle()
    });
  }

  cancelSelection(): void {
    this.pendingSelection.set(null);
  }

  confirmSelection(): void {
    const pending = this.pendingSelection();

    if (
      !pending ||
      !this.validPlan(pending.planId) ||
      !this.validBilling(pending.billing)
    ) return;

    this.selection.set({ ...pending });
    this.billingCycle.set(pending.billing);
    this.pendingSelection.set(null);

    try {
      localStorage.setItem(
        this.storageKey,
        JSON.stringify(pending)
      );

      this.notice.set(
        this.planName(pending.planId) +
        ' demo plan selected successfully.'
      );
    } catch {
      this.notice.set(
        'Demo plan selected for this session. Storage unavailable.'
      );
    }
  }

  private restoreSelection(): PlanSelection {
    const fallback: PlanSelection = {
      planId: 'starter',
      billing: 'monthly'
    };

    try {
      const raw = localStorage.getItem(this.storageKey);

      if (!raw) return fallback;

      const saved = JSON.parse(raw);

      if (
        !saved ||
        !this.validPlan(saved.planId) ||
        !this.validBilling(saved.billing)
      ) return fallback;

      return {
        planId: saved.planId,
        billing: saved.billing
      };
    } catch {
      return fallback;
    }
  }
}
