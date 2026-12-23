import 'react';

declare module 'react' {
  interface CSSProperties {
    /** Barva karty nebo volby, ze které si styly odvodí odstíny. */
    '--tone'?: string;
    /** Barva kostky pod jejími stěnami. */
    '--die-body'?: string;
    /** Kdy se na silnici života objeví zastávka. */
    '--delay'?: string;
    /** Barva světla na pozadí obrazovky bez mapy. */
    '--aura'?: string;
    /** Kolik štítků hráčů stojí vedle sebe. */
    '--columns'?: number;
  }
}
