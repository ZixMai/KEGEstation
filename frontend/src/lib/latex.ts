import type { KatexOptions } from "katex";

// Keep macro definitions local to each equation in both editor and output.
export function equationOptions(mode: "block" | "inline"): KatexOptions {
	return {
		displayMode: mode === "block",
		errorColor: "#cc0000",
		macros: { "\\f": "#1f(#2)" },
		output: "htmlAndMathml",
		strict: "warn",
		throwOnError: false,
		trust: false,
	};
}

// Match the longer dollar delimiter before the inline one.
export const latexDelimiters = [
	{ left: "$$", right: "$$", display: true },
	{ left: "$", right: "$", display: false },
	{ left: "\\[", right: "\\]", display: true },
	{ left: "\\(", right: "\\)", display: false },
];

// Keep offsets so the editor can retain the original marks around each formula.
export function* findLatex(text: string) {
	for (let start = 0; start < text.length; start++) {
		if (text[start] !== "\\" && text[start] !== "$") continue;
		const delimiter = latexDelimiters.find(({ left }) =>
			text.startsWith(left, start),
		);
		if (!delimiter) {
			start++; // Escaped backslash or dollar sign.
			continue;
		}

		const { left, right, display } = delimiter;
		const from = start + left.length;
		let depth = 0;
		let pos = from;
		while (pos < text.length) {
			if (depth === 0 && text.startsWith(right, pos)) break;
			if (text[pos] === "\\") pos++;
			else if (text[pos] === "{") depth++;
			else if (text[pos] === "}" && depth > 0) depth--;
			pos++;
		}
		if (pos >= text.length) return;
		const texExpression = text.slice(from, pos);
		const end = pos + right.length;
		if (texExpression.trim()) yield { start, end, texExpression, display };
		start = end - 1;
	}
}
