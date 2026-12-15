import { definePreset } from '@primeng/themes';
import Aura from '@primeng/themes/aura';

/**
 * Aura with the Digibit brand colour substituted into the primary palette.
 *
 * Every PrimeNG component reads `--p-primary-*` from this, so the brand orange
 * reaches buttons, tables and focus rings without any per-component overrides.
 * The value matches `--color-primary` in src/styles/tailwind.css.
 *
 * #ff8229 is bright but only 2.48:1 against white, so Aura's light-mode primary
 * (500) and its hover/active steps are the accessible burnt-orange shades
 * starting at #a24d15 (5.82:1). Aura's dark scheme uses primary.400 for primary
 * text/outlines on #1e293b, so 400 keeps the bright brand orange.
 *
 * The dark `formField.background` override exists because Aura's dark scheme
 * paints fields with `{surface.950}` (near-black #020617), which reads as a
 * black hole on the project's #1e293b dark cards. The project palette is
 * slate, so the field sits on slate-700, the same tone the pre-PrimeNG inputs
 * carried as `dark:bg-gray-700`. Light mode keeps Aura's `{surface.0}`; every
 * other form-field token (borders, placeholder, focus) is untouched.
 *
 * The app and Storybook both import this file. Keeping one preset is what stops
 * the preview from falling back to Aura's black dark-mode fields while the app
 * shows slate.
 */
export const DIGIBIT_PRESET = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#fff4ec',
      100: '#ffe4d1',
      200: '#ffc9a3',
      300: '#ffae75',
      400: '#ff9a52',
      500: '#a24d15',
      600: '#8c400f',
      700: '#7a370c',
      800: '#632c0a',
      900: '#4a2007',
      950: '#2b1204',
    },
    colorScheme: {
      dark: {
        formField: {
          background: '#334155',
          // Aura's surface.400 placeholder (#a1a1aa) is 4.04:1 on #334155;
          // slate-300 lifts it to 6.97:1 (BO-P10).
          placeholderColor: '#cbd5e1',
        },
        // Aura paints every content surface (tables, the editor) and every
        // overlay.select panel (select, autocomplete) with zinc-900. The
        // project's cards are slate-800, so the editor sat as a near-black box
        // inside its own card and the dropdowns did not match the theme.
        content: {
          background: '#1e293b',
          hoverBackground: '#334155',
          borderColor: '#334155',
          color: '#f8fafc',
          hoverColor: '#ffffff',
        },
        list: {
          option: {
            focusBackground: '#334155',
            selectedBackground: '#334155',
            selectedFocusBackground: '#334155',
            color: '#f8fafc',
            focusColor: '#ffffff',
            selectedColor: '#f8fafc',
            selectedFocusColor: '#ffffff',
          },
        },
        // Aura's modal surface is zinc-900 (#18181b), which reads as a near-black
        // box floating over the project's slate shell. Every p-dialog and
        // p-confirmDialog sits on the card colour instead, with the same border
        // and text the dark cards use.
        overlay: {
          modal: {
            background: '#1e293b',
            borderColor: '#334155',
            color: '#f8fafc',
          },
          select: {
            background: '#1e293b',
            borderColor: '#475569',
            color: '#f8fafc',
          },
        },
      },
    },
  },
  components: {
    // Every popup menu (the topbar profile menu, the table row menus) sits on
    // the project's slate surfaces instead of Aura's zinc overlay, so the dark
    // panel does not read as a different app floating over the shell.
    menu: {
      root: {
        borderRadius: '0.5rem',
      },
      colorScheme: {
        light: {
          root: {
            background: '#ffffff',
            borderColor: '#e5e7eb',
            color: '#1e293b',
          },
          item: {
            color: '#1e293b',
            focusBackground: '#f1f5f9',
            focusColor: '#0f172a',
          },
          separator: {
            borderColor: '#e5e7eb',
          },
        },
        dark: {
          root: {
            background: '#1e293b',
            borderColor: '#334155',
            color: '#f8fafc',
          },
          item: {
            color: '#f8fafc',
            focusBackground: '#334155',
            focusColor: '#ffffff',
            icon: {
              color: '#cbd5e1',
              focusColor: '#ffffff',
            },
          },
          separator: {
            borderColor: '#334155',
          },
        },
      },
    },
    // Tooltips wear the project's slate surfaces, not Aura's zinc tokens: #1e293b
    // is `--color-dark` on light, #334155 is the dark form-field tone, and
    // #f8fafc is `--color-text-primary-dark`. 20rem gives a long customer name
    // room; the 8px radius matches the fields.
    tooltip: {
      root: {
        maxWidth: '20rem',
        borderRadius: '0.5rem',
      },
      colorScheme: {
        light: {
          root: {
            background: '#1e293b',
            color: '#f8fafc',
          },
        },
        dark: {
          root: {
            background: '#334155',
            color: '#f8fafc',
          },
        },
      },
    },
  },
});
