import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { ImagePlugin, PlaceholderPlugin } from "@platejs/media/react";
import katex from "katex";
import { createSlateEditor, KEYS } from "platejs";
import { createPlateEditor } from "platejs/react";
import {
	clipboardImage,
	ImageParagraphPlugin,
	insertTaskImage,
} from "../src/components/editor/plugins/task-images.ts";
import { equationOptions } from "../src/lib/latex.ts";

const alias = registerHooks({
	resolve(specifier, context, next) {
		if (specifier.startsWith("@/"))
			return next(
				new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href,
				context,
			);
		return next(specifier, context);
	},
});
const { readTaskValue } = await import(
	"../src/components/editor/task-content.ts"
);
alias.deregister();

const editor = createSlateEditor();
const load = (value) =>
	readTaskValue(editor, { text: "", editorJson: JSON.stringify(value) });
const p = (...children) => ({ type: KEYS.p, children });
const image = () => ({
	type: KEYS.img,
	url: "https://example.test/diagram.png",
	children: [{ text: "" }],
});
const imageEditor = (value) =>
	createPlateEditor({
		plugins: [ImagePlugin, PlaceholderPlugin, ImageParagraphPlugin],
		value,
	});

test("keeps the active paragraph below a pasted screenshot during upload", () => {
	const instance = imageEditor([p({ text: "До" }), p({ text: "" })]);
	instance.tf.select([1]);
	const files = [new File(["test"], "diagram.png", { type: "image/png" })];
	const source = clipboardImage({
		files,
		types: ["Files", "text/html"],
		getData: () => "",
	});
	assert.equal(source, files);
	insertTaskImage(instance, source);
	assert.equal(instance.children[1].type, KEYS.placeholder);
	assert.deepEqual(instance.selection.focus.path, [2, 0]);
	instance.tf.insertText("После");
	instance.tf.withoutSaving(() => {
		instance.tf.removeNodes({ at: [1] });
		instance.tf.insertNodes(image(), { at: [1] });
	});
	instance.tf.insertText(" фото");
	assert.deepEqual(
		instance.children.map((node) => [node.type, node.children[0].text]),
		[
			[KEYS.p, "До"],
			[KEYS.img, ""],
			[KEYS.p, "После фото"],
		],
	);
});

test("lets typing, Enter and Down leave a selected photo without changing its caption", () => {
	const caption = [{ text: "Рисунок 1" }];
	const instance = imageEditor([{ ...image(), caption }]);
	assert.equal(instance.history.undos.length, 0);
	for (const action of ["enter", "down", "type"]) {
		instance.tf.select([0]);
		if (action === "enter") instance.tf.insertBreak();
		if (action === "down") instance.tf.moveLine({ reverse: false });
		if (action === "type") instance.tf.insertText("Условие");
		assert.deepEqual(instance.selection.focus.path, [1, 0]);
	}
	assert.equal(instance.children.length, 2);
	assert.equal(instance.children[1].children[0].text, "Условие");
	assert.deepEqual(instance.children[0].caption, caption);
});

test("keeps adjacent photos and inserts ordinary text between them", () => {
	const instance = imageEditor([image(), image()]);
	instance.tf.select([0]);
	instance.tf.insertBreak();
	instance.tf.insertText("Между");
	assert.deepEqual(
		instance.children.map((n) => n.type),
		[KEYS.img, KEYS.p, KEYS.img, KEYS.p],
	);
	assert.equal(instance.children[1].children[0].text, "Между");
});

test("inserts an image URL at the cursor and keeps rich text on the normal paste path", () => {
	const instance = imageEditor([p({ text: "ДоПосле" })]);
	instance.tf.select({ path: [0, 0], offset: 2 });
	const url = image().url;
	const data = { files: [], types: ["text/plain"], getData: () => url };
	insertTaskImage(instance, clipboardImage(data));
	instance.tf.insertText("→");
	assert.equal(instance.children[0].children[0].text, "До");
	assert.equal(instance.children[1].url, url);
	assert.equal(instance.children[2].children[0].text, "→После");
	assert.equal(clipboardImage({ ...data, getData: () => "Текст" }), undefined);
	assert.equal(
		clipboardImage({ ...data, types: ["application/x-slate-fragment"] }),
		undefined,
	);
});

const equation = (texExpression, type = KEYS.inlineEquation) => ({
	type,
	texExpression,
	children: [{ text: "" }],
});

test("imports a task with multiple expressions and keeps the punctuation", () => {
	const value = load([
		p({
			text: "\\(F(n) = (n - 2) \\times F(n - 5)\\), если \\(n \\geq 10\\).",
		}),
	]);
	assert.deepEqual(value, [
		p(
			{ text: "" },
			equation("F(n) = (n - 2) \\times F(n - 5)"),
			{ text: ", если " },
			equation("n \\geq 10"),
			{ text: "." },
		),
	]);
	value[0].children[1].texExpression = "F(n)^2";
	assert.deepEqual(load(value), value);
});

test("preserves text formatting across split and adjacent inline equations", () => {
	const value = load([
		p(
			{ bold: true, text: "Если \\(n" },
			{ italic: true, text: " < 10\\)$x^2$ верно" },
		),
	]);
	assert.deepEqual(value, [
		p(
			{ bold: true, text: "Если " },
			equation("n < 10"),
			{ text: "" },
			equation("x^2"),
			{ italic: true, text: " верно" },
		),
	]);
});

test("splits display math into separate blocks without duplicate IDs", () => {
	const input = {
		...p({ text: "До\\[a+b\\] \n $$\\frac{1}{2}$$После" }),
		align: "center",
		id: "first",
	};
	const value = load([input]);
	assert.deepEqual(value, [
		{ ...input, children: [{ text: "До" }] },
		equation("a+b", KEYS.equation),
		equation("\\frac{1}{2}", KEYS.equation),
		{ ...p({ text: "После" }), align: "center" },
	]);
	assert.deepEqual(load(value), value);
});

test("keeps formulas inside their own table cells, including legacy cells", () => {
	const table = (header, data) => ({
		type: KEYS.table,
		children: [
			{
				type: KEYS.tr,
				children: [
					{ type: KEYS.th, children: [header] },
					{ type: KEYS.td, children: [data] },
				],
			},
		],
	});
	assert.deepEqual(load([table(p({ text: "$x$" }), { text: "$$y$$" })]), [
		table(
			p({ text: "" }, equation("x"), { text: "" }),
			equation("y", KEYS.equation),
		),
	]);
});

test("leaves code, native math, images and incomplete or escaped delimiters intact", () => {
	const input = [
		p(
			{ text: "\\$a\\$ \\\\(b\\\\) \\( \\) \\(незакрытая" },
			{ code: true, text: "$x$" },
			{ kbd: true, text: "$y$" },
			equation("\\text{$z$}"),
			{ text: "!" },
		),
		{ type: KEYS.codeBlock, children: [p({ text: "$$example$$" })] },
		{ type: KEYS.img, url: "/diagram.png", children: [{ text: "" }] },
	];
	assert.deepEqual(load(input), input);
});

test("handles nested braces and escaped dollar signs within a formula", () => {
	const expression = "\\text{a{b}$} + \\$";
	assert.deepEqual(load([p({ text: `$${expression}$` })]), [
		p({ text: "" }, equation(expression), { text: "" }),
	]);
});

test("renders inline and block equations with the same TeX source", () => {
	const render = (mode) =>
		katex.renderToString("F(n) \\times 2", equationOptions(mode));
	assert.doesNotMatch(render("inline"), /katex-display|katex-error/);
	assert.match(render("block"), /katex-display/);
	assert.match(render("inline"), /×/);
});
