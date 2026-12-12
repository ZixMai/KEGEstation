"use client";

import renderMathInElement from "katex/contrib/auto-render";
import { useEffect, useRef } from "react";
import { latexDelimiters } from "@/lib/latex";
import { sanitizeTaskMarkup, taskImageSrc } from "@/lib/task-markup";
import { cn } from "@/lib/utils";
import "katex/dist/katex.min.css";
import "@/styles/task-content.css";

interface LatexWrapperProps {
	content: string;
	className?: string;
}

export function LatexWrapper({ content, className = "" }: LatexWrapperProps) {
	const containerRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (containerRef.current) {
			const body = sanitizeTaskMarkup(content);
			for (const image of body?.querySelectorAll("img[src]") ?? []) {
				const src = image.getAttribute("src");
				if (src) image.setAttribute("src", taskImageSrc(src));
			}
			// Empty Plate paragraphs contain zero-width characters and marks.
			for (const line of body?.querySelectorAll(".slate-editor > .slate-p") ??
				[]) {
				if (
					!line.textContent.trim() &&
					!line.querySelector("[data-slate-void], img, math, svg")
				) {
					line.classList.add("task-empty-line");
				}
			}
			// Plate already wraps its tables. Keep wide legacy tables scrollable
			// independently of the surrounding paragraphs.
			for (const table of body?.querySelectorAll("table") ?? []) {
				if (table.closest(".slate-table, td, th")) continue;
				const wrapper = document.createElement("div");
				wrapper.className = "task-table-scroll";
				table.replaceWith(wrapper);
				wrapper.append(table);
			}
			containerRef.current.toggleAttribute(
				"data-plain-text",
				body?.childElementCount === 0,
			);
			containerRef.current.replaceChildren(...(body?.childNodes ?? []));
			renderMathInElement(containerRef.current, {
				delimiters: latexDelimiters,
				ignoredClasses: ["katex", "katex-display"],
				throwOnError: false,
			});
		}
	}, [content]);

	return <div className={cn("task-content", className)} ref={containerRef} />;
}
