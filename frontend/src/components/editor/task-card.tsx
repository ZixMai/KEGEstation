"use client";

import {
	ChevronDownIcon,
	KeyRoundIcon,
	PencilLineIcon,
	Table2Icon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { GetAllTasksItem } from "@/api/kim";
import { LatexWrapper } from "@/components/latex-wrapper";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

interface TaskCardProps {
	task: GetAllTasksItem;
	selection?: { checked: boolean; onChange: () => void };
}

const previewHeight = 280;

export function TaskCard({ task, selection }: TaskCardProps) {
	const card = useRef<HTMLElement>(null);
	const content = useRef<HTMLDivElement>(null);
	const contentId = useId();
	const checkboxId = useId();
	const [long, setLong] = useState(false);
	const [expanded, setExpanded] = useState(false);
	const { table } = task;
	const title = `Задание ${task.number ?? "–"}`;

	// Images, math fonts and line wrapping can change the height after mount.
	useEffect(() => {
		if (!content.current) return;
		const observer = new ResizeObserver(([entry]) => {
			if (entry) setLong(entry.contentRect.height > previewHeight);
		});
		observer.observe(content.current);
		return () => observer.disconnect();
	}, []);

	function toggleExpanded() {
		if (
			expanded &&
			card.current &&
			card.current.getBoundingClientRect().top < 0
		) {
			card.current.scrollIntoView({ block: "start" });
		}
		setExpanded(!expanded);
	}

	const details = (
		<>
			<div className="flex items-center gap-3">
				{selection && (
					<Checkbox
						aria-label={`${title}, ID ${task.id}`}
						checked={selection.checked}
						id={checkboxId}
						onCheckedChange={selection.onChange}
					/>
				)}
				<h2 className="text-lg leading-6 font-semibold">{title}</h2>
				<span className="bg-muted text-muted-foreground rounded-md px-2 py-1 text-xs tabular-nums">
					ID {task.id}
				</span>
				{!selection && (
					<span className="text-muted-foreground group-hover:text-foreground ml-auto flex items-center gap-2 text-sm font-medium">
						<PencilLineIcon className="size-4" />
						<span className="hidden sm:inline">Редактировать</span>
					</span>
				)}
			</div>
			<div
				className={cn(
					"mt-4",
					!expanded && "overflow-clip",
					long && !expanded && "mask-b-from-80%",
				)}
				id={contentId}
				style={{ maxHeight: expanded ? undefined : previewHeight }}
			>
				<div className={!expanded ? "task-summary" : undefined} ref={content}>
					{task.text ? (
						<LatexWrapper content={task.text} />
					) : (
						<p className="text-muted-foreground">Без текста</p>
					)}
				</div>
			</div>
		</>
	);

	return (
		<article
			className={cn(
				"group bg-card text-card-foreground focus-within:ring-ring/50 min-w-0 scroll-mt-4 rounded-xl border shadow-xs transition-colors focus-within:ring-2",
				selection?.checked
					? "border-primary bg-primary/5"
					: "hover:border-foreground/30",
			)}
			ref={card}
		>
			{selection ? (
				<label
					className="block cursor-pointer p-4 sm:px-6 sm:py-5"
					htmlFor={checkboxId}
				>
					{details}
				</label>
			) : (
				<Link
					aria-label={`Редактировать задание ${task.number ?? "–"}, ID ${task.id}`}
					className="block rounded-t-xl p-4 outline-none sm:px-6 sm:py-5"
					href={`/admin/tasks/${task.id}`}
				>
					{details}
				</Link>
			)}
			<footer className="mx-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t py-3 text-sm sm:mx-6">
				<div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2">
					<div className="flex min-w-0 items-center gap-2">
						<KeyRoundIcon className="text-muted-foreground size-4 shrink-0" />
						<span className="text-muted-foreground">Ключ</span>
						<span className="font-medium wrap-anywhere whitespace-pre-line tabular-nums">
							{task.key?.replaceAll("\\n", "\n") || "—"}
						</span>
					</div>
					{table && table.rows > 0 && table.columns > 0 && (
						<span className="text-muted-foreground flex items-center gap-2">
							<Table2Icon className="size-4" />
							Таблица {table.rows} × {table.columns}
						</span>
					)}
				</div>
				{long && (
					<Button
						aria-controls={contentId}
						aria-expanded={expanded}
						className="-mr-2 ml-auto"
						onClick={toggleExpanded}
						size="sm"
						type="button"
						variant="ghost"
					>
						{expanded ? "Свернуть" : "Развернуть"}
						<ChevronDownIcon
							className={cn("size-4", expanded && "rotate-180")}
						/>
					</Button>
				)}
			</footer>
		</article>
	);
}
