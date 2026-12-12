"use client";

import { isAxiosError } from "axios";
import Link from "next/link";
import { notFound } from "next/navigation";
import { use } from "react";
import { useGetAllKims, useGetKimTasks } from "@/api/kim";
import { KimEditor } from "@/components/editor/kim-editor";
import { Button } from "@/components/ui/button";

export default function EditKimPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = use(params);
	const kimId = Number(id);
	if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(kimId)) notFound();
	return <EditKim key={kimId} kimId={kimId} />;
}

function EditKim({ kimId }: { kimId: number }) {
	const variants = useGetAllKims();
	const selection = useGetKimTasks(kimId);
	const kim = variants.data?.kims.find((item) => item.id === kimId);

	if (kim && selection.data) {
		return <KimEditor kim={{ ...kim, tasks: selection.data }} />;
	}

	const error = selection.error ?? variants.error;
	const status = isAxiosError(error) ? error.response?.status : undefined;
	const missing = status === 404 || (variants.isSuccess && !kim);

	return (
		<main className="mx-auto max-w-4xl space-y-4 px-4 py-8">
			{error || missing ? (
				<>
					<p className="text-destructive" role="alert">
						{missing
							? "Вариант не найден."
							: status === 403
								? "Нет доступа к редактированию этого варианта."
								: "Не удалось загрузить вариант для редактирования."}
					</p>
					<div className="flex flex-wrap gap-2">
						<Button asChild variant="outline">
							<Link href="/admin/kims">К списку вариантов</Link>
						</Button>
						{!missing && status !== 403 && (
							<Button
								disabled={selection.isFetching || variants.isFetching}
								onClick={() => {
									if (selection.isError) void selection.refetch();
									if (variants.isError) void variants.refetch();
								}}
							>
								Повторить
							</Button>
						)}
					</div>
				</>
			) : (
				<p className="text-muted-foreground" role="status">
					Загрузка варианта…
				</p>
			)}
		</main>
	);
}
