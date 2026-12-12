'use client';

import * as React from 'react';

import {
  FloatingMedia as FloatingMediaPrimitive,
  FloatingMediaStore,
  ImagePlugin,
  useFloatingMediaValue,
  useImagePreviewValue,
} from '@platejs/media/react';
import { cva } from 'class-variance-authority';
import { Link, Trash2Icon } from 'lucide-react';
import { KEYS, type WithRequiredKey } from 'platejs';
import {
  ElementProvider,
  useEditorRef,
  useEditorSelector,
  useElement,
  useFocusedLast,
  useReadOnly,
  useRemoveNodeButton,
  useSelected,
} from 'platejs/react';

import { Button, buttonVariants } from '@/components/ui/button';
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';

import { CaptionButton } from './caption';

const inputVariants = cva(
  'flex h-[28px] w-full rounded-md border-none bg-transparent px-1.5 py-1 text-base placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-transparent md:text-sm'
);

export function ImageToolbar() {
  const editor = useEditorRef();
  const isFocusedLast = useFocusedLast();
  const isPreviewOpen = useImagePreviewValue('isOpen', editor.id);
  const image = useEditorSelector((editor) => {
    const node = editor.api.isCollapsed() && editor.api.block()?.[0];
    return node && node.type === KEYS.img ? node : null;
  }, []);

  if (!image || !isFocusedLast || isPreviewOpen) return null;

  return (
    <ElementProvider element={image} key={String(image.id)}>
      <div
        className="flex items-center border-l pl-1 sm:ml-auto"
        role="group"
        aria-label="Изображение"
      >
        <MediaActions plugin={ImagePlugin} />
      </div>
    </ElementProvider>
  );
}

export function MediaToolbar({
  children,
  plugin,
}: {
  children: React.ReactNode;
  plugin: WithRequiredKey;
}) {
  const editor = useEditorRef();
  const readOnly = useReadOnly();
  const selected = useSelected();
  const isFocusedLast = useFocusedLast();
  const selectionCollapsed = useEditorSelector(
    (editor) => !editor.api.isExpanded(),
    []
  );
  const isImagePreviewOpen = useImagePreviewValue('isOpen', editor.id);
  const open =
    isFocusedLast &&
    !readOnly &&
    selected &&
    selectionCollapsed &&
    !isImagePreviewOpen;

  return (
    <Popover open={open} modal={false}>
      <PopoverAnchor>{children}</PopoverAnchor>

      <PopoverContent
        className="w-auto max-w-[calc(100vw-1rem)] p-1"
        side="top"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <MediaActions plugin={plugin} />
      </PopoverContent>
    </Popover>
  );
}

function MediaActions({ plugin }: { plugin: WithRequiredKey }) {
  const isEditing = useFloatingMediaValue('isEditing');
  const element = useElement();
  const { props: buttonProps } = useRemoveNodeButton({ element });
  const isImage = plugin.key === KEYS.img;
  const removeLabel = isImage ? 'Удалить изображение' : 'Удалить';

  React.useEffect(() => () => FloatingMediaStore.actions.reset(), []);

  if (isEditing) {
    return (
      <div className="flex h-8 w-[min(330px,calc(100vw-5rem))] items-center gap-1 pl-2">
        <Link className="size-4 shrink-0 text-muted-foreground" />
        <FloatingMediaPrimitive.UrlInput
          aria-label={isImage ? 'Ссылка на изображение' : 'Ссылка'}
          className={inputVariants()}
          placeholder="Вставьте ссылку"
          options={{ plugin }}
          autoFocus
        />
      </div>
    );
  }

  return (
    <div className="flex items-center">
      <CaptionButton size="sm" variant="ghost">
        Подпись
      </CaptionButton>
      <FloatingMediaPrimitive.EditButton
        aria-label="Изменить ссылку"
        title="Изменить ссылку"
        className={buttonVariants({ size: 'sm', variant: 'ghost' })}
      >
        <Link className="sm:hidden" />
        <span className="hidden sm:inline">Изменить ссылку</span>
      </FloatingMediaPrimitive.EditButton>
      <Separator orientation="vertical" className="mx-1 h-6" />
      <Button
        size="icon-sm"
        variant="ghost"
        {...buttonProps}
        aria-label={removeLabel}
        title={removeLabel}
      >
        <Trash2Icon />
      </Button>
    </div>
  );
}
