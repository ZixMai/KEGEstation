"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { PathApi } from "platejs";
import { Plate, usePlateEditor } from "platejs/react";
import { Controller, useForm } from "react-hook-form";
import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import {
  EyeIcon,
  FileIcon,
  PencilLineIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import { createStaticEditor, serializeHtml } from "platejs/static";
import { TaskEditorBaseKit } from "./plugins/task-editor-base-kit";

import {
  type GetAllTasksItem,
  type s3,
  useCreateTask,
  useUpdateTask,
  useDeleteTask,
} from "@/api/kim";
import { Button } from "@/components/ui/button";
import { LatexWrapper } from "@/components/latex-wrapper";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Editor, EditorContainer } from "@/components/ui/editor";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

import { TaskEditorKit } from "./plugins/task-editor-kit";
import { hasTaskContent, readTaskValue } from "./task-content";
import { TaskEditorToolbar } from "./task-editor-toolbar";
import {toast} from "sonner";

const taskSchema = z.object({
  number: z.coerce.number<string | number>().min(1, "Номер задания обязателен"),
  key: z.string().min(1, "Ключ ответа обязателен"),
  answerColumnsSize: z.coerce.number<string | number>().min(0),
  answerRowsSize: z.coerce.number<string | number>().min(0),
});

type TaskFormValues = z.infer<typeof taskSchema>;

interface TaskEditorProps {
  task?: GetAllTasksItem;
}

export function TaskEditor({ task }: TaskEditorProps) {
  const isEditMode = !!task;
  const router = useRouter();

  const [files, setFiles] = useState<File[]>([]);
  const [existingFiles, setExistingFiles] = useState<s3[]>(
    task?.fileS3Keys ?? [],
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const editor = usePlateEditor({
    plugins: TaskEditorKit,
    value: (instance) => readTaskValue(instance, task),
  });
  const [original] = useState(() => ({
    value: JSON.stringify(editor.children),
    text: task?.text,
    editorJson: task?.editorJson,
  }));
  const [preview, setPreview] = useState<string | null>(null);

  function keepCaretVisible(event: React.SyntheticEvent<HTMLDivElement>) {
    // Both the upload preview and the final image can push the typing line
    // out of view after Slate has scrolled to the new selection.
    const { target } = event;
    if (!(target instanceof HTMLImageElement) || !editor.api.isFocused()) return;
    const image = editor.api.toSlateNode(target);
    const path = image && editor.api.findPath(image);
    const focus = editor.selection?.focus;
    if (path && focus && PathApi.isAncestor(PathApi.next(path), focus.path)) {
      editor.api.scrollIntoView(focus, { block: "nearest", scrollMode: "if-needed" });
    }
  }

  async function getContent() {
    const editorJson = JSON.stringify(editor.children);
    // Keep the original markup intact when only the answer or files changed.
    if (original.text && editorJson === original.value) {
      return { text: original.text, editorJson: original.editorJson || editorJson };
    }
    const staticEditor = createStaticEditor({
      plugins: TaskEditorBaseKit,
      value: structuredClone(editor.children),
    });
    return { text: await serializeHtml(staticEditor), editorJson };
  }

  async function togglePreview() {
    if (preview !== null) {
      setPreview(null);
      return;
    }
    try {
      setPreview((await getContent()).text);
    } catch {
      toast.error("Не удалось открыть предпросмотр. Текст остался в редакторе.");
    }
  }

  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const form = useForm<z.input<typeof taskSchema>, unknown, TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      number: task?.number ?? 1,
      key: task?.key ?? "",
      answerColumnsSize: task?.table?.columns ?? 0,
      answerRowsSize: task?.table?.rows ?? 0,
    },
  });

  const answerColumnsSize = Number(form.watch("answerColumnsSize"));
  const answerRowsSize = Number(form.watch("answerRowsSize"));
  const isMatrixAnswer = answerColumnsSize > 0 && answerRowsSize > 0;

  const handleSubmit = async (data: TaskFormValues) => {
    if (task?.text && !hasTaskContent(editor.children)) {
      setPreview(null);
      toast.error("Текст задания пуст. Проверьте условие перед сохранением.");
      return;
    }
    setIsSubmitting(true);
    setSubmitSuccess(false);

    try {
      const { text, editorJson } = await getContent();

      const formData = new FormData();
      formData.append("Text", text);
      formData.append("EditorJson", editorJson);
      formData.append("Number", String(data.number));
      formData.append("Key", data.key);
      formData.append("AnswerColumnsSize", String(data.answerColumnsSize));
      formData.append("AnswerRowsSize", String(data.answerRowsSize));

      if (isEditMode) {
        formData.append("TaskId", String(task.id));
        formData.append("FileS3Keys", JSON.stringify(existingFiles));
        for (const file of files) {
          formData.append("NewFiles", file);
        }
        await updateTask.mutateAsync(formData);
        toast.success("Задание было успешно обновлено")
      } else {
        for (const file of files) {
          formData.append("Files", file);
        }
        await createTask.mutateAsync(formData);
        toast.success("Задание было успешно создано")
      }

      setSubmitSuccess(true);
      if (!isEditMode) {
        setFiles([]);
      }
    } catch (error) {
      toast.error(
        isAxiosError(error) && error.response?.status === 403
          ? "Сервер отклонил сохранение. Проверьте права на это задание."
          : "Не удалось сохранить задание. Проверьте соединение и попробуйте ещё раз.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!task) return;
    try {
      await deleteTask.mutateAsync(task.id);
      toast.success("Задание было успешно удалено")
      router.push("/admin/tasks");
    } catch (error) {
      toast.error(`Что-то пошло не так ${error}`);
      console.error("Failed to delete task:", error);
    }
  };

  const handleFileAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles((prev) => [...prev, ...Array.from(e.target.files!)]);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleFileRemove = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleExistingFileRemove = (index: number) => {
    setExistingFiles((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-3 py-6 sm:px-4 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">
          {isEditMode ? "Редактирование задания" : "Создание задания"}
        </h1>
        {isEditMode && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive">Удалить задание</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Удалить задание?</AlertDialogTitle>
                <AlertDialogDescription>
                  Это действие нельзя отменить. Задание будет удалено навсегда.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Отмена</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete}>
                  Удалить
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>

      {/* Metadata */}
      <Card>
        <CardHeader>
          <CardTitle>Параметры задания</CardTitle>
        </CardHeader>
        <CardContent>
          <form id="task-form" onSubmit={form.handleSubmit(handleSubmit)}>
            <FieldGroup>
              <Controller
                name="number"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name}>Номер задания*</FieldLabel>
                    <Input
                      {...field}
                      id={field.name}
                      type="number"
                      min={1}
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <Controller
                  name="answerRowsSize"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor={field.name}>
                        Строки таблицы ответа
                      </FieldLabel>
                      <Input
                        {...field}
                        id={field.name}
                        type="number"
                        min={0}
                        aria-invalid={fieldState.invalid}
                      />
                    </Field>
                  )}
                />
                <Controller
                  name="answerColumnsSize"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor={field.name}>
                        Столбцы таблицы ответа
                      </FieldLabel>
                      <Input
                        {...field}
                        id={field.name}
                        type="number"
                        min={0}
                        aria-invalid={fieldState.invalid}
                      />
                    </Field>
                  )}
                />
              </div>

              {isMatrixAnswer ? (
                <MatrixKeyInput
                  rows={answerRowsSize}
                  cols={answerColumnsSize}
                  initialValues={task?.key}
                  onChange={(value) => form.setValue("key", value)}
                />
              ) : (
                <Controller
                  name="key"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor={field.name}>Ключ ответа*</FieldLabel>
                      <Input
                        {...field}
                        id={field.name}
                        aria-invalid={fieldState.invalid}
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
              )}
            </FieldGroup>
          </form>
        </CardContent>
      </Card>

      {/* Editor */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between px-3 sm:px-6">
          <CardTitle>Текст задания</CardTitle>
          <CardAction>
            <Button type="button" variant="outline" size="sm" onClick={togglePreview}>
              {preview === null ? (
                <><EyeIcon />Предпросмотр</>
              ) : (
                <><PencilLineIcon />К редактированию</>
              )}
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="px-2 sm:px-6">
          <div
            hidden={preview !== null}
            className="rounded-lg border focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20"
          >
            <Plate
              editor={editor}
              readOnly={preview !== null}
              onValueChange={() => setSubmitSuccess(false)}
            >
              <TaskEditorToolbar />
              <EditorContainer
                className="h-[clamp(28rem,68dvh,60rem)] scroll-pb-16 overflow-auto rounded-b-lg"
                onLoadCapture={keepCaretVisible}
              >
                <Editor
                  aria-label="Текст задания"
                  variant="none"
                  className="min-h-full overflow-visible px-3 pt-5 pb-[clamp(8rem,22dvh,16rem)] text-base leading-7 sm:px-6"
                  placeholder="Введите текст задания..."
                />
              </EditorContainer>
            </Plate>
          </div>
          {preview !== null && (
            <LatexWrapper
              content={preview}
              className="h-[clamp(28rem,68dvh,60rem)] overflow-auto rounded-lg border px-3 py-5 break-words sm:px-6"
            />
          )}
        </CardContent>
      </Card>

      {/* File Attachments */}
      <Card>
        <CardHeader>
          <CardTitle>Прикреплённые файлы</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div
              className="flex cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/25 p-6 transition-colors hover:border-muted-foreground/50"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <UploadIcon className="size-8" />
                <span className="text-sm">Нажмите для выбора файлов</span>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={handleFileAdd}
              />
            </div>

            {existingFiles.length > 0 && (
              <div className="space-y-2">
                {existingFiles.map((file) => (
                  <div
                    key={file.url}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <div className="flex items-center gap-2">
                      <FileIcon className="size-4 text-muted-foreground" />
                      <span className="text-sm">{file.name}</span>
                      <span className="text-xs text-muted-foreground">
                        (существующий)
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        handleExistingFileRemove(existingFiles.indexOf(file))
                      }
                    >
                      <Trash2Icon className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {files.length > 0 && (
              <div className="space-y-2">
                {files.map((file, index) => (
                  <div
                    key={`${file.name}-${index}`}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <div className="flex items-center gap-2">
                      <FileIcon className="size-4 text-muted-foreground" />
                      <span className="text-sm">{file.name}</span>
                      <span className="text-xs text-muted-foreground">
                        ({formatFileSize(file.size)})
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleFileRemove(index)}
                    >
                      <Trash2Icon className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Submit */}
      <div className="flex items-center gap-4">
        <Button
          type="submit"
          form="task-form"
          disabled={isSubmitting}
          className="px-8"
        >
          {isSubmitting
            ? isEditMode
              ? "Обновление..."
              : "Создание..."
            : isEditMode
              ? "Обновить задание"
              : "Создать задание"}
        </Button>
        {submitSuccess && (
          <span className="text-sm text-green-600">
            {isEditMode
              ? "Задание успешно обновлено"
              : "Задание успешно создано"}
          </span>
        )}
      </div>
    </div>
  );
}

function MatrixKeyInput({
  rows,
  cols,
  initialValues,
  onChange,
}: {
  rows: number;
  cols: number;
  initialValues?: string;
  onChange: (value: string) => void;
}) {
  const [values, setValues] = useState<string[][]>(() => {
    if (initialValues) {
      const parsed = initialValues.split("\\n").map((row) => row.split(" "));
      return Array.from({ length: rows }, (_, i) =>
        Array.from({ length: cols }, (_, j) => parsed[i]?.[j] ?? ""),
      );
    }
    return Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => ""),
    );
  });

  const prevRows = useRef(rows);
  const prevCols = useRef(cols);
  if (rows !== prevRows.current || cols !== prevCols.current) {
    prevRows.current = rows;
    prevCols.current = cols;
    const newValues = Array.from({ length: rows }, (_, i) =>
      Array.from({ length: cols }, (_, j) => values[i]?.[j] ?? ""),
    );
    setValues(newValues);
  }

  const handleCellChange = (row: number, col: number, val: string) => {
    const newValues = values.map((r) => [...r]);
    if (newValues[row]) {
      newValues[row][col] = val;
    }
    setValues(newValues);

    const serialized = newValues.map((r) => r.join(" ")).join("\\n");
    onChange(serialized);
  };

  return (
    <Field>
      <FieldLabel>Ключ ответа (матрица)*</FieldLabel>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full border-collapse">
          <tbody>
            <tr>
              <td className="border border-border bg-muted p-2 text-center" />
              {Array.from({ length: cols }, (_, j) => (
                <td
                  key={j}
                  className="border border-border bg-muted p-2 text-center text-sm font-semibold"
                >
                  {j + 1}
                </td>
              ))}
            </tr>
            {Array.from({ length: rows }, (_, i) => (
              <tr key={i}>
                <td className="w-12 border border-border bg-muted p-2 text-center text-sm font-semibold">
                  {i + 1}
                </td>
                {Array.from({ length: cols }, (_, j) => (
                  <td key={j} className="border border-border p-0">
                    <input
                      type="text"
                      className="h-10 w-full border-0 px-2 text-center focus:outline-none focus:ring-2 focus:ring-primary"
                      value={values[i]?.[j] ?? ""}
                      onChange={(e) => handleCellChange(i, j, e.target.value)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Field>
  );
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / k ** i).toFixed(1)} ${sizes[i]}`;
}
