import {
  ProgressRepository,
  type ReadingPosition,
} from "@/entities/reading-progress/api/ProgressRepository";
import type { Surah } from "@/types/quran.types";
import { useLingui } from "@lingui/react/macro";
import { useQuery } from "@tanstack/react-query";
import { useSurahs } from "./useSurahs";

export const LAST_READ_POSITION_QUERY_KEY = ["last-read-position"] as const;

const progressRepo = new ProgressRepository();

function findSurahForPage(
  surahs: Surah[] | undefined,
  pageNumber: number | undefined,
): Surah | null {
  if (!surahs || pageNumber === undefined) return null;

  return (
    surahs.find((surah) => {
      const [startStr, endStr] = surah.pages_range.split("-");
      const start = Number.parseInt(startStr ?? "", 10);
      const end = Number.parseInt(endStr ?? "", 10);
      return (
        Number.isFinite(start) &&
        Number.isFinite(end) &&
        pageNumber >= start &&
        pageNumber <= end
      );
    }) ?? null
  );
}

export function useLastReadPosition() {
  const { i18n, t } = useLingui();
  const isAr = i18n.locale === "ar";
  const { data: surahs, isLoading: isSurahsLoading } = useSurahs();

  const { data: lastRead = null, isLoading: isProgressLoading } =
    useQuery<ReadingPosition | null>({
      queryKey: LAST_READ_POSITION_QUERY_KEY,
      queryFn: () => progressRepo.getLastReadPosition(),
      staleTime: 0,
      refetchOnMount: true,
      networkMode: "always",
    });

  const foundSurah = findSurahForPage(surahs, lastRead?.page_number);

  const surahName = foundSurah
    ? isAr
      ? foundSurah.name_arabic
      : foundSurah.name_simple
    : t`The Noble Quran`;

  const isLoading = isProgressLoading || (Boolean(lastRead) && isSurahsLoading);

  return { lastRead, surahName, isLoading };
}
