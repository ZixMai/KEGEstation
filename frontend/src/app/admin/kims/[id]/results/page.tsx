"use client";

import { isAxiosError } from "axios";
import { ArrowLeftIcon, RefreshCwIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { use } from "react";
import { useGetAllKims, useGetKimResults } from "@/api/kim";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ResultsTable } from "./results-table";

export default function KimResultsPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = use(params);
	const kimId = Number(id);
	if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(kimId)) notFound();
	return <KimResults key={kimId} kimId={kimId} />;
}

function KimResults({ kimId }: { kimId: number }) {
	const { data: variants } = useGetAllKims();
	const kim = variants?.kims.find((item) => item.id === kimId);
	const { data, error, isPending, isFetching, refetch } =
		useGetKimResults(kimId);
	const status = isAxiosError(error) ? error.response?.status : undefined;

	return (
		<main className="bg-muted/40 min-h-[calc(100dvh-3.5rem)]">
			<div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:py-8">
				<Button asChild className="-ml-3" size="sm" variant="ghost">
					{status === 404 ? (
						<Link href="/admin/kims">
							<ArrowLeftIcon /> К списку вариантов
						</Link>
					) : (
						<Link href={`/admin/kims/${kimId}`}>
							<ArrowLeftIcon /> К варианту
						</Link>
					)}
				</Button>
				<header className="flex flex-wrap items-center justify-between gap-3">
					<div className="min-w-0">
						<h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
							Результаты экзамена
						</h1>
						<p className="text-muted-foreground mt-1 wrap-anywhere">
							{kim?.name || `Вариант №${kimId}`}
						</p>
					</div>
					<Button
						disabled={isFetching}
						onClick={() => refetch()}
						variant="outline"
					>
						<RefreshCwIcon
							className={isFetching ? "animate-spin" : undefined}
						/>
						Обновить
					</Button>
				</header>
				{isPending ? (
					<p className="text-muted-foreground" role="status">
						Загрузка результатов…
					</p>
				) : error ? (
					<p className="text-destructive" role="alert">
						{status === 403
							? "Нет доступа к результатам этого варианта."
							: status === 404
								? "Вариант не найден."
								: "Не удалось загрузить результаты. Попробуйте обновить их ещё раз."}
					</p>
				) : data.length ? (
					<ResultsTable results={data} />
				) : (
					<Card className="gap-1 px-4 py-14 text-center">
						<h2 className="font-semibold">Результатов пока нет</h2>
						<p className="text-muted-foreground text-sm">
							Здесь появятся работы участников после завершения экзамена.
						</p>
					</Card>
				)}
			</div>
		</main>
	);
}
