"use client";

import renderMathInElement from "katex/contrib/auto-render";
import { useEffect, useRef } from "react";
import { sanitizeTaskMarkup, taskImageSrc } from "@/lib/task-markup";
import "katex/dist/katex.min.css";

interface LatexWrapperProps {
	content: string;
	scale?: number;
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
			containerRef.current.replaceChildren(...(body?.childNodes ?? []));
			renderMathInElement(containerRef.current, {
				delimiters: [
					{ left: "$$", right: "$$", display: true },
					{ left: "$", right: "$", display: false },
					{ left: "\\[", right: "\\]", display: true },
					{ left: "\\(", right: "\\)", display: false },
				],
				throwOnError: false,
			});
		}
	}, [content]);

	return <div className={className} ref={containerRef} />;
}
