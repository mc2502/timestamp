import test from 'node:test';
import assert from 'node:assert/strict';
import {albumMonthDecor, SEASON_CAPTIONS} from '../js/album-copy.js';
import {existsSync} from 'node:fs';

test('month decorations preserve their identity when photo counts or filters change', () => {
  for (let year = 2025; year <= 2028; year++) for (let month = 1; month <= 12; month++) {
    const one = albumMonthDecor(year, month, 2), two = albumMonthDecor(year, month, 1);
    assert.equal(one.fills.length, 1); assert.equal(two.fills.length, 2);
    assert.equal(one.fills[0], two.fills[0]); assert.equal(one.caption, two.caption);
    assert.match(one.fills[0], month % 2 ? /odung-/ : /perpeng-/);
    assert.equal(new Set(two.fills).size, 2);
    assert(two.fills.some(f => f.includes('odung-')) && two.fills.some(f => f.includes('perpeng-')));
    for (const src of two.fills) assert(existsSync(new URL('../' + src, import.meta.url)), src);
    assert.deepEqual(albumMonthDecor(year, month, 5), one);
    assert.deepEqual(albumMonthDecor(year, month, 4), two);
    assert.deepEqual(albumMonthDecor(year, month, 0).fills, []);
    assert.deepEqual(albumMonthDecor(year, month, 6).fills, []);
  }
});

test('each season has ten distinct captions; adjacent months including winter year boundaries differ', () => {
  for (const pool of Object.values(SEASON_CAPTIONS)) assert.equal(new Set(pool).size, 10);
  for (let year = 2025; year <= 2028; year++) {
    for (const [season, months] of Object.entries({spring:[3,4,5], summer:[6,7,8], autumn:[9,10,11], winter:[12,1,2]})) {
      const captions = months.map(month => albumMonthDecor(season === 'winter' && month !== 12 ? year + 1 : year, month, 1).caption);
      assert.equal(new Set(captions).size, 3);
      assert(captions.every(caption => SEASON_CAPTIONS[season].includes(caption)));
    }
  }
});
