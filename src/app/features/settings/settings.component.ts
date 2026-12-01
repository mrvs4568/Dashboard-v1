import {
  Component,
  ChangeDetectionStrategy,
  signal,
  inject,
  OnDestroy
} from '@angular/core';

import {
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators
} from '@angular/forms';

import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatDividerModule } from '@angular/material/divider';

import {
  LucideUser,
  LucideBell,
  LucidePalette,
  LucideShield,
  LucideCheck
} from '@lucide/angular';

import {
  UserService,
  PROFILE_TIMEZONES
} from '../../core/services/user.service';

import {
  SettingsPreferencesService
} from '../../core/services/settings-preferences.service';

import {
  ThemeService,
  ThemeMode
} from '../../core/services/theme.service';

type SettingsTab =
  'profile' | 'notifications' | 'appearance' | 'security';

@Component({
  selector: 'app-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatSlideToggleModule,
    MatInputModule,
    MatFormFieldModule,
    MatSelectModule,
    MatDividerModule,
    LucideUser,
    LucideBell,
    LucidePalette,
    LucideShield,
    LucideCheck
  ],
  templateUrl: './settings.component.html',
  styleUrls: ['./settings.component.scss']
})
export class SettingsComponent implements OnDestroy {
  readonly userService = inject(UserService);
  readonly preferencesService =
    inject(SettingsPreferencesService);
  readonly themeService = inject(ThemeService);

  readonly timezones = PROFILE_TIMEZONES;

  readonly activeTab = signal<SettingsTab>('profile');

  readonly savedMessage = signal<string | null>(null);
  readonly messageType = signal<'success' | 'error'>('success');

  readonly avatarLoading = signal(false);

  profileForm: FormGroup;
  notificationsForm: FormGroup;
  securityForm: FormGroup;

  private avatarRequest = 0;
  private destroyed = false;

  constructor(private fb: FormBuilder) {
    this.profileForm = this.fb.group({
      firstName: ['', [
        Validators.required,
        Validators.maxLength(100)
      ]],
      lastName: ['', Validators.maxLength(100)],
      email: ['', [
        Validators.required,
        Validators.email,
        Validators.maxLength(254)
      ]],
      title: ['', Validators.maxLength(100)],
      bio: ['', Validators.maxLength(500)],
      timezone: ['UTC', Validators.required]
    });

    this.loadProfileForm();

    this.notificationsForm = this.fb.group({
      ...this.preferencesService.preferences()
    });

    this.securityForm = this.fb.group({
      currentPassword: [{ value: '', disabled: true }],
      newPassword: [{ value: '', disabled: true }],
      confirmPassword: [{ value: '', disabled: true }],
      twoFactorAuth: [{ value: false, disabled: true }]
    });
  }

  setTab(tab: SettingsTab): void {
    const allowed = [
      'profile',
      'notifications',
      'appearance',
      'security'
    ];

    if (!allowed.includes(tab)) return;

    this.activeTab.set(tab);
    this.savedMessage.set(null);
  }

  private loadProfileForm(): void {
    const profile = this.userService.currentUser();

    const [firstName, ...lastName] =
      profile.name.trim().split(/\s+/);

    this.profileForm.reset({
      firstName,
      lastName: lastName.join(' '),
      email: profile.email,
      title: profile.title,
      bio: profile.bio,
      timezone: profile.timezone
    });
  }

  saveProfile(): void {
    this.profileForm.markAllAsTouched();

    if (this.profileForm.invalid) {
      this.showSaveMessage(
        'Please correct the profile fields.',
        'error'
      );
      return;
    }

    const value = this.profileForm.getRawValue();

    const name = [
      value.firstName,
      value.lastName
    ].map(item => String(item ?? '').trim())
      .filter(Boolean)
      .join(' ');

    const profile = {
      name,
      email: String(value.email ?? '').trim(),
      title: String(value.title ?? '').trim(),
      bio: String(value.bio ?? '').trim(),
      timezone: value.timezone
    };

    const error = this.userService.validateProfile({
      ...this.userService.currentUser(),
      ...profile
    });

    if (error) {
      this.showSaveMessage(error, 'error');
      return;
    }

    if (!this.userService.updateProfile(profile)) {
      this.showSaveMessage(
        'Unable to update the profile.',
        'error'
      );
      return;
    }

    this.profileForm.markAsPristine();

    this.showSaveMessage(
      this.userService.storageUnavailable()
        ? 'Profile updated for this session only. Browser storage is unavailable.'
        : 'Demo profile saved on this device.'
    );
  }

  discardProfileChanges(): void {
    this.loadProfileForm();
    this.savedMessage.set(null);
  }

  resetProfile(): void {
    this.avatarRequest++;
    this.avatarLoading.set(false);

    this.userService.resetProfile();
    this.loadProfileForm();

    this.showSaveMessage(
      this.userService.storageUnavailable()
        ? 'Profile reset for this session only.'
        : 'Default demo profile restored.'
    );
  }

  async uploadAvatar(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    input.value = '';

    if (!file) return;

    const request = ++this.avatarRequest;
    this.avatarLoading.set(false);

    const allowed = [
      'image/png',
      'image/jpeg',
      'image/webp'
    ];

    if (
      !allowed.includes(file.type) ||
      file.size === 0 ||
      file.size > 500 * 1024
    ) {
      this.showSaveMessage(
        'Select a PNG, JPEG or WebP image up to 500 KB.',
        'error'
      );
      return;
    }

    this.avatarLoading.set(true);

    try {
      const data = await this.readAvatar(file);

      if (
        this.destroyed ||
        request !== this.avatarRequest
      ) return;

      await this.verifyImage(data);

      if (
        this.destroyed ||
        request !== this.avatarRequest
      ) return;

      if (!this.userService.updateAvatar(data)) {
        throw new Error('Invalid avatar');
      }

      this.showSaveMessage(
        this.userService.storageUnavailable()
          ? 'Avatar updated for this session only.'
          : 'Avatar saved on this device.'
      );
    } catch {
      if (
        !this.destroyed &&
        request === this.avatarRequest
      ) {
        this.showSaveMessage(
          'Unable to read this image. Choose a valid image file.',
          'error'
        );
      }
    } finally {
      if (
        !this.destroyed &&
        request === this.avatarRequest
      ) {
        this.avatarLoading.set(false);
      }
    }
  }

  private readAvatar(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Invalid image data'));
        }
      };

      reader.onerror = () =>
        reject(new Error('Image read failed'));

      reader.onabort = () =>
        reject(new Error('Image read cancelled'));

      reader.readAsDataURL(file);
    });
  }

  private verifyImage(data: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const image = new Image();

      image.onload = () => {
        if (
          image.naturalWidth > 0 &&
          image.naturalHeight > 0 &&
          image.naturalWidth <= 4096 &&
          image.naturalHeight <= 4096
        ) {
          resolve();
        } else {
          reject(new Error('Invalid image dimensions'));
        }
      };

      image.onerror = () =>
        reject(new Error('Invalid image'));

      image.src = data;
    });
  }

  removeAvatar(): void {
    this.avatarRequest++;
    this.avatarLoading.set(false);

    this.userService.removeAvatar();

    this.showSaveMessage(
      this.userService.storageUnavailable()
        ? 'Avatar reset for this session only.'
        : 'Default avatar restored.'
    );
  }

  saveNotifications(): void {
    const saved = this.preferencesService.updatePreferences(
      this.notificationsForm.getRawValue()
    );

    if (!saved) {
      this.showSaveMessage(
        'Invalid notification preferences.',
        'error'
      );
      return;
    }

    this.notificationsForm.markAsPristine();

    this.showSaveMessage(
      this.preferencesService.storageUnavailable()
        ? 'Preferences updated for this session only.'
        : 'Demo notification preferences saved on this device.'
    );
  }

  resetNotifications(): void {
    this.preferencesService.resetPreferences();

    this.notificationsForm.reset({
      ...this.preferencesService.preferences()
    });

    this.showSaveMessage(
      this.preferencesService.storageUnavailable()
        ? 'Preferences reset for this session only.'
        : 'Default notification preferences restored.'
    );
  }

  selectTheme(mode: ThemeMode): void {
    if (!this.themeService.setTheme(mode)) return;

    this.showSaveMessage(
      'Appearance updated: ' + mode + '.'
    );
  }

  saveSecurity(): void {
    this.securityForm.reset({
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
      twoFactorAuth: false
    });

    this.showSaveMessage(
      'Security settings are unavailable in this demo.',
      'error'
    );
  }

  private showSaveMessage(
    message: string,
    type: 'success' | 'error' = 'success'
  ): void {
    this.messageType.set(type);
    this.savedMessage.set(message);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.avatarRequest++;
  }
}
