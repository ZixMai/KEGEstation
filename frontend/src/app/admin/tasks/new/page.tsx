"use client";

import dynamic from "next/dynamic";

// A server-rendered contenteditable can accept keystrokes before Plate is ready.
const TaskEditor = dynamic(
	() => import("@/components/editor/task-editor").then((mod) => mod.TaskEditor),
	{
		ssr: false,
		loading: () => (
			<p
				className="text-muted-foreground container mx-auto max-w-4xl px-4 py-8"
				role="status"
			>
				Загрузка редактора…
			</p>
		),
	},
);

export default function CreateTaskPage() {
	return <TaskEditor />;
}
