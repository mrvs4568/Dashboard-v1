import { Injectable, signal } from '@angular/core';

export const USER_ROLES = [
  'Admin',
  'Editor',
  'Contributor',
  'Designer',
  'Viewer'
] as const;

export const USER_STATUSES = [
  'Active',
  'Inactive'
] as const;

export type UserRole = typeof USER_ROLES[number];
export type UserStatus = typeof USER_STATUSES[number];

export interface UserData {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  lastActive: string;
}

export interface UserInput {
  name: string;
  email: string;
  role: string;
  status: string;
}

interface DirectoryState {
  users: UserData[];
  nextId: number;
}

const DEFAULT_USERS: UserData[] = [
  {
    id: '1',
    name: 'Moni Roy',
    email: 'moni.roy@example.com',
    role: 'Admin',
    status: 'Active',
    lastActive: '2 mins ago'
  },
  {
    id: '2',
    name: 'Jhon Doe',
    email: 'jhon.doe@example.com',
    role: 'Editor',
    status: 'Active',
    lastActive: '1 day ago'
  },
  {
    id: '3',
    name: 'Sarah Connor',
    email: 'sarah.c@example.com',
    role: 'Contributor',
    status: 'Inactive',
    lastActive: '2 days ago'
  },
  {
    id: '4',
    name: 'James Smith',
    email: 'james.s@example.com',
    role: 'Admin',
    status: 'Active',
    lastActive: '5 mins ago'
  },
  {
    id: '5',
    name: 'Lily Evans',
    email: 'lily.e@example.com',
    role: 'Editor',
    status: 'Active',
    lastActive: '1 hour ago'
  },
  {
    id: '6',
    name: 'Robert Fox',
    email: 'robert.f@example.com',
    role: 'Viewer',
    status: 'Inactive',
    lastActive: '1 week ago'
  },
  {
    id: '7',
    name: 'Aman Khan',
    email: 'aman.k@example.com',
    role: 'Admin',
    status: 'Active',
    lastActive: 'Just now'
  },
  {
    id: '8',
    name: 'Zoe Bell',
    email: 'zoe.b@example.com',
    role: 'Designer',
    status: 'Inactive',
    lastActive: '3 hours ago'
  }
];

@Injectable({
  providedIn: 'root'
})
export class UsersDirectoryService {
  private readonly storageKey = 'dashstack-users-v1';

  private readonly state = signal<DirectoryState>(
    this.restore()
  );

  private readonly storageError = signal(false);

  readonly storageUnavailable =
    this.storageError.asReadonly();

  getUsers(): UserData[] {
    return this.state().users.map(user => ({ ...user }));
  }

  private defaultState(): DirectoryState {
    return {
      users: DEFAULT_USERS.map(user => ({ ...user })),
      nextId: 9
    };
  }

  private normalize(input: UserInput): UserInput {
    return {
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      role: input.role,
      status: input.status
    };
  }

  validate(input: UserInput, excludeId?: string): string | null {
    if (
      !input ||
      typeof input.name !== 'string' ||
      typeof input.email !== 'string'
    ) {
      return 'Invalid user details.';
    }

    const value = this.normalize(input);

    if (!value.name || value.name.length > 100) {
      return 'Enter a name between 1 and 100 characters.';
    }

    if (
      value.email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)
    ) {
      return 'Enter a valid email address.';
    }

    if (!USER_ROLES.includes(value.role as UserRole)) {
      return 'Select a valid role.';
    }

    if (!USER_STATUSES.includes(value.status as UserStatus)) {
      return 'Select a valid status.';
    }

    if (
      this.state().users.some(user =>
        user.id !== excludeId &&
        user.email.toLowerCase() === value.email
      )
    ) {
      return 'This email address is already in use.';
    }

    return null;
  }

  create(input: UserInput): UserData | null {
    if (this.validate(input)) return null;

    const value = this.normalize(input);
    const current = this.state();

    if (
      !Number.isSafeInteger(current.nextId + 1)
    ) return null;

    const user: UserData = {
      id: String(current.nextId),
      name: value.name,
      email: value.email,
      role: value.role as UserRole,
      status: value.status as UserStatus,
      lastActive: 'Never'
    };

    this.save({
      users: [user, ...current.users],
      nextId: current.nextId + 1
    });

    return { ...user };
  }

  update(id: string, input: UserInput): UserData | null {
    const current = this.state();

    const existing = current.users.find(
      user => user.id === id
    );

    if (!existing || this.validate(input, id)) {
      return null;
    }

    const value = this.normalize(input);

    const updated: UserData = {
      ...existing,
      name: value.name,
      email: value.email,
      role: value.role as UserRole,
      status: value.status as UserStatus
    };

    this.save({
      ...current,
      users: current.users.map(user =>
        user.id === id ? updated : user
      )
    });

    return { ...updated };
  }

  delete(id: string): boolean {
    const current = this.state();

    if (!current.users.some(user => user.id === id)) {
      return false;
    }

    this.save({
      ...current,
      users: current.users.filter(
        user => user.id !== id
      )
    });

    return true;
  }

  bulkDelete(ids: string[]): number {
    const selected = new Set(ids);
    const current = this.state();

    const users = current.users.filter(
      user => !selected.has(user.id)
    );

    const removed = current.users.length - users.length;

    if (removed > 0) {
      this.save({ ...current, users });
    }

    return removed;
  }

  bulkStatus(ids: string[], status: UserStatus): number {
    if (!USER_STATUSES.includes(status)) return 0;

    const selected = new Set(ids);
    const current = this.state();

    let changed = 0;

    const users = current.users.map(user => {
      if (
        !selected.has(user.id) ||
        user.status === status
      ) return user;

      changed++;

      return { ...user, status };
    });

    if (changed > 0) {
      this.save({ ...current, users });
    }

    return changed;
  }

  private save(state: DirectoryState): void {
    this.state.set(state);

    try {
      localStorage.setItem(
        this.storageKey,
        JSON.stringify(state)
      );

      this.storageError.set(false);
    } catch {
      this.storageError.set(true);
    }
  }

  private restore(): DirectoryState {
    try {
      const raw = localStorage.getItem(this.storageKey);

      if (!raw) return this.defaultState();

      const saved = JSON.parse(raw);

      if (
        !saved ||
        !Array.isArray(saved.users) ||
        !Number.isSafeInteger(saved.nextId) ||
        saved.nextId < 9
      ) return this.defaultState();

      const ids = new Set<string>();
      const emails = new Set<string>();

      for (const user of saved.users) {
        if (
          !user ||
          typeof user.id !== 'string' ||
          !/^[1-9]\d*$/.test(user.id) ||
          !Number.isSafeInteger(Number(user.id)) ||
          Number(user.id) >= saved.nextId ||
          typeof user.name !== 'string' ||
          !user.name.trim() ||
          user.name.length > 100 ||
          typeof user.email !== 'string' ||
          user.email.length > 254 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user.email) ||
          !USER_ROLES.includes(user.role) ||
          !USER_STATUSES.includes(user.status) ||
          typeof user.lastActive !== 'string'
        ) return this.defaultState();

        const email = user.email.toLowerCase();

        if (
          ids.has(user.id) ||
          emails.has(email)
        ) return this.defaultState();

        ids.add(user.id);
        emails.add(email);
      }

      return {
        users: saved.users.map((user: UserData) => ({
          id: user.id,
          name: user.name,
          email: user.email.toLowerCase(),
          role: user.role,
          status: user.status,
          lastActive: user.lastActive
        })),
        nextId: saved.nextId
      };
    } catch {
      return this.defaultState();
    }
  }
}
