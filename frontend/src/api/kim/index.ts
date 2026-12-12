import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import apiClient, { adminClient } from "@/lib/axios";

type Participant = {
  name: string;
  lastName: string;
  patronymic: string;
  school: string;
  schoolClassName: string;
  locality: string;
};

export type GetKimRequest = Participant & {
  kimId: number;
};

export type KimTaskResult = {
  id: number | null;
  number: number | null;
  answer: string | null;
  key: string | null;
  score: number | null;
};

export type KimResult = Participant & {
  userId: number;
  createdAt: string;
  result: number;
  metadata: {
    primaryScore: number | null;
    secondaryScore: number | null;
    tasks: KimTaskResult[] | null;
  } | null;
};

export type GetAllKimsUnit = {
  id: number;
  creatorId: number;
  creator: string;
  name: string;
  description: string;
  createdAt: string;
};

export type GetAllKimsResponse = {
  kims: GetAllKimsUnit[];
};

export type CreateResult = {
  kimId: number;
  userId: number;
  result: number;
  metaData: {
    answers: string;
  };
};

export type User = {
  id: number;
  login?: string;
  userFirstName: string;
  userName: string;
  contacts: {
    phone: string;
    email: string;
    fio: string;
  };
  role: string;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
};

export type s3 = {
  url: string;
  name: string;
};

export type KimTask = {
  id: number;
  text: string;
  fileS3Keys: s3[];
  number: number;
  key: string;
  table?: {
    rows: number;
    columns: number;
  };
  score: number;
  answer: string;
};

export type GetKimResponse = {
  id: number;
  creatorId: number;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  unlockCode: string;
  tasksForKim: KimTask[];
  userId: number;
  base64_images: string[];
  realMode: boolean;
};

export function useGetKim(getKimRequest: GetKimRequest) {
  return useQuery({
    queryFn: async () =>
      await apiClient.post<GetKimResponse>("kim/get", getKimRequest),
    queryKey: [
      `kim/get/${getKimRequest.kimId}`,
    ],
  });
}

export function useGetAllKims() {
  return useQuery({
    queryFn: async () =>
      (await apiClient.get<GetAllKimsResponse>("kim/getAll")).data,
    queryKey: ["kim/getAll"],
  });
}

export async function getKimResults(kimId: number, signal?: AbortSignal) {
  const { data } = await adminClient.get<{ results: KimResult[] }>(
    "kim/getResults",
    { params: { kimId }, signal },
  );
  return data.results;
}

export function useGetKimResults(kimId: number) {
  return useQuery({
    queryKey: ["kim/getResults", kimId],
    queryFn: ({ signal }) => getKimResults(kimId, signal),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}

export function useCreateResult(result: CreateResult) {
  return useMutation({
    mutationFn: async () => await apiClient.post("kim/createResult", result),
    mutationKey: ["kimId", result.kimId, result.userId],
  });
}

export type CreateTaskResponse = {
  taskId: number;
};

export type GetAllTasksItem = {
  id: number;
  creatorId: number;
  number: number | null;
  key: string;
  table: { rows: number; columns: number } | null;
  text: string;
  editorJson: string;
  fileS3Keys: s3[];
};

export function useCreateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await adminClient.post<CreateTaskResponse>(
        "tasks/createTask",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );
      return response.data;
    },
      onSuccess: async (data: CreateTaskResponse) => {
            await queryClient.invalidateQueries({
                queryKey: ["tasks/getAllTasks"]
            })
      }
  });
}

export function useGetAllTasks() {
  return useQuery({
    queryFn: async () =>
      (await adminClient.get<GetAllTasksItem[]>("tasks/getAllTasks")).data,
    queryKey: ["tasks/getAllTasks"],
  });
}

export function useUpdateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (formData: FormData) => {
      await adminClient.put("tasks/updateTask", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    },
    onSuccess: async () => {
          await queryClient.invalidateQueries({
              queryKey: ["tasks/getAllTasks"]
          })
      }
  });
}

export function useDeleteTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (taskId: number) => {
      await adminClient.delete("tasks/deleteTask", { data: { taskId } });
    },
      onSuccess: async () => {
          await queryClient.invalidateQueries({
              queryKey: ["tasks/getAllTasks"]
          })
      }
  });
}

export function useCreateKim() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      name: string;
      description: string;
      unlockCode: string;
      realMode: boolean;
      tasks: number[];
    }) => {
      await adminClient.post("kim/create", data);
    },
      onSuccess: async () => {
          await queryClient.invalidateQueries({
              queryKey: ["kim/getAll"]
          })
      }
  });
}
