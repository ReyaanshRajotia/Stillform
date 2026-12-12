import { StyleSheet } from 'react-native';

import { activeScheme, colors, createStyles, setActiveScheme, type } from '@/theme';

describe('theme', () => {
  afterEach(() => setActiveScheme('light'));

  it('resolves the light palette by default', () => {
    expect(activeScheme()).toBe('light');
    expect(colors.canvas).toBe('#F4F0E7');
    expect(colors.ink).toBe('#26322A');
    expect(type.display.color).toBe('#1A231D');
  });

  it('resolves the night palette once installed', () => {
    setActiveScheme('dark');
    expect(colors.canvas).toBe('#141812');
    expect(colors.ink).toBe('#E8EBE2');
    expect(colors.inkOnDark).toBe('#121710');
    expect(type.display.color).toBe('#F4F6EE');
    expect(type.caption.color).toBe('#A0A899');
  });

  it('keeps stylesheet proxies on the active palette', () => {
    const styles = createStyles((c) => ({ card: { backgroundColor: c.surface } }));

    expect(StyleSheet.flatten(styles.card).backgroundColor).toBe('#FCFAF5');
    setActiveScheme('dark');
    expect(StyleSheet.flatten(styles.card).backgroundColor).toBe('#1B201A');
  });
});
