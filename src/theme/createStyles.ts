/**
 * Palette-aware stylesheets.
 *
 * A screen writes its styles once, against a palette argument, and reads them
 * through the returned proxy. Both variants are registered up front, so a
 * scheme switch is just a different property read — no hooks in every
 * component, no duplicated style objects.
 *
 *   const styles = createStyles((c) => ({ card: { backgroundColor: c.surface } }));
 */
import { StyleSheet } from 'react-native';
import type { ImageStyle, TextStyle, ViewStyle } from 'react-native';

import { activeScheme, paletteFor, type ColorPalette, type ColorScheme } from './tokens';

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

/**
 * `scheme` is supplied for the few style values that are not plain colours —
 * shadows, which need a different ink per palette.
 */
export function createStyles<T extends NamedStyles<T>>(
  factory: (c: ColorPalette, scheme: ColorScheme) => T,
): T {
  const light = StyleSheet.create(factory(paletteFor('light'), 'light'));
  const dark = StyleSheet.create(factory(paletteFor('dark'), 'dark'));

  return new Proxy(light as T, {
    get: (_target, key) =>
      (activeScheme() === 'dark' ? dark : light)[key as keyof T],
    has: (_target, key) => key in light,
    ownKeys: () => Reflect.ownKeys(light),
    getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
  });
}
