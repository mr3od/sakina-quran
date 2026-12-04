import {
  ProgressRepository,
  type ReadingPosition,
} from "@/entities/reading-progress/api/ProgressRepository";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LAST_READ_POSITION_QUERY_KEY } from "./useLastReadPosition";

export function useUpdateReadingProgress() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (pageNumber: number) =>
      new ProgressRepository().updateLastReadPosition(pageNumber),

    onMutate: async (pageNumber: number) => {
      await queryClient.cancelQueries({
        queryKey: LAST_READ_POSITION_QUERY_KEY,
      });

      const previous = queryClient.getQueryData<ReadingPosition | null>(
        LAST_READ_POSITION_QUERY_KEY,
      );

      queryClient.setQueryData<ReadingPosition | null>(
        LAST_READ_POSITION_QUERY_KEY,
        { page_number: pageNumber },
      );

      return { previous };
    },

    onError: (error, _pageNumber, context) => {
      if (context !== undefined) {
        queryClient.setQueryData(
          LAST_READ_POSITION_QUERY_KEY,
          context.previous,
        );
      }
      console.warn("Failed to update reading progress:", error);
    },

    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: LAST_READ_POSITION_QUERY_KEY,
      });
    },
  });
}
