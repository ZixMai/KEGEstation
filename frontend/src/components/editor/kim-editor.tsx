"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import {
	type GetAllKimsUnit,
	type GetAllTasksItem,
	useCreateKim,
	useGetAllTasks,
	useUpdateKim,
} from "@/api/kim";
import { TaskCard } from "@/components/editor/task-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	Field,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

const commonFields = z.object({
	name: z.string().trim().min(1, "Название обязательно"),
	description: z.string(),
});

const kimSchema = z.discriminatedUnion("mode", [
	commonFields.extend({
		mode: z.literal("create"),
		unlockCode: z.string().min(1, "Код разблокировки обязателен"),
		realMode: z.boolean(),
	}),
	commonFields.extend({
		mode: z.literal("edit"),
		kimId: z.number(),
	}),
]);

type KimFormValues = z.infer<typeof kimSchema>;
type KimEditorProps = {
	kim?: GetAllKimsUnit & { tasks: GetAllTasksItem[] };
};

export function KimEditor({ kim }: KimEditorProps) {
	const router = useRouter();
	const catalog = useGetAllTasks();
	const createKim = useCreateKim();
	const updateKim = useUpdateKim();
	const [selectedTaskIds, setSelectedTaskIds] = useState(
		() => new Set(kim?.tasks.map((task) => task.id)),
	);
	const [selectedOnly, setSelectedOnly] = useState(false);

	// Keep the original selection visible even if the cached catalog is older.
	const tasks = useMemo(() => {
		const byId = new Map(kim?.tasks.map((task) => [task.id, task]));
		for (const task of catalog.data ?? []) {
			if (!byId.has(task.id)) byId.set(task.id, task);
		}
		return Array.from(byId.values());
	}, [kim?.tasks, catalog.data]);

	const form = useForm<KimFormValues>({
		resolver: zodResolver(kimSchema),
		defaultValues: kim
			? {
					mode: "edit",
					kimId: kim.id,
					name: kim.name,
					description: kim.description ?? "",
				}
			: {
					mode: "create",
					name: "",
					description: "",
					unlockCode: "MAI8",
					realMode: false,
				},
	});

	const { errors, isSubmitting } = form.formState;
	const busy = isSubmitting || createKim.isSuccess || updateKim.isSuccess;
	const canSave = !busy && catalog.isSuccess && selectedTaskIds.size > 0;
	const visibleTasks = selectedOnly
		? tasks.filter((task) => selectedTaskIds.has(task.id))
		: tasks;

	function toggleTask(taskId: number) {
		setSelectedTaskIds((prev) => {
			const next = new Set(prev);
			if (next.has(taskId)) next.delete(taskId);
			else next.add(taskId);
			return next;
		});
	}

	async function handleSubmit(data: KimFormValues) {
		if (!canSave) return;
		const taskIds = Array.from(selectedTaskIds);

		try {
			if (data.mode === "edit") {
				await updateKim.mutateAsync({
					kimId: data.kimId,
					name: data.name,
					description: data.description || null,
					taskIds,
				});
				toast.success("Изменения сохранены");
				router.replace(`/admin/kims/${data.kimId}`);
			} else {
				await createKim.mutateAsync({
					name: data.name,
					description: data.description,
					unlockCode: data.unlockCode,
					realMode: data.realMode,
					tasks: taskIds,
				});
				toast.success("Вариант создан");
				router.push("/admin/kims");
			}
		} catch (error) {
			const status = isAxiosError(error) ? error.response?.status : undefined;
			let message = "Не удалось сохранить вариант. Попробуйте ещё раз.";
			if (status === 403) message = "Нет прав на сохранение варианта.";
			if (status === 404 && kim) message = "Вариант не найден.";
			if (status === 400)
				message = "Проверьте название и список выбранных заданий.";
			form.setError("root", { message });
		}
	}

	return (
		<main className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
			<h1 className="mb-6 text-2xl font-bold tracking-tight sm:text-3xl">
				{kim ? "Редактирование варианта КЕГЭ" : "Создание варианта КЕГЭ"}
			</h1>
			<form onSubmit={form.handleSubmit(handleSubmit)}>
				<fieldset className="min-w-0 space-y-6" disabled={busy}>
					<Card>
						<CardHeader>
							<CardTitle>Параметры варианта</CardTitle>
						</CardHeader>
						<CardContent>
							<FieldGroup>
								<Field data-invalid={!!errors.name}>
									<FieldLabel htmlFor="name">Название*</FieldLabel>
									<Input
										{...form.register("name")}
										aria-invalid={!!errors.name}
										id="name"
										placeholder="Вариант 1"
									/>
									{errors.name && <FieldError errors={[errors.name]} />}
								</Field>
								<Field>
									<FieldLabel htmlFor="description">Описание</FieldLabel>
									<Input
										{...form.register("description")}
										id="description"
										placeholder="Описание варианта"
									/>
								</Field>
								{!kim && (
									<>
										<Controller
											control={form.control}
											name="unlockCode"
											render={({ field, fieldState }) => (
												<Field data-invalid={fieldState.invalid}>
													<FieldLabel htmlFor={field.name}>
														Код разблокировки*
													</FieldLabel>
													<Input
														{...field}
														aria-invalid={fieldState.invalid}
														id={field.name}
													/>
													{fieldState.invalid && (
														<FieldError errors={[fieldState.error]} />
													)}
												</Field>
											)}
										/>
										<Controller
											control={form.control}
											name="realMode"
											render={({ field }) => (
												<Field orientation="horizontal">
													<FieldLabel htmlFor={field.name}>
														Режим реального экзамена
													</FieldLabel>
													<Switch
														checked={field.value}
														id={field.name}
														onCheckedChange={field.onChange}
													/>
												</Field>
											)}
										/>
									</>
								)}
							</FieldGroup>
						</CardContent>
					</Card>

					<Card>
						<CardHeader className="flex flex-wrap items-center justify-between gap-3">
							<CardTitle>Задания</CardTitle>
							<div className="flex items-center gap-2">
								<FieldLabel htmlFor="selected-only">
									Только выбранные
								</FieldLabel>
								<Switch
									checked={selectedOnly}
									id="selected-only"
									onCheckedChange={setSelectedOnly}
								/>
							</div>
						</CardHeader>
						<CardContent className="grid gap-5">
							{catalog.isPending && <p role="status">Загрузка заданий…</p>}
							{catalog.isError && (
								<div
									className="flex flex-wrap items-center gap-3 text-sm"
									role="alert"
								>
									Не удалось загрузить список заданий.
									<Button
										onClick={() => catalog.refetch()}
										type="button"
										variant="outline"
									>
										Повторить
									</Button>
								</div>
							)}
							{catalog.isSuccess && !visibleTasks.length && (
								<p className="text-muted-foreground">
									{selectedOnly
										? "Задания ещё не выбраны."
										: "Нет доступных заданий. Сначала создайте задания."}
								</p>
							)}
							{visibleTasks.map((task) => (
								<TaskCard
									key={task.id}
									selection={{
										checked: selectedTaskIds.has(task.id),
										onChange: () => toggleTask(task.id),
									}}
									task={task}
								/>
							))}
						</CardContent>
					</Card>
				</fieldset>

				<div className="bg-background sticky bottom-3 z-10 mt-6 space-y-2 rounded-xl border p-3 shadow-md sm:px-5">
					{errors.root && (
						<p className="text-destructive text-sm" role="alert">
							{errors.root.message}
						</p>
					)}
					<div className="flex flex-wrap items-center justify-between gap-3">
						<span aria-live="polite" className="text-muted-foreground text-sm">
							{selectedTaskIds.size
								? `Выбрано заданий: ${selectedTaskIds.size}`
								: "Выберите хотя бы одно задание"}
						</span>
						<div className="flex flex-wrap items-center gap-2">
							{kim && (
								<Button
									disabled={busy}
									onClick={() => router.replace(`/admin/kims/${kim.id}`)}
									type="button"
									variant="outline"
								>
									Отмена
								</Button>
							)}
							<Button disabled={!canSave} type="submit">
								{busy ? (
									kim ? (
										"Сохранение…"
									) : (
										"Создание…"
									)
								) : kim ? (
									<span>
										Сохранить
										<span className="max-[360px]:sr-only"> изменения</span>
									</span>
								) : (
									"Создать вариант"
								)}
							</Button>
						</div>
					</div>
				</div>
			</form>
		</main>
	);
}
