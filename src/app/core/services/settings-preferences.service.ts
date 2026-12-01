import { Injectable, signal } from '@angular/core';

export interface NotificationPreferences {
  emailAlerts: boolean;
  pushNotifications: boolean;
  marketingEmails: boolean;
  weeklyReport: boolean;
}

const DEFAULT_PREFERENCES: NotificationPreferences = {
  emailAlerts: true,
  pushNotifications: true,
  marketingEmails: false,
  weeklyReport: true
};

@Injectable({
  providedIn: 'root'
})
export class SettingsPreferencesService {
  private readonly storageKey =
    'dashstack-notification-preferences-v1';

  private readonly storageError = signal(false);

  readonly storageUnavailable =
    this.storageError.asReadonly();

  private readonly preferencesSignal =
    signal<NotificationPreferences>(this.restore());

  readonly preferences =
    this.preferencesSignal.asReadonly();

  private isValid(value: unknown):
    value is NotificationPreferences {
    if (!value || typeof value !== 'object') {
      return false;
    }

    const candidate =
      value as Record<string, unknown>;

    return Object.keys(DEFAULT_PREFERENCES).every(
      key => typeof candidate[key] === 'boolean'
    );
  }

  updatePreferences(value: unknown): boolean {
    if (!this.isValid(value)) return false;

    const preferences: NotificationPreferences = {
      emailAlerts: value.emailAlerts,
      pushNotifications: value.pushNotifications,
      marketingEmails: value.marketingEmails,
      weeklyReport: value.weeklyReport
    };

    this.preferencesSignal.set(preferences);

    try {
      localStorage.setItem(
        this.storageKey,
        JSON.stringify(preferences)
      );

      this.storageError.set(false);
    } catch {
      this.storageError.set(true);
    }

    return true;
  }

  resetPreferences(): void {
    this.updatePreferences({
      ...DEFAULT_PREFERENCES
    });
  }

  private restore(): NotificationPreferences {
    try {
      const raw = localStorage.getItem(this.storageKey);

      if (!raw) return { ...DEFAULT_PREFERENCES };

      const saved = JSON.parse(raw);

      if (!this.isValid(saved)) {
        return { ...DEFAULT_PREFERENCES };
      }

      return {
        emailAlerts: saved.emailAlerts,
        pushNotifications: saved.pushNotifications,
        marketingEmails: saved.marketingEmails,
        weeklyReport: saved.weeklyReport
      };
    } catch {
      return { ...DEFAULT_PREFERENCES };
    }
  }
}
