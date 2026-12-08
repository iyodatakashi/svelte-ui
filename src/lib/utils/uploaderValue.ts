// ImageUploader・FileUploader の中だけで使う（パッケージからは出さない）

/**
 * 消すのに失敗した項目を、いまの値の中で元の順に戻した配列を返す。
 *
 * 消している途中にほかの項目が増えたり減ったりしていても、消す前の並び（snapshot）で
 * いちばん近い前の項目のうしろに入れる。前の項目が残っていなければ、いちばん近いうしろの
 * 項目の前に入れ、どちらも残っていなければ末尾に足す。
 * 値は消す前のものではなく、いまの値（current）から作るので、利用側があとから書き換えた値を上書きしない。
 */
export const insertInOriginalOrder = <T>(current: T[], item: T, snapshot: T[]): T[] => {
	const at = snapshot.indexOf(item);
	if (at !== -1) {
		for (let i = at - 1; i >= 0; i--) {
			const j = current.indexOf(snapshot[i]);
			if (j !== -1) return [...current.slice(0, j + 1), item, ...current.slice(j + 1)];
		}
		for (let i = at + 1; i < snapshot.length; i++) {
			const j = current.indexOf(snapshot[i]);
			if (j !== -1) return [...current.slice(0, j), item, ...current.slice(j)];
		}
	}
	return [...current, item];
};
