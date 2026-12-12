import {
	ElementApi,
	KEYS,
	type SlateEditor,
	type TElement,
	TextApi,
	type Value,
} from "platejs";
import type { GetAllTasksItem } from "@/api/kim";
import { importTaskEquations } from "@/components/editor/task-equations";
import { sanitizeTaskMarkup } from "@/lib/task-markup";

type TaskContent = Pick<GetAllTasksItem, "editorJson" | "text">;

function isBlock(node: unknown): node is TElement {
	return (
		ElementApi.isElement(node) &&
		typeof node.type === "string" &&
		node.children.length > 0 &&
		node.children.every((child) => TextApi.isText(child) || isBlock(child))
	);
}

// An empty paragraph is not a usable copy of an existing task. Images,
// equations and tables, on the other hand, can have no text leaves.
export function hasTaskContent(value: Value): boolean {
	return value.some(
		(block) =>
			block.type !== KEYS.p ||
			block.children.some((child) =>
				TextApi.isText(child) ? child.text.trim() !== "" : true,
			),
	);
}

export function readTaskValue(editor: SlateEditor, task?: TaskContent): Value {
	if (!task) return editor.api.create.value();
	return readTaskBlocks(editor, task).flatMap(importTaskEquations);
}

function readTaskBlocks(editor: SlateEditor, task: TaskContent): Value {
	// Older rows reused the image-key column for editorJson, often leaving [].
	try {
		const value: unknown = JSON.parse(task.editorJson);
		if (Array.isArray(value) && value.every(isBlock) && hasTaskContent(value)) {
			return value;
		}
	} catch {
		// The HTML copy can still be edited if the JSON is malformed.
	}

	if (!task.text || typeof document === "undefined")
		return editor.api.create.value();
	const body = sanitizeTaskMarkup(task.text);
	if (!body) return editor.api.create.value();
	const blocks = editor.api.html.deserialize({ element: body });
	return blocks.every(isBlock) ? blocks : editor.api.create.value();
}
