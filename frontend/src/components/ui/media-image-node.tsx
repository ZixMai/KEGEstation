'use client';

import * as React from 'react';

import type { TImageElement } from 'platejs';
import type { PlateElementProps } from 'platejs/react';

import { useDraggable } from '@platejs/dnd';
import { Image, useMediaState } from '@platejs/media/react';
import { ResizableProvider, useResizableValue } from '@platejs/resizable';
import { PlateElement, withHOC } from 'platejs/react';

import { selectTextAfterImage } from '@/components/editor/plugins/task-images';
import { taskImageSrc } from '@/lib/task-markup';
import { cn } from '@/lib/utils';

import { Caption, CaptionTextarea } from './caption';
import {
  mediaResizeHandleVariants,
  Resizable,
  ResizeHandle,
} from './resize-handle';

export const ImageElement = withHOC(
  ResizableProvider,
  function ImageElement(props: PlateElementProps<TImageElement>) {
    const { align = 'center', focused, readOnly, selected } = useMediaState();
    const width = useResizableValue('width');
    const { editor, element } = props;
    const naturalSize = element.width == null && width === '100%';

    const { isDragging, handleRef } = useDraggable({ element });

    return (
      <PlateElement {...props} className="py-2.5">
        <figure className="group relative m-0" contentEditable={false}>
          <Resizable
            align={align}
            className={naturalSize ? 'w-fit!' : undefined}
            options={{
              align,
              readOnly,
            }}
          >
            <ResizeHandle
              className={mediaResizeHandleVariants({ direction: 'left' })}
              options={{ direction: 'left' }}
            />
            <Image
              ref={handleRef}
              src={taskImageSrc(element.url)}
              className={cn(
                'mx-auto block h-auto max-w-full cursor-pointer rounded-sm',
                naturalSize ? 'w-auto' : 'w-full',
                focused && selected && 'ring-2 ring-ring ring-offset-2',
                isDragging && 'opacity-50'
              )}
              alt={props.attributes.alt as string | undefined}
            />
            <ResizeHandle
              className={mediaResizeHandleVariants({
                direction: 'right',
              })}
              options={{ direction: 'right' }}
            />
          </Resizable>

          <Caption
            className="min-w-[min(100%,16rem)]"
            style={{ width }}
            align={align}
          >
            <CaptionTextarea
              readOnly={readOnly}
              className="rounded-md px-2 py-1 text-sm leading-6 text-muted-foreground focus:bg-muted focus:ring-1 focus:ring-ring"
              onFocus={(event) => {
                event.currentTarget.scrollIntoView({ block: 'nearest' });
              }}
              onKeyDown={(event) => {
                if (
                  event.key !== 'Enter' ||
                  event.shiftKey ||
                  event.nativeEvent.isComposing
                ) return;
                const path = editor.api.findPath(element);
                if (!path) return;
                event.preventDefault();
                event.stopPropagation();
                selectTextAfterImage(editor, path);
                editor.tf.focus();
              }}
              aria-label="Подпись к изображению"
              placeholder="Подпись к изображению"
            />
          </Caption>
        </figure>

        {props.children}
      </PlateElement>
    );
  }
);
