<!-- onError で受けた文言を、利用側が自分で出す例 -->
<script lang="ts">
	import ImageUploader from '#lib/sharedComponents/ImageUploader.svelte';
	import type { ImageUploaderItem, UploaderError } from '#lib/models/uploader/uploader.types';

	let { maxFileSize = 100 * 1024 }: { maxFileSize?: number } = $props();

	let value = $state<ImageUploaderItem[]>([]);
	let messages = $state<string[]>([]);

	// 1 回の選択では、合わないファイルごとの onError が先に、合うファイルがあれば onchange があとに呼ばれる。
	// その選択の分を集め、終わってからまとめて出す（合うファイルだけなら消す）
	let batch: string[] = [];
	let scheduled = false;
	const showAfterSelection = () => {
		if (scheduled) return;
		scheduled = true;
		queueMicrotask(() => {
			messages = batch;
			batch = [];
			scheduled = false;
		});
	};

	const handleError = (error: UploaderError) => {
		batch.push(`${error.file.name}: ${error.message}`);
		showAfterSelection();
	};
</script>

<ImageUploader
	bind:value
	multiple
	{maxFileSize}
	onError={handleError}
	onchange={showAfterSelection}
	placeholder="Try a text file or an image over 100KB"
/>
<!-- 表示と読み上げは利用側で行う。ここでは role="alert" で読み上げる -->
<ul role="alert" style="min-height: 1.5em; color: var(--svelte-ui-error-color)">
	{#each messages as message, index (index)}
		<li>{message}</li>
	{/each}
</ul>
