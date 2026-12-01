import '@angular/compiler';
import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as core from '@angular/core';
import * as forms from '@angular/forms';

function loadModule(path, dependencies = {}, overrides = {}) {
  const source = readFileSync(path, 'utf8');

  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      experimentalDecorators: true
    }
  }).outputText;

  const module = { exports: {} };

  const mockRequire = name => {
    if (name === '@angular/core') {
      return {
        ...core,
        Injectable: () => target => target,
        Component: () => target => target,
        inject: token => token,
        ...overrides
      };
    }

    if (name === '@angular/forms') return forms;

    return dependencies[name] ?? {};
  };

  new Function(
    'require',
    'module',
    'exports',
    compiled
  )(mockRequire, module, module.exports);

  return module.exports;
}

const profileKey = 'dashstack-profile-v1';
const preferencesKey = 'dashstack-notification-preferences-v1';

const { UserService, PROFILE_TIMEZONES } = loadModule(
  'src/app/core/services/user.service.ts'
);

const { SettingsPreferencesService } = loadModule(
  'src/app/core/services/settings-preferences.service.ts'
);

let storage;
let originalGlobals;
let systemListener;
let bodyDark;
let effects;

beforeEach(() => {
  storage = new Map();
  bodyDark = false;
  effects = [];
  systemListener = undefined;

  originalGlobals = new Map();

  const globals = {
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value)),
      removeItem: key => storage.delete(key)
    },

    window: {
      matchMedia: () => ({
        matches: false,
        addEventListener: (name, callback) => {
          systemListener = callback;
        },
        removeEventListener: (name, callback) => {
          if (systemListener === callback) {
            systemListener = undefined;
          }
        }
      })
    },

    document: {
      body: {
        classList: {
          toggle: (name, enabled) => {
            bodyDark = enabled;
          }
        }
      }
    }
  };

  for (const [key, value] of Object.entries(globals)) {
    originalGlobals.set(
      key,
      Object.getOwnPropertyDescriptor(globalThis, key)
    );

    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value
    });
  }
});

afterEach(() => {
  for (const [key, descriptor] of originalGlobals) {
    if (descriptor) {
      Object.defineProperty(globalThis, key, descriptor);
    } else {
      delete globalThis[key];
    }
  }
});

function createTheme() {
  const { ThemeService } = loadModule(
    'src/app/core/services/theme.service.ts',
    {},
    {
      effect: callback => {
        effects.push(callback);
        callback();
        return { destroy() {} };
      }
    }
  );

  return new ThemeService();
}

function flushEffects() {
  for (const effect of effects) effect();
}

function createComponent() {
  const user = new UserService();
  const preferences = new SettingsPreferencesService();
  const theme = createTheme();

  const { SettingsComponent } = loadModule(
    'src/app/features/settings/settings.component.ts',
    {
      '../../core/services/user.service': {
        UserService: user,
        PROFILE_TIMEZONES
      },
      '../../core/services/settings-preferences.service': {
        SettingsPreferencesService: preferences
      },
      '../../core/services/theme.service': {
        ThemeService: theme
      }
    }
  );

  return {
    component: new SettingsComponent(new forms.FormBuilder()),
    user,
    preferences,
    theme
  };
}

test('Settings profile: default demo identity', () => {
  const service = new UserService();
  assert.equal(service.currentUser().name, 'Demo User');
  assert.equal(service.currentUser().email, 'demo@example.com');
});

test('Settings profile: normalizes name and email', () => {
  const service = new UserService();

  assert.equal(service.updateProfile({
    name: '  Alex Morgan  ',
    email: 'ALEX@example.com'
  }), true);

  assert.equal(service.currentUser().name, 'Alex Morgan');
  assert.equal(service.currentUser().email, 'alex@example.com');
});

test('Settings profile: persists all editable fields', () => {
  const service = new UserService();

  service.updateProfile({
    name: 'Alex Morgan',
    email: 'alex@example.com',
    title: 'Developer',
    bio: 'Sample profile',
    timezone: 'Asia/Kolkata'
  });

  assert.deepEqual(
    new UserService().currentUser(),
    service.currentUser()
  );
});

test('Settings profile: rejects blank name', () => {
  const service = new UserService();
  assert.equal(service.updateProfile({ name: ' ' }), false);
});

test('Settings profile: rejects oversized name', () => {
  const service = new UserService();

  assert.equal(service.updateProfile({
    name: 'a'.repeat(101)
  }), false);
});

test('Settings profile: rejects invalid email', () => {
  const service = new UserService();

  assert.equal(service.updateProfile({
    email: 'invalid-email'
  }), false);
});

test('Settings profile: rejects oversized job title', () => {
  const service = new UserService();

  assert.equal(service.updateProfile({
    title: 'a'.repeat(101)
  }), false);
});

test('Settings profile: rejects oversized bio', () => {
  const service = new UserService();

  assert.equal(service.updateProfile({
    bio: 'a'.repeat(501)
  }), false);
});

test('Settings profile: rejects invalid timezone', () => {
  const service = new UserService();

  assert.equal(service.updateProfile({
    timezone: 'Invalid/Zone'
  }), false);
});

test('Settings profile: role cannot be modified', () => {
  const service = new UserService();

  service.updateProfile({ role: 'Super Admin' });

  assert.equal(service.currentUser().role, 'Demo Admin');
});

test('Settings profile: rejects remote avatars', () => {
  const service = new UserService();

  assert.equal(service.updateAvatar(
    'https://example.com/avatar.png'
  ), false);
});

test('Settings profile: rejects SVG avatars', () => {
  const service = new UserService();

  assert.equal(service.updateAvatar(
    'data:image/svg+xml;base64,AAAA'
  ), false);
});

test('Settings profile: accepts permitted data URL format', () => {
  const service = new UserService();
  const avatar = 'data:image/png;base64,AAAA';

  assert.equal(service.updateAvatar(avatar), true);
  assert.equal(new UserService().currentUser().avatar, avatar);
});

test('Settings profile: rejects oversized avatar', () => {
  const service = new UserService();

  assert.equal(service.updateAvatar(
    'data:image/png;base64,' + 'A'.repeat(750001)
  ), false);
});

test('Settings profile: removes custom avatar', () => {
  const service = new UserService();

  service.updateAvatar('data:image/png;base64,AAAA');
  service.removeAvatar();

  assert.equal(
    service.currentUser().avatar,
    '/images/demo-avatar.svg'
  );
});

test('Settings profile: restores defaults', () => {
  const service = new UserService();

  service.updateProfile({ name: 'Alex Morgan' });
  service.resetProfile();

  assert.equal(new UserService().currentUser().name, 'Demo User');
});

test('Settings profile: malformed storage restores defaults', () => {
  storage.set(profileKey, '{invalid');

  assert.equal(new UserService().currentUser().name, 'Demo User');
});

test('Settings profile: invalid stored email restores defaults', () => {
  const service = new UserService();

  storage.set(profileKey, JSON.stringify({
    ...service.currentUser(),
    email: 'invalid'
  }));

  assert.equal(
    new UserService().currentUser().email,
    'demo@example.com'
  );
});

test('Settings profile: storage failure preserves session state', () => {
  const service = new UserService();

  localStorage.setItem = () => {
    throw new Error('Storage unavailable');
  };

  assert.equal(service.updateProfile({
    name: 'Alex Morgan'
  }), true);

  assert.equal(service.currentUser().name, 'Alex Morgan');
  assert.equal(service.storageUnavailable(), true);
});

test('Settings notifications: default preferences', () => {
  const service = new SettingsPreferencesService();

  assert.deepEqual(service.preferences(), {
    emailAlerts: true,
    pushNotifications: true,
    marketingEmails: false,
    weeklyReport: true
  });
});

test('Settings notifications: preferences persist', () => {
  const service = new SettingsPreferencesService();

  const next = {
    emailAlerts: false,
    pushNotifications: false,
    marketingEmails: true,
    weeklyReport: false
  };

  assert.equal(service.updatePreferences(next), true);

  assert.deepEqual(
    new SettingsPreferencesService().preferences(),
    next
  );
});

test('Settings notifications: rejects invalid values', () => {
  const service = new SettingsPreferencesService();

  assert.equal(service.updatePreferences({
    ...service.preferences(),
    emailAlerts: 'false'
  }), false);
});

test('Settings notifications: rejects incomplete preferences', () => {
  const service = new SettingsPreferencesService();

  assert.equal(
    service.updatePreferences({ emailAlerts: true }),
    false
  );
});

test('Settings notifications: resets defaults', () => {
  const service = new SettingsPreferencesService();

  service.updatePreferences({
    ...service.preferences(),
    emailAlerts: false
  });

  service.resetPreferences();

  assert.equal(
    new SettingsPreferencesService().preferences().emailAlerts,
    true
  );
});

test('Settings notifications: corrupted storage handled safely', () => {
  storage.set(preferencesKey, 'invalid-json');

  assert.equal(
    new SettingsPreferencesService().preferences().emailAlerts,
    true
  );
});

test('Settings notifications: storage failures handled safely', () => {
  const service = new SettingsPreferencesService();

  localStorage.setItem = () => {
    throw new Error('Quota exceeded');
  };

  service.updatePreferences({
    ...service.preferences(),
    weeklyReport: false
  });

  assert.equal(service.storageUnavailable(), true);
  assert.equal(service.preferences().weeklyReport, false);
});

test('Settings theme: default is light', () => {
  const theme = createTheme();

  assert.equal(theme.themeMode(), 'light');
  assert.equal(theme.isDarkMode(), false);
  assert.equal(bodyDark, false);
});

test('Settings theme: dark mode persists', () => {
  const theme = createTheme();

  theme.setTheme('dark');
  flushEffects();

  assert.equal(theme.isDarkMode(), true);
  assert.equal(bodyDark, true);
  assert.equal(storage.get('theme'), 'dark');
  assert.equal(createTheme().themeMode(), 'dark');
});

test('Settings theme: rejects invalid modes', () => {
  const theme = createTheme();

  assert.equal(theme.setTheme('invalid'), false);
  assert.equal(theme.themeMode(), 'light');
});

test('Settings theme: system follows device appearance', () => {
  const theme = createTheme();

  theme.setTheme('system');
  systemListener({ matches: true });
  flushEffects();

  assert.equal(theme.isDarkMode(), true);
  assert.equal(bodyDark, true);
  assert.equal(storage.get('theme'), 'system');

  systemListener({ matches: false });
  flushEffects();

  assert.equal(theme.isDarkMode(), false);
  assert.equal(bodyDark, false);
});

test('Settings theme: explicit theme ignores system changes', () => {
  const theme = createTheme();

  theme.setTheme('light');
  systemListener({ matches: true });

  assert.equal(theme.isDarkMode(), false);
});

test('Settings theme: top bar toggle remains compatible', () => {
  const theme = createTheme();

  theme.toggleTheme();
  assert.equal(theme.themeMode(), 'dark');

  theme.toggleTheme();
  assert.equal(theme.themeMode(), 'light');
});

test('Settings theme: invalid saved mode restores light', () => {
  storage.set('theme', 'invalid');

  assert.equal(createTheme().themeMode(), 'light');
});

test('Settings theme: handles storage failure', () => {
  const theme = createTheme();

  localStorage.setItem = () => {
    throw new Error('Storage unavailable');
  };

  theme.setTheme('dark');
  flushEffects();

  assert.equal(theme.isDarkMode(), true);
  assert.equal(theme.storageUnavailable(), true);
});

test('Settings theme: removes device listener on destruction', () => {
  const theme = createTheme();

  theme.ngOnDestroy();

  assert.equal(systemListener, undefined);
});

test('Settings UI: initializes profile form', () => {
  const { component } = createComponent();

  assert.equal(component.activeTab(), 'profile');

  assert.equal(
    component.profileForm.getRawValue().firstName,
    'Demo'
  );
});

test('Settings UI: saves profile changes', () => {
  const { component, user } = createComponent();

  component.profileForm.patchValue({
    firstName: 'Alex',
    lastName: 'Morgan',
    email: 'alex@example.com',
    title: 'Developer',
    timezone: 'Asia/Kolkata'
  });

  component.saveProfile();

  assert.equal(user.currentUser().name, 'Alex Morgan');
  assert.equal(user.currentUser().timezone, 'Asia/Kolkata');
  assert.equal(component.messageType(), 'success');
});

test('Settings UI: invalid email prevents saving', () => {
  const { component, user } = createComponent();

  component.profileForm.patchValue({
    email: 'invalid'
  });

  component.saveProfile();

  assert.equal(component.messageType(), 'error');
  assert.equal(user.currentUser().email, 'demo@example.com');
});

test('Settings UI: discard restores saved values', () => {
  const { component } = createComponent();

  component.profileForm.patchValue({
    firstName: 'Unsaved'
  });

  component.discardProfileChanges();

  assert.equal(
    component.profileForm.getRawValue().firstName,
    'Demo'
  );
});

test('Settings UI: profile reset restores default values', () => {
  const { component, user } = createComponent();

  user.updateProfile({ name: 'Alex Morgan' });

  component.resetProfile();

  assert.equal(user.currentUser().name, 'Demo User');
  assert.equal(
    component.profileForm.getRawValue().firstName,
    'Demo'
  );
});

test('Settings UI: notification form saves preferences', () => {
  const { component, preferences } = createComponent();

  component.notificationsForm.patchValue({
    emailAlerts: false
  });

  component.saveNotifications();

  assert.equal(preferences.preferences().emailAlerts, false);
});

test('Settings UI: notification reset restores form', () => {
  const { component } = createComponent();

  component.notificationsForm.patchValue({
    emailAlerts: false
  });

  component.saveNotifications();
  component.resetNotifications();

  assert.equal(
    component.notificationsForm.getRawValue().emailAlerts,
    true
  );
});

test('Settings UI: appearance changes theme service', () => {
  const { component, theme } = createComponent();

  component.selectTheme('dark');

  assert.equal(theme.themeMode(), 'dark');
  assert.equal(component.messageType(), 'success');
});

test('Settings UI: invalid tab is ignored', () => {
  const { component } = createComponent();

  component.setTab('invalid');

  assert.equal(component.activeTab(), 'profile');
});

test('Settings UI: changing tab clears previous message', () => {
  const { component } = createComponent();

  component.saveProfile();
  component.setTab('notifications');

  assert.equal(component.activeTab(), 'notifications');
  assert.equal(component.savedMessage(), null);
});

test('Settings UI: password and MFA fields remain disabled', () => {
  const { component } = createComponent();

  for (const control of Object.values(
    component.securityForm.controls
  )) {
    assert.equal(control.disabled, true);
  }
});

test('Settings UI: security action cannot save credentials', () => {
  const { component } = createComponent();

  component.saveSecurity();

  assert.equal(component.messageType(), 'error');
  assert.equal(
    component.securityForm.getRawValue().newPassword,
    ''
  );

  assert.equal(storage.has(profileKey), false);
});

test('Settings UI: invalid avatar type is rejected', async () => {
  const { component, user } = createComponent();

  await component.uploadAvatar({
    target: {
      files: [{ type: 'image/svg+xml', size: 100 }],
      value: 'avatar.svg'
    }
  });

  assert.equal(component.messageType(), 'error');
  assert.equal(user.currentUser().avatar, '/images/demo-avatar.svg');
});

test('Settings UI: oversized avatar is rejected', async () => {
  const { component } = createComponent();

  await component.uploadAvatar({
    target: {
      files: [{ type: 'image/png', size: 600 * 1024 }],
      value: 'avatar.png'
    }
  });

  assert.equal(component.messageType(), 'error');
  assert.equal(component.avatarLoading(), false);
});

test('Settings UI: removing avatar restores local default', () => {
  const { component, user } = createComponent();

  user.updateAvatar('data:image/png;base64,AAAA');

  component.removeAvatar();

  assert.equal(user.currentUser().avatar, '/images/demo-avatar.svg');
});
