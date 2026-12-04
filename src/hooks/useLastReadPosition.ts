import {
  ProgressRepository,
  type ReadingPosition,
} from "@/entities/reading-progress/api/ProgressRepository";
import { useLingui } from "@lingui/react/macro";
import { useQuery } from "@tanstack/react-query";
import { useSurahs } from "./useSurahs";

export const LAST_READ_POSITION_QUERY_KEY = ["last-read-position"] as const;

export function useLastReadPosition() {
  const { i18n, t } = useLingui();
  const isAr = i18n.locale === "ar";
  const { data: surahs } = useSurahs();

  const { data: lastRead = null, isLoading } = useQuery<ReadingPosition | null>(
    {
      queryKey: LAST_READ_POSITION_QUERY_KEY,
      queryFn: () => new ProgressRepository().getLastReadPosition(),
      staleTime: 0,
      refetchOnMount: true,
    },
  );

  // Find surah name for the page
  const foundSurah =
    lastRead && surahs
      ? surahs.find((s) => {
          const [start, end] = s.pages_range.split("-").map(Number);
          return lastRead.page_number >= start && lastRead.page_number <= end;
        })
      : null;

  const surahName = foundSurah
    ? isAr
      ? foundSurah.name_arabic
      : foundSurah.name_simple
    : t`The Noble Quran`;

  return { lastRead, surahName, isLoading };
}
