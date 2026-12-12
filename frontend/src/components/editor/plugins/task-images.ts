import { insertImage, isImageUrl } from "@platejs/media";
import { insertMedia } from "@platejs/media/react";
import {
	KEYS,
	type Path,
	PathApi,
	type SlateEditor,
	type TNode,
	TrailingBlockPlugin,
} from "platejs";
import type { PlateEditor } from "platejs/react";

function isImage(node: TNode | undefined) {
	return (
		node?.type === KEYS.img ||
		(node?.type === KEYS.placeholder && node.mediaType === KEYS.img)
	);
}

export function selectTextAfterImage(editor: SlateEditor, imagePath?: Path) {
	if (!imagePath && !editor.api.isCollapsed()) return false;
	const block = imagePath ? editor.api.node(imagePath) : editor.api.block();
	if (!block || !isImage(block[0])) return false;

	const at = PathApi.next(block[1]);
	if (editor.api.node(at)?.[0].type !== KEYS.p) {
		editor.tf.insertNodes(editor.api.create.block(), { at });
	}
	editor.tf.select(editor.api.start(at));
	return true;
}

export function clipboardImage(data: DataTransfer) {
	// Preserve rich fragments copied from the editor, including their captions.
	if (data.types.includes("application/x-slate-fragment")) return;
	const text = data.getData("text/plain").trim();
	if (data.files.length) {
		if (data.types.includes("text/html") && text && !isImageUrl(text)) return;
		if (Array.from(data.files).every((file) => file.type.startsWith("image/")))
			return data.files;
	} else if (isImageUrl(text)) {
		return text;
	}
}

export function insertTaskImage(
	editor: PlateEditor,
	source: FileList | string,
) {
	const block = editor.api.isCollapsed() ? editor.api.block() : undefined;
	// Insert before an empty paragraph so it remains the typing target throughout
	// the upload. Removing it first sends the cursor back to the previous line.
	const at =
		block?.[0].type === KEYS.p && editor.api.isEmpty(block[0])
			? block[1]
			: undefined;
	const options = { at, nextBlock: false, select: true };
	if (typeof source === "string") insertImage(editor, source, options);
	else insertMedia(editor, source, options);
	selectTextAfterImage(editor);
}

export const ImageParagraphPlugin = TrailingBlockPlugin.configure({
	options: { filter: ([node]) => isImage(node) },
	// Give existing tasks the same editable last line without an undo entry.
	transformInitialValue: ({ editor, value }) =>
		isImage(value.at(-1)) ? [...value, editor.api.create.block()] : value,
}).overrideEditor(({ editor, tf: { insertBreak, insertText, moveLine } }) => ({
	transforms: {
		moveLine(options) {
			if (!options.reverse && selectTextAfterImage(editor)) return true;
			return moveLine(options);
		},
		insertBreak() {
			if (!selectTextAfterImage(editor)) insertBreak();
		},
		insertText(text, options) {
			if (!options?.at && !options?.voids) selectTextAfterImage(editor);
			insertText(text, options);
		},
	},
}));
