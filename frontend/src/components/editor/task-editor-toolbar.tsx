"use client";

import {
	BoldIcon,
	CodeIcon,
	ItalicIcon,
	Redo2Icon,
	StrikethroughIcon,
	SubscriptIcon,
	SuperscriptIcon,
	UnderlineIcon,
	Undo2Icon,
} from "lucide-react";
import { KEYS } from "platejs";
import { useEditorRef, useEditorSelector } from "platejs/react";

import { InlineEquationToolbarButton } from "@/components/ui/equation-toolbar-button";
import { FixedToolbar } from "@/components/ui/fixed-toolbar";
import { MarkToolbarButton } from "@/components/ui/mark-toolbar-button";
import { ImageToolbar } from "@/components/ui/media-toolbar";
import { MediaToolbarButton } from "@/components/ui/media-toolbar-button";
import { TableToolbarButton } from "@/components/ui/table-toolbar-button";
import { ToolbarButton, ToolbarGroup } from "@/components/ui/toolbar";

const marks = [
	[KEYS.bold, BoldIcon, "Полужирный"],
	[KEYS.italic, ItalicIcon, "Курсив"],
	[KEYS.underline, UnderlineIcon, "Подчёркнутый"],
	[KEYS.strikethrough, StrikethroughIcon, "Зачёркнутый"],
	[KEYS.code, CodeIcon, "Код"],
	[KEYS.sup, SuperscriptIcon, "Верхний индекс"],
	[KEYS.sub, SubscriptIcon, "Нижний индекс"],
] as const;

export function TaskEditorToolbar() {
	const editor = useEditorRef();
	const canUndo = useEditorSelector((e) => e.history.undos.length > 0, []);
	const canRedo = useEditorSelector((e) => e.history.redos.length > 0, []);

	return (
		<FixedToolbar
			aria-label="Форматирование текста"
			className="flex-wrap justify-start gap-y-1 px-2"
		>
			<ToolbarGroup>
				<ToolbarButton
					aria-label="Отменить"
					disabled={!canUndo}
					onClick={() => {
						editor.tf.undo();
						editor.tf.focus();
					}}
					onMouseDown={(e) => e.preventDefault()}
					tooltip="Отменить"
				>
					<Undo2Icon />
				</ToolbarButton>
				<ToolbarButton
					aria-label="Повторить"
					disabled={!canRedo}
					onClick={() => {
						editor.tf.redo();
						editor.tf.focus();
					}}
					onMouseDown={(e) => e.preventDefault()}
					tooltip="Повторить"
				>
					<Redo2Icon />
				</ToolbarButton>
			</ToolbarGroup>
			<ToolbarGroup>
				{marks.map(([type, Icon, label]) => (
					<MarkToolbarButton
						aria-label={label}
						key={type}
						nodeType={type}
						tooltip={label}
					>
						<Icon />
					</MarkToolbarButton>
				))}
			</ToolbarGroup>
			<ToolbarGroup>
				<InlineEquationToolbarButton aria-label="Вставить формулу" />
				<TableToolbarButton />
				<MediaToolbarButton nodeType={KEYS.img} />
			</ToolbarGroup>
			<ImageToolbar />
		</FixedToolbar>
	);
}
