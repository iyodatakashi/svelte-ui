export const ja = {
	datepicker: {
		prevMonth: '前の月へ移動',
		nextMonth: '次の月へ移動',
		today: ' 今日',
		selected: ' 選択済み'
	},
	iconButton: {
		badgeNew: '新しい'
	},
	imageUploader: {
		unsupportedFileFormat: 'サポートされていないファイル形式です',
		fileSizeExceeded: 'ファイルサイズは{{maxSize}}MB以下にしてください',
		uploadImage: '画像をアップロード',
		removeFile: '画像を削除',
		cropArea:
			'画像の位置と大きさを調整します。ドラッグか矢印キーで動かし、ピンチ・スクロール・+ と - で拡大縮小します。Enter で適用、Escape で取り消します。',
		cropToolbar: '画像の調整',
		zoom: '拡大率',
		zoomIn: '拡大',
		zoomOut: '縮小',
		cropApply: '適用'
	},
	fileUploader: {
		removeFile: 'ファイルを削除',
		uploadFile: 'ファイルをアップロード',
		placeholder: 'ファイルをドラッグ＆ドロップ<br />またはファイルを選択',
		maxFileSizeError: 'ファイルサイズは{{maxSize}}MB以下にしてください'
	},
	combobox: {
		placeholder: '選択してください',
		optionsList: 'オプション一覧',
		noOptions: '該当するオプションがありません'
	},
	colorpicker: {
		chooseColor: '色を選択'
	},
	select: {
		accessibleName: '選択'
	},
	multiSelect: {
		accessibleName: '複数選択',
		placeholder: '選択してください'
	},
	slider: {
		accessibleName: 'スライダー'
	},
	input: {
		clear: 'クリア',
		show_password: 'パスワードを表示',
		hide_password: 'パスワードを非表示',
		left_icon: '左アイコン',
		right_icon: '右アイコン',
		increment: '増やす',
		decrement: '減らす'
	},
	popupMenuButton: {
		openMenu: 'メニューを開く'
	},
	pagination: {
		prevPage: '前のページへ移動',
		nextPage: '次のページへ移動',
		goToPage: '{{page}}ページ目へ移動',
		ellipsis: '省略されたページ'
	},
	stepNav: {
		step: 'ステップ{{number}}',
		done: '完了',
		inProgress: '現在のステップ',
		upcoming: '未到達',
		error: 'エラー'
	}
} as const;
