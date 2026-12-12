'use client';

import * as React from 'react';

import { PlaceholderPlugin, UploadErrorCode } from '@platejs/media/react';
import { usePluginOption } from 'platejs/react';
import { toast } from 'sonner';

export function MediaUploadToast() {
  useUploadErrorToast();

  return null;
}

const useUploadErrorToast = () => {
  const uploadError = usePluginOption(PlaceholderPlugin, 'error');

  React.useEffect(() => {
    if (!uploadError) return;

    const { code, data } = uploadError;
    const names = data.files.map((file) => file.name).join(', ');

    switch (code) {
      case UploadErrorCode.INVALID_FILE_SIZE: {
        toast.error(`Недопустимый размер файла (${names}).`);

        break;
      }
      case UploadErrorCode.INVALID_FILE_TYPE: {
        toast.error(`Формат файла не поддерживается (${names}).`);

        break;
      }
      case UploadErrorCode.TOO_LARGE: {
        const limit = data.maxFileSize.replace(/(KB|MB|GB|B)$/i, (unit) =>
          ` ${({ KB: 'КБ', MB: 'МБ', GB: 'ГБ', B: 'Б' })[unit.toUpperCase()]}`
        );
        toast.error(`Размер файла (${names}) превышает ${limit}.`);

        break;
      }
      case UploadErrorCode.TOO_LESS_FILES: {
        toast.error(`Минимальное количество файлов — ${data.minFileCount}.`);

        break;
      }
      case UploadErrorCode.TOO_MANY_FILES: {
        toast.error(`Максимальное количество файлов — ${data.maxFileCount}.`);

        break;
      }
    }
  }, [uploadError]);
};
