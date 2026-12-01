import { Injectable, signal } from '@angular/core';

export const PROFILE_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney'
] as const;

export interface UserProfile {
  name: string;
  email: string;
  avatar: string;
  role: string;
  title: string;
  bio: string;
  timezone: string;
}

const DEFAULT_AVATAR = '/images/demo-avatar.svg';

const DEFAULT_PROFILE: UserProfile = {
  name: 'Demo User',
  email: 'demo@example.com',
  avatar: DEFAULT_AVATAR,
  role: 'Demo Admin',
  title: 'Demo Admin',
  bio: 'Sample dashboard profile. Changes are not stored on a server.',
  timezone: 'UTC'
};

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private readonly storageKey = 'dashstack-profile-v1';

  private readonly storageError = signal(false);

  readonly storageUnavailable =
    this.storageError.asReadonly();

  private readonly userSignal = signal<UserProfile>(
    this.restore()
  );

  currentUser = this.userSignal.asReadonly();

  validateProfile(profile: UserProfile): string | null {
    if (
      typeof profile.name !== 'string' ||
      !profile.name.trim() ||
      profile.name.trim().length > 100
    ) {
      return 'Enter a valid name of up to 100 characters.';
    }

    if (
      typeof profile.email !== 'string' ||
      profile.email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        profile.email.trim()
      )
    ) {
      return 'Enter a valid email address.';
    }

    if (
      typeof profile.title !== 'string' ||
      profile.title.length > 100
    ) {
      return 'Job title must not exceed 100 characters.';
    }

    if (
      typeof profile.bio !== 'string' ||
      profile.bio.length > 500
    ) {
      return 'Bio must not exceed 500 characters.';
    }

    if (!PROFILE_TIMEZONES.some(
      zone => zone === profile.timezone
    )) {
      return 'Select a valid timezone.';
    }

    if (!this.isValidAvatar(profile.avatar)) {
      return 'Select a valid local avatar image.';
    }

    return null;
  }

  isValidAvatar(avatar: unknown): avatar is string {
    if (avatar === DEFAULT_AVATAR) return true;

    return typeof avatar === 'string' &&
      avatar.length <= 750000 &&
      /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/
        .test(avatar);
  }

  updateProfile(profile: Partial<UserProfile>): boolean {
    const current = this.userSignal();

    const next: UserProfile = {
      name: profile.name ?? current.name,
      email: profile.email ?? current.email,
      avatar: profile.avatar ?? current.avatar,
      title: profile.title ?? current.title,
      bio: profile.bio ?? current.bio,
      timezone: profile.timezone ?? current.timezone,
      role: DEFAULT_PROFILE.role
    };

    if (this.validateProfile(next)) return false;

    next.name = next.name.trim();
    next.email = next.email.trim().toLowerCase();
    next.title = next.title.trim();
    next.bio = next.bio.trim();

    this.save(next);

    return true;
  }

  updateAvatar(avatar: string): boolean {
    if (!this.isValidAvatar(avatar)) return false;

    return this.updateProfile({ avatar });
  }

  removeAvatar(): void {
    this.updateProfile({ avatar: DEFAULT_AVATAR });
  }

  resetProfile(): void {
    this.save({ ...DEFAULT_PROFILE });
  }

  private save(profile: UserProfile): void {
    this.userSignal.set(profile);

    try {
      localStorage.setItem(
        this.storageKey,
        JSON.stringify(profile)
      );

      this.storageError.set(false);
    } catch {
      this.storageError.set(true);
    }
  }

  private restore(): UserProfile {
    try {
      const raw = localStorage.getItem(this.storageKey);

      if (!raw) return { ...DEFAULT_PROFILE };

      const saved = JSON.parse(raw);

      if (!saved || typeof saved !== 'object') {
        return { ...DEFAULT_PROFILE };
      }

      const profile: UserProfile = {
        name: saved.name,
        email: saved.email,
        avatar: saved.avatar,
        title: saved.title,
        bio: saved.bio,
        timezone: saved.timezone,
        role: DEFAULT_PROFILE.role
      };

      if (this.validateProfile(profile)) {
        return { ...DEFAULT_PROFILE };
      }

      return profile;
    } catch {
      return { ...DEFAULT_PROFILE };
    }
  }
}
