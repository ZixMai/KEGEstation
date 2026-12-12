import {
	type Descendant,
	KEYS,
	type TElement,
	TextApi,
	type TText,
	type Value,
} from "platejs";
import { findLatex } from "@/lib/latex";

// HTML formatting can split a single expression across several text leaves.
function convertText(leaves: TText[]): Descendant[] | null {
	const text = leaves.map((leaf) => leaf.text).join("");
	const result: Descendant[] = [];
	let index = 0;
	let offset = 0;
	function copyText(from: number, to: number) {
		while (index < leaves.length && offset < to) {
			const leaf = leaves[index];
			if (!leaf) break;
			const end = offset + leaf.text.length;
			if (end > from) {
				const part = leaf.text.slice(Math.max(0, from - offset), to - offset);
				if (part) result.push({ ...leaf, text: part });
			}
			if (end > to) break;
			offset = end;
			index++;
		}
	}

	let cursor = 0;
	for (const { start, end, display, texExpression } of findLatex(text)) {
		copyText(cursor, start);
		result.push({
			type: display ? KEYS.equation : KEYS.inlineEquation,
			texExpression,
			children: [{ text: "" }],
		});
		cursor = end;
	}
	if (!cursor) return null;
	copyText(cursor, text.length);
	return result;
}

// Display equations are siblings of paragraphs. Inline voids need text on
// either side so Slate can place the caret before, between and after them.
function splitBlock(block: TElement, nodes: Descendant[]): Value {
	const blocks: Value = [];
	let children: Descendant[] = [];
	function flush() {
		if (!children.some((node) => !TextApi.isText(node) || node.text.trim())) {
			children = [];
			return;
		}
		if (!TextApi.isText(children.at(-1))) children.push({ text: "" });
		const paragraph: TElement = { ...block, children };
		if (blocks.length) delete paragraph.id;
		blocks.push(paragraph);
		children = [];
	}
	for (const node of nodes) {
		if (!TextApi.isText(node)) {
			if (node.type === KEYS.equation) {
				flush();
				blocks.push(node);
				continue;
			}
			if (!TextApi.isText(children.at(-1))) children.push({ text: "" });
		}
		children.push(node);
	}
	flush();
	return blocks;
}

const skip = new Set<string>([
	KEYS.codeBlock,
	KEYS.codeLine,
	KEYS.equation,
	KEYS.inlineEquation,
]);

export function importTaskEquations(block: TElement): Value {
	if (skip.has(block.type)) return [block];
	const nodes: Descendant[] = [];
	let leaves: TText[] = [];
	let converted = false;
	function flushText() {
		if (!leaves.length) return;
		const parts = convertText(leaves);
		if (parts) converted = true;
		nodes.push(...(parts ?? leaves));
		leaves = [];
	}
	for (const child of block.children) {
		if (TextApi.isText(child) && !child.code && !child.kbd) {
			leaves.push(child);
			continue;
		}
		flushText();
		if (TextApi.isText(child)) nodes.push(child);
		else nodes.push(...importTaskEquations(child));
	}
	flushText();
	if (!converted) return [{ ...block, children: nodes }];
	if (block.type === KEYS.td || block.type === KEYS.th) {
		// Older tables may have text directly under the cell.
		const children = splitBlock({ type: KEYS.p, children: [] }, nodes);
		return [{ ...block, children }];
	}
	return splitBlock(block, nodes);
}
