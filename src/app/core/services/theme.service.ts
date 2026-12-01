import {
  Injectable,
  signal,
  computed,
  effect,
  OnDestroy
} from '@angular/core';

export type ThemeMode = 'light' | 'dark' | 'system';

@Injectable({
  providedIn: 'root'
})
export class ThemeService implements OnDestroy {
  private readonly storageKey = 'theme';

  private readonly storageError = signal(false);

  readonly storageUnavailable =
    this.storageError.asReadonly();

  private readonly modeSignal =
    signal<ThemeMode>(this.restoreMode());

  readonly themeMode = this.modeSignal.asReadonly();

  private readonly mediaQuery =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  private readonly systemDark =
    signal(this.mediaQuery?.matches ?? false);

  readonly isDarkMode = computed(() => {
    const mode = this.modeSignal();

    return mode === 'system'
      ? this.systemDark()
      : mode === 'dark';
  });

  private readonly systemListener =
    (event: MediaQueryListEvent): void => {
      this.systemDark.set(event.matches);
    };

  constructor() {
    this.mediaQuery?.addEventListener(
      'change',
      this.systemListener
    );

    effect(() => {
      const mode = this.modeSignal();
      const dark = this.isDarkMode();

      if (typeof document !== 'undefined') {
        document.body?.classList.toggle(
          'dark-theme',
          dark
        );
      }

      try {
        localStorage.setItem(
          this.storageKey,
          mode
        );

        this.storageError.set(false);
      } catch {
        this.storageError.set(true);
      }
    });
  }

  private restoreMode(): ThemeMode {
    try {
      const saved = localStorage.getItem(
        this.storageKey
      );

      if (
        saved === 'light' ||
        saved === 'dark' ||
        saved === 'system'
      ) {
        return saved;
      }

      return 'light';
    } catch {
      return 'light';
    }
  }

  setTheme(mode: string): boolean {
    if (
      mode !== 'light' &&
      mode !== 'dark' &&
      mode !== 'system'
    ) {
      return false;
    }

    this.modeSignal.set(mode);
    return true;
  }

  toggleTheme(): void {
    this.setTheme(
      this.isDarkMode() ? 'light' : 'dark'
    );
  }

  ngOnDestroy(): void {
    this.mediaQuery?.removeEventListener(
      'change',
      this.systemListener
    );
  }
}
