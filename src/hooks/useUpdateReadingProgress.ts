import {
  ProgressRepository,
  type ReadingPosition,
} from "@/entities/reading-progress/api/ProgressRepository";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LAST_READ_POSITION_QUERY_KEY } from "./useLastReadPosition";

const LAST_READ_POSITION_MUTATION_KEY = ["update-last-read-position"] as const;
const progressRepo = new ProgressRepository();

export function useUpdateReadingProgress() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: LAST_READ_POSITION_MUTATION_KEY,
    scope: { id: "last-read-position" },
    retry: false,
    networkMode: "always",
    mutationFn: (pageNumber: number) =>
      progressRepo.updateLastReadPosition(pageNumber),

    onMutate: async (pageNumber: number) => {
      await queryClient.cancelQueries({
        queryKey: LAST_READ_POSITION_QUERY_KEY,
      });

      const previous = queryClient.getQueryData<ReadingPosition | null>(
        LAST_READ_POSITION_QUERY_KEY,
      );
      const hadCachedValue = previous !== undefined;

      queryClient.setQueryData<ReadingPosition | null>(
        LAST_READ_POSITION_QUERY_KEY,
        { page_number: pageNumber },
      );

      return { previous, hadCachedValue };
    },

    onError: (error, pageNumber, context) => {
      console.warn("Failed to update reading progress:", error);

      const latest = queryClient.getQueryData<ReadingPosition | null>(
        LAST_READ_POSITION_QUERY_KEY,
      );
      if (latest?.page_number !== pageNumber) {
        return;
      }

      if (context?.hadCachedValue) {
        queryClient.setQueryData(
          LAST_READ_POSITION_QUERY_KEY,
          context.previous,
        );
      } else {
        queryClient.removeQueries({
          queryKey: LAST_READ_POSITION_QUERY_KEY,
          exact: true,
        });
      }
    },
  });
}
