"use client";

import { PlusIcon } from "lucide-react";
import Link from "next/link";

import { useGetAllTasks } from "@/api/kim";
import { TaskCard } from "@/components/editor/task-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function TasksListPage() {
	const { data: tasks, isLoading, isError, refetch } = useGetAllTasks();

	return (
		<main className="bg-muted/40 min-h-[calc(100dvh-3.5rem)]">
			<div className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
				<div className="mb-6 flex flex-wrap items-center justify-between gap-3">
					<div className="flex items-center gap-3">
						<h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
							Задания
						</h1>
						{tasks && (
							<span className="text-muted-foreground text-lg font-medium tabular-nums">
								{tasks.length}
							</span>
						)}
					</div>
					<Button asChild>
						<Link href="/admin/tasks/new">
							<PlusIcon className="size-4" />
							<span>
								Создать<span className="max-[360px]:sr-only"> задание</span>
							</span>
						</Link>
					</Button>
				</div>

				{isLoading && (
					<p className="text-muted-foreground">Загрузка заданий...</p>
				)}

				{isError && (
					<div
						className="flex flex-wrap items-center gap-3 text-sm"
						role="alert"
					>
						Не удалось загрузить задания.
						<Button onClick={() => refetch()} variant="outline">
							Повторить
						</Button>
					</div>
				)}

				{!isLoading && !isError && !tasks?.length && (
					<Card>
						<CardContent className="py-12 text-center">
							<p className="text-muted-foreground">Заданий пока нет</p>
							<Button asChild className="mt-4">
								<Link href="/admin/tasks/new">Создать первое задание</Link>
							</Button>
						</CardContent>
					</Card>
				)}

				{tasks && tasks.length > 0 && (
					<div className="grid gap-5 sm:gap-6">
						{tasks.map((task) => (
							<TaskCard key={task.id} task={task} />
						))}
					</div>
				)}
			</div>
		</main>
	);
}
