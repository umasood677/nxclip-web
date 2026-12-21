import assert from 'node:assert/strict';
import test from 'node:test';
import { observeLibraryPreviewCards } from './libraryPreviewVisibility';

test('cards remounted by justified layout are observed, and removed cards cannot keep a stale playback turn', () => {
  class Card {
    constructor(readonly key: string) {}
    getAttribute() { return this.key; }
    matches() { return true; }
    querySelector() { return null; }
  }
  const originalElement = globalThis.Element;
  globalThis.Element = Card as unknown as typeof Element;
  try {
    const first = new Card('first'), oldSecond = new Card('second'), newSecond = new Card('second');
    let cards = [first, oldSecond], seen = new Set<string>();
    let intersect!: IntersectionObserverCallback, mutate!: MutationCallback;
    const observed = new Set<Element>();
    const io = { observe: (element: Element) => observed.add(element), unobserve: (element: Element) => observed.delete(element), disconnect: () => observed.clear() } as unknown as IntersectionObserver;
    const mo = { observe() {}, disconnect() {} } as unknown as MutationObserver;
    const stop = observeLibraryPreviewCards({ querySelectorAll: () => cards } as unknown as Element, keys => { seen = keys; }, {
      intersections: callback => { intersect = callback; return io; }, mutations: callback => { mutate = callback; return mo; },
    });
    const entry = (target: Card, ratio: number) => ({ target, isIntersecting: ratio > 0, intersectionRatio: ratio }) as unknown as IntersectionObserverEntry;
    intersect([entry(first, 1), entry(oldSecond, 1)], io);
    assert.deepEqual([...seen], ['first', 'second']);
    cards = [first, newSecond];
    mutate([{ addedNodes: [newSecond], removedNodes: [oldSecond] }] as unknown as MutationRecord[], mo);
    assert.ok(observed.has(newSecond as unknown as Element)); assert.ok(!observed.has(oldSecond as unknown as Element));
    intersect([entry(newSecond, 1), entry(oldSecond, 0)], io);
    assert.deepEqual([...seen], ['first', 'second']);
    intersect([entry(newSecond, 0.1)], io); assert.deepEqual([...seen], ['first']);
    stop(); assert.equal(observed.size, 0);
  } finally { globalThis.Element = originalElement; }
});
