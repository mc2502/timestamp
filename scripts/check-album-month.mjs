import test from 'node:test';
import {CHARACTER_IDS} from '../js/characters.js';
import assert from 'node:assert/strict';
import {createAlbumDecor, ALBUM_FILL_FOODS, SEASON_CAPTIONS} from '../js/album-copy.js';
import {existsSync} from 'node:fs';

test('month decorations preserve their identity when photo counts or filters change', () => {
 for (const family of CHARACTER_IDS) {
  const albumMonthDecor = createAlbumDecor(family);
  for (let year = 2025; year <= 2028; year++) for (let month = 1; month <= 12; month++) {
    const one = albumMonthDecor(year, month, 2), two = albumMonthDecor(year, month, 1);
    assert.equal(one.fills.length, 1); assert.equal(two.fills.length, 2);
    assert.equal(one.fills[0], two.fills[0]); assert.equal(one.caption, two.caption);
    assert(one.fills[0].includes(`/${family}-`));
    assert.equal(new Set(two.fills).size, 2);
    assert(two.fills.every(f => f.includes(`/${family}-`)));
    for (const src of two.fills) assert(existsSync(new URL('../' + src, import.meta.url)), src);
    assert.deepEqual(albumMonthDecor(year, month, 5), one);
    assert.deepEqual(albumMonthDecor(year, month, 4), two);
    assert.deepEqual(albumMonthDecor(year, month, 0).fills, []);
    assert.deepEqual(albumMonthDecor(year, month, 6).fills, []);
  }
 }
});

test('each family has five food-themed variants; new sessions shuffle them without mixing families or repeating neighbors', () => {
  for (const family of CHARACTER_IDS) {
    assert.equal(ALBUM_FILL_FOODS[family].length, 5);
    assert.equal(new Set(ALBUM_FILL_FOODS[family]).size, 5);
    const first = createAlbumDecor(family, () => 0), next = createAlbumDecor(family, () => .999);
    const art = Array.from({length: 7}, (_, i) => first(2026, i + 1, 1).fills).flat();
    assert.equal(new Set(art.slice(0, 5)).size, 5);
    assert(art.every(src => src.includes(`/${family}-`)));
    assert.notDeepEqual(first(2026, 12, 1).fills, next(2026, 12, 1).fills);
    assert.equal(first(2026, 12, 1).caption, next(2026, 12, 1).caption);
  }
});

test('each season has ten distinct captions; adjacent months including winter year boundaries differ', () => {
  const albumMonthDecor = createAlbumDecor('odung');
  for (const pool of Object.values(SEASON_CAPTIONS)) assert.equal(new Set(pool).size, 10);
  for (let year = 2025; year <= 2028; year++) {
    for (const [season, months] of Object.entries({spring:[3,4,5], summer:[6,7,8], autumn:[9,10,11], winter:[12,1,2]})) {
      const captions = months.map(month => albumMonthDecor(season === 'winter' && month !== 12 ? year + 1 : year, month, 1).caption);
      assert.equal(new Set(captions).size, 3);
      assert(captions.every(caption => SEASON_CAPTIONS[season].includes(caption)));
    }
  }
});
