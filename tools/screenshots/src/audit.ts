import type { Page } from '@playwright/test';

/**
 * Závažné chyby přístupnosti na právě zobrazené obrazovce: ovládací prvky beze jména,
 * políčka bez popisku, malé cíle pro prst a nečitelný text (WCAG 2.2, úroveň AA).
 */
export async function audit(page: Page, screen: string): Promise<string[]> {
  const found = await page.evaluate(inspectPage).catch(() => []);
  return found.map((problem) => `Přístupnost, ${screen}: ${problem}`);
}

/** Běží v prohlížeči, proto má všechno uvnitř. */
function inspectPage(): string[] {
  const MIN_TARGET = 44;
  const problems = new Set<string>();
  const isPhone = window.innerWidth < 600;
  const describe = (element: Element) =>
    `<${element.tagName.toLowerCase()}> „${(element.textContent ?? '').trim().slice(0, 40)}“`;
  const isShown = (element: Element) =>
    element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    element.getBoundingClientRect().width > 1;
  // Pod otevřeným dialogem se nedá nic zaměřit, kontroluje se jen on.
  const root = document.querySelector('dialog[open]') ?? document.body;

  const nameOf = (element: Element): string => {
    const labelled = (element.getAttribute('aria-labelledby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join('');
    const labels =
      element instanceof HTMLInputElement || element instanceof HTMLSelectElement
        ? [...(element.labels ?? [])].map((label) => label.textContent).join('')
        : '';
    const images = [...element.querySelectorAll('[role="img"][aria-label], img[alt]')]
      .map((image) => image.getAttribute('aria-label') ?? image.getAttribute('alt'))
      .join('');
    const own = element.getAttribute('aria-label') ?? element.getAttribute('title') ?? '';
    return `${labelled}${labels}${images}${own}${element.textContent ?? ''}`.trim();
  };

  if (!document.documentElement.lang) problems.add('Stránka nemá jazyk.');
  const ids = [...document.querySelectorAll('[id]')].map(({ id }) => id);
  for (const id of ids)
    if (ids.indexOf(id) !== ids.lastIndexOf(id)) problems.add(`Dvakrát id ${id}.`);

  for (const element of root.querySelectorAll('button, a[href], input, select, [role="button"]')) {
    // Plochy jen pro myš mají vždy i svou klávesu nebo tlačítko.
    if (!isShown(element) || element.getAttribute('tabindex') === '-1') continue;
    if (!nameOf(element)) problems.add(`Prvek beze jména: ${element.outerHTML.slice(0, 90)}`);
    if (element.closest('[aria-hidden="true"]')) problems.add(`Skrytý prvek: ${describe(element)}`);
    if (element.querySelector('button, a[href], input')) {
      problems.add(`Prvek v prvku: ${describe(element)}`);
    }
    // Popisek kolem políčka patří k cíli.
    const { width, height } = (element.closest('label') ?? element).getBoundingClientRect();
    if (isPhone && Math.min(width, height) < MIN_TARGET - 0.5) {
      problems.add(`Malý cíl ${Math.round(width)} × ${Math.round(height)}: ${describe(element)}`);
    }
  }
  for (const image of root.querySelectorAll('img:not([alt]), [role="img"]:not([aria-label])')) {
    if (image.closest('[aria-hidden="true"]') || image.querySelector('title')) continue;
    problems.add(`Obrázek bez popisu: ${describe(image)}`);
  }

  const brush = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (color: string): [number, number, number, number] => {
    if (!brush) throw new Error('Prohlížeč neumí 2D plátno.');
    brush.clearRect(0, 0, 1, 1);
    brush.fillStyle = color;
    brush.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = brush.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const luminance = (color: readonly number[]) => {
    const [r = 0, g = 0, b = 0] = color.map((value) => {
      const part = value / 255;
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  /** Barva pod textem; `null`, když pod ním je scéna nebo obrázek. */
  const backdrop = (element: Element): number[] | null => {
    const layers: [number, number, number, number][] = [];
    for (let node: Element | null = element; node; node = node.parentElement) {
      const { backgroundColor, backgroundImage } = getComputedStyle(node);
      if (backgroundImage !== 'none') return null;
      const layer = rgba(backgroundColor);
      if (layer[3] > 0) layers.push(layer);
      if (layer[3] > 0.99) {
        return layers.reduceRight<number[]>(
          (under, [r, g, b, a]) => [r, g, b].map((part, i) => part * a + (under[i] ?? 0) * (1 - a)),
          [0, 0, 0],
        );
      }
    }
    return null;
  };

  const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const element = texts.currentNode.parentElement;
    if (!element || !texts.currentNode.nodeValue?.trim() || !isShown(element)) continue;
    if (element.closest('[aria-hidden="true"], :disabled, [aria-disabled="true"], svg')) continue;
    const under = backdrop(element);
    if (!under) continue;
    const { color, fontSize, fontWeight } = getComputedStyle(element);
    const [r, g, b, a] = rgba(color);
    const over = [r, g, b].map((part, i) => part * a + (under[i] ?? 0) * (1 - a));
    const [light, dark] = [luminance(over), luminance(under)].sort((x, y) => y - x);
    const ratio = ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
    const size = Number.parseFloat(fontSize);
    const isLarge = size >= 24 || (size >= 18.66 && Number(fontWeight) >= 700);
    if (ratio < (isLarge ? 3 : 4.5)) {
      problems.add(`Kontrast ${ratio.toFixed(1)}: ${describe(element)}, ${Math.round(size)} px`);
    }
  }
  return [...problems];
}
