import { describe, expect, test } from 'vitest';
import { insertInOriginalOrder } from '#lib/utils/uploaderValue';

describe('insertInOriginalOrder', () => {
	test('ほかが変わっていなければ、元の位置に戻す', () => {
		expect(insertInOriginalOrder(['a', 'c'], 'b', ['a', 'b', 'c'])).toEqual(['a', 'b', 'c']);
		expect(insertInOriginalOrder(['b', 'c'], 'a', ['a', 'b', 'c'])).toEqual(['a', 'b', 'c']);
		expect(insertInOriginalOrder(['a', 'b'], 'c', ['a', 'b', 'c'])).toEqual(['a', 'b', 'c']);
	});

	test('消しているあいだに足された項目より前の、元の位置に戻す', () => {
		expect(insertInOriginalOrder(['a', 'c', 'd'], 'b', ['a', 'b', 'c'])).toEqual([
			'a',
			'b',
			'c',
			'd'
		]);
	});

	test('前の項目も消えていれば、うしろの項目の前に戻す', () => {
		expect(insertInOriginalOrder(['c'], 'b', ['a', 'b', 'c'])).toEqual(['b', 'c']);
	});

	test('2 つ消していて、どちらも失敗したら、戻る順に関わらず元の並びになる', () => {
		// a を消し、続けて b を消した。b の消す前の並びは [b, c]
		const snapshotA = ['a', 'b', 'c'];
		const snapshotB = ['b', 'c'];

		const aFirst = insertInOriginalOrder(
			insertInOriginalOrder(['c'], 'a', snapshotA),
			'b',
			snapshotB
		);
		expect(aFirst).toEqual(['a', 'b', 'c']);

		const bFirst = insertInOriginalOrder(
			insertInOriginalOrder(['c'], 'b', snapshotB),
			'a',
			snapshotA
		);
		expect(bFirst).toEqual(['a', 'b', 'c']);
	});

	test('前もうしろも残っていなければ、末尾に足す', () => {
		expect(insertInOriginalOrder(['x'], 'b', ['a', 'b', 'c'])).toEqual(['x', 'b']);
	});
});
