import { ChevronRightIcon, SearchIcon } from "lucide-react";
import { useState } from "react";
import type { KimResult, KimTaskResult } from "@/api/kim";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const dateFormat = new Intl.DateTimeFormat("ru-RU", {
	dateStyle: "short",
	timeStyle: "short",
});

function participantName(result: KimResult) {
	return (
		[result.lastName, result.name, result.patronymic]
			.filter(Boolean)
			.join(" ") || `Участник №${result.userId}`
	);
}

function schoolInfo(result: KimResult) {
	return [result.school, result.schoolClassName, result.locality]
		.filter(Boolean)
		.join(" · ");
}

export function ResultsTable({ results }: { results: KimResult[] }) {
	const [search, setSearch] = useState("");
	const query = search.trim().toLowerCase();
	const matches = query
		? results.filter((result) =>
				`${participantName(result)} ${schoolInfo(result)}`
					.toLowerCase()
					.includes(query),
			)
		: results;

	return (
		<Card className="gap-0 overflow-hidden py-0">
			<div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-6">
				<h2 className="font-semibold">
					Участники
					<span
						aria-live="polite"
						className="text-muted-foreground ml-2 font-normal tabular-nums"
					>
						{query ? `${matches.length} из ${results.length}` : results.length}
					</span>
				</h2>
				<div className="relative w-full sm:max-w-xs">
					<SearchIcon className="text-muted-foreground pointer-events-none absolute top-2.5 left-3 size-4" />
					<Input
						aria-label="Поиск участников по ФИО, школе, классу или населённому пункту"
						className="pl-9"
						onChange={(event) => setSearch(event.target.value)}
						placeholder="Поиск участников"
						type="search"
						value={search}
					/>
				</div>
			</div>
			{matches.length ? (
				<table className="w-full text-left text-sm tabular-nums">
					<caption className="sr-only">Результаты участников экзамена</caption>
					<thead className="bg-muted/50 text-muted-foreground border-y text-xs">
						<tr className="[&>th]:py-3 [&>th]:font-medium">
							<th className="px-4 sm:px-6" scope="col">
								Участник
							</th>
							<th className="hidden px-3 md:table-cell" scope="col">
								Дата сдачи
							</th>
							<th className="hidden px-3 text-center md:table-cell" scope="col">
								Заданий с&nbsp;баллами
							</th>
							<th className="hidden px-3 text-center md:table-cell" scope="col">
								Первичный балл
							</th>
							<th
								className="w-24 px-4 text-center sm:px-6 md:w-auto"
								scope="col"
							>
								Итоговый балл
							</th>
						</tr>
					</thead>
					<tbody className="divide-y">
						{matches.map((result) => (
							<ParticipantRow key={result.userId} result={result} />
						))}
					</tbody>
				</table>
			) : (
				<p className="text-muted-foreground border-t py-12 text-center text-sm">
					Участники не найдены
				</p>
			)}
		</Card>
	);
}

function ParticipantRow({ result }: { result: KimResult }) {
	const [expanded, setExpanded] = useState(false);
	const name = participantName(result);
	const date = dateFormat.format(new Date(result.createdAt));
	const tasks = result.metadata?.tasks;
	const primary = result.metadata?.primaryScore ?? "—";
	const solved = tasks?.length
		? `${result.result} из ${tasks.length}`
		: result.result;

	return (
		<>
			<tr className="hover:bg-muted/50 focus-within:bg-muted/50 relative transition-colors">
				<th
					className="px-4 py-4 text-left font-normal sm:px-6 md:w-2/5"
					scope="row"
				>
					<button
						aria-expanded={expanded}
						className="flex cursor-pointer items-start gap-2 text-left font-medium after:absolute after:inset-0"
						onClick={() => setExpanded(!expanded)}
						type="button"
					>
						<ChevronRightIcon
							className={`text-muted-foreground mt-0.5 size-4 shrink-0 transition-transform ${expanded ? "rotate-90" : ""}`}
						/>
						<span className="wrap-anywhere">{name}</span>
					</button>
					<div className="text-muted-foreground mt-1 pl-6 text-xs wrap-anywhere">
						{schoolInfo(result)}
						<time className="mt-1 block md:hidden" dateTime={result.createdAt}>
							{date}
						</time>
					</div>
				</th>
				<td className="hidden px-3 whitespace-nowrap md:table-cell">
					<time dateTime={result.createdAt}>{date}</time>
				</td>
				<td className="hidden px-3 text-center whitespace-nowrap md:table-cell">
					{solved}
				</td>
				<td className="hidden px-3 text-center md:table-cell">{primary}</td>
				<td className="px-4 text-center text-base font-semibold sm:px-6">
					{result.metadata?.secondaryScore ?? "—"}
				</td>
			</tr>
			{expanded && (
				<tr>
					<td className="bg-muted/30 p-3 sm:p-6" colSpan={5}>
						<dl className="mb-4 grid grid-cols-2 gap-3 text-center md:hidden">
							<div>
								<dt className="text-muted-foreground text-xs">
									Заданий с баллами
								</dt>
								<dd className="font-medium">{solved}</dd>
							</div>
							<div>
								<dt className="text-muted-foreground text-xs">
									Первичный балл
								</dt>
								<dd className="font-medium">{primary}</dd>
							</div>
						</dl>
						{tasks?.length ? (
							<TaskBreakdown name={name} tasks={tasks} />
						) : (
							<p className="text-muted-foreground text-center">
								Подробности по заданиям недоступны.
							</p>
						)}
					</td>
				</tr>
			)}
		</>
	);
}

function TaskBreakdown({
	name,
	tasks,
}: {
	name: string;
	tasks: KimTaskResult[];
}) {
	return (
		<div className="bg-card overflow-hidden rounded-lg border">
			<table className="w-full table-fixed text-left text-xs sm:text-sm">
				<caption className="sr-only">Ответы участника — {name}</caption>
				<thead className="bg-muted/50 text-muted-foreground border-b">
					<tr className="wrap-anywhere [&>th]:p-2 [&>th]:font-medium sm:[&>th]:p-3">
						<th className="w-10 text-center sm:w-16" scope="col">
							№
						</th>
						<th scope="col">
							Ответ<span className="max-[380px]:sr-only"> участника</span>
						</th>
						<th scope="col">
							<span className="max-[380px]:sr-only">Правильный ответ</span>
							<span aria-hidden="true" className="min-[380px]:hidden">
								Ключ
							</span>
						</th>
						<th className="w-14 text-center sm:w-24" scope="col">
							Балл
						</th>
					</tr>
				</thead>
				<tbody className="divide-y">
					{tasks.map((task, index) => (
						<tr
							className="[&>*]:p-2 sm:[&>*]:p-3"
							key={task.id ?? `${task.number}-${index}`}
						>
							<th className="text-center font-medium" scope="row">
								{task.number ?? "—"}
							</th>
							<td className="font-mono wrap-anywhere whitespace-pre-wrap">
								{task.answer?.replaceAll("\\n", "\n") || (
									<span className="text-muted-foreground font-sans">
										Нет ответа
									</span>
								)}
							</td>
							<td className="font-mono wrap-anywhere whitespace-pre-wrap">
								{task.key?.replaceAll("\\n", "\n") || "—"}
							</td>
							<td
								className="data-[score=0]:text-destructive text-center font-semibold"
								data-score={task.score}
							>
								{task.score ?? "—"}
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}
