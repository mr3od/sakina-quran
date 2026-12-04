import React from "react";
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from "@tanstack/react-query";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react-native";
import { ContinueReadingCard } from "@/components/home/ContinueReadingCard";
import { PageReaderScreen } from "@/features/quran-reader/ui/PageReaderScreen";
import {
  LAST_READ_POSITION_QUERY_KEY,
  useLastReadPosition,
} from "../useLastReadPosition";
import { useUpdateReadingProgress } from "../useUpdateReadingProgress";

const mockKvMemory = new Map<string, string>();
let mockSetItemImpl: ((key: string, value: string) => Promise<void>) | null =
  null;
let mockLocalSearchParams: { number?: string } = { number: "1" };
let mockSurahsState: {
  data: {
    id: number;
    name_simple: string;
    name_arabic: string;
    pages_range: string;
  }[] | undefined;
  isLoading: boolean;
} = {
  data: [
    {
      id: 1,
      name_simple: "Al-Fatihah",
      name_arabic: "الفاتحة",
      pages_range: "1-1",
    },
    {
      id: 2,
      name_simple: "Al-Baqarah",
      name_arabic: "البقرة",
      pages_range: "2-49",
    },
  ],
  isLoading: false,
};

jest.mock("expo-sqlite/kv-store", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockKvMemory.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      if (mockSetItemImpl) {
        return mockSetItemImpl(key, value);
      }
      mockKvMemory.set(key, value);
    }),
    removeItem: jest.fn(async (key: string) => {
      mockKvMemory.delete(key);
    }),
  },
}));

jest.mock("@/hooks/useSurahs", () => ({
  useSurahs: () => mockSurahsState,
}));

jest.mock("@/features/quran-reader/app/usePageData", () => ({
  usePageAyahs: () => ({
    data: { ayahs: [{ sura_number: 2, ayah_number: 1 }], meta: { juz_number: 1 } },
  }),
  usePrefetchPageAyahs: () => jest.fn(),
}));

jest.mock("@/features/quran-reader/ui/PagePage", () => ({
  PagePage: () => null,
}));

jest.mock("@/features/quran-reader/ui/PagePager", () => ({
  PagePager: () => null,
}));

jest.mock("@/components/layout/SettingsDrawer", () => ({
  SettingsDrawer: () => null,
}));

jest.mock("react-native-reanimated", () => ({
  __esModule: true,
  default: {
    View: "View",
  },
  useSharedValue: (initialValue: unknown) => ({
    get: () => initialValue,
    set: jest.fn(),
  }),
  useAnimatedStyle: () => ({}),
  withTiming: (toValue: unknown) => toValue,
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("expo-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
  useRouter: () => ({ back: jest.fn(), setParams: jest.fn() }),
  useLocalSearchParams: () => mockLocalSearchParams,
}));

jest.mock("@expo/vector-icons", () => ({
  Ionicons: () => null,
}));

jest.mock("uniwind", () => ({
  useCSSVariable: () => "#000000",
}));

i18n.load("en", {});
i18n.activate("en");

function createProductionLikeClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60 * 5,
        gcTime: 1000 * 60 * 30,
        retry: 0,
        refetchOnWindowFocus: false,
        refetchOnMount: false,
        refetchOnReconnect: false,
      },
      mutations: {
        // Mirror src/contexts/QueryProvider.tsx so hooks cannot rely on retry:false defaults
        retry: 1,
      },
    },
  });
}

function createWrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <I18nProvider i18n={i18n}>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </I18nProvider>
    );
  };
}

describe("useLastReadPosition & useUpdateReadingProgress", () => {
  beforeEach(() => {
    mockKvMemory.clear();
    mockSetItemImpl = null;
    mockLocalSearchParams = { number: "1" };
    mockSurahsState = {
      data: [
        {
          id: 1,
          name_simple: "Al-Fatihah",
          name_arabic: "الفاتحة",
          pages_range: "1-1",
        },
        {
          id: 2,
          name_simple: "Al-Baqarah",
          name_arabic: "البقرة",
          pages_range: "2-49",
        },
      ],
      isLoading: false,
    };
    onlineManager.setOnline(true);
    jest.clearAllMocks();
  });

  it("updates mounted ContinueReadingCard from PageReaderScreen navigation", async () => {
    const client = createProductionLikeClient();
    const Wrapper = createWrapper(client);

    const { rerender } = render(
      <Wrapper>
        <ContinueReadingCard />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Start reading from page 1/i)).toBeTruthy();
    });

    mockLocalSearchParams = { number: "5" };
    rerender(
      <Wrapper>
        <ContinueReadingCard />
        <PageReaderScreen />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(mockKvMemory.get("last_read_page")).toBe("5");
      expect(
        screen.getByLabelText(/Continue reading Al-Baqarah, page 5/i),
      ).toBeTruthy();
    });

    mockLocalSearchParams = { number: "12" };
    rerender(
      <Wrapper>
        <ContinueReadingCard />
        <PageReaderScreen />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(mockKvMemory.get("last_read_page")).toBe("12");
      expect(
        screen.getByLabelText(/Continue reading Al-Baqarah, page 12/i),
      ).toBeTruthy();
    });
  });

  it("does not overwrite saved progress when PageReaderScreen receives invalid or missing params", async () => {
    mockKvMemory.set("last_read_page", "25");
    mockLocalSearchParams = { number: "not-a-page" };
    const client = createProductionLikeClient();
    const Wrapper = createWrapper(client);

    render(
      <Wrapper>
        <ContinueReadingCard />
        <PageReaderScreen />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(
        screen.getByLabelText(/Continue reading Al-Baqarah, page 25/i),
      ).toBeTruthy();
    });
    expect(mockKvMemory.get("last_read_page")).toBe("25");
  });

  it("serializes rapid swipes and ignores failed earlier write without delayed retry", async () => {
    mockKvMemory.set("last_read_page", "5");
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

    let releaseFirstWrite!: () => void;
    const firstWriteBlocked = new Promise<void>((resolve) => {
      releaseFirstWrite = resolve;
    });

    let callCount = 0;
    mockSetItemImpl = async (key: string, value: string) => {
      callCount += 1;
      if (callCount === 1) {
        await firstWriteBlocked;
        throw new Error("transient write failure");
      }
      mockKvMemory.set(key, value);
    };

    const client = createProductionLikeClient();
    const Wrapper = createWrapper(client);

    const { result } = renderHook(
      () => ({
        read: useLastReadPosition(),
        update: useUpdateReadingProgress(),
      }),
      { wrapper: Wrapper },
    );

    await waitFor(() => {
      expect(result.current.read.lastRead).toEqual({ page_number: 5 });
    });

    await act(async () => {
      result.current.update.mutate(6);
      result.current.update.mutate(7);
    });

    await act(async () => {
      releaseFirstWrite();
    });

    await waitFor(() => {
      expect(mockKvMemory.get("last_read_page")).toBe("7");
      expect(result.current.read.lastRead).toEqual({ page_number: 7 });
    });

    // Failed write (page 6) must not retry because retry: false overrides QueryProvider
    expect(callCount).toBe(2);
    warnSpy.mockRestore();
  });

  it("clears uncached optimistic entry on error when previous was undefined", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    mockSetItemImpl = async () => {
      throw new Error("disk full");
    };

    const client = createProductionLikeClient();
    const Wrapper = createWrapper(client);

    const { result } = renderHook(() => useUpdateReadingProgress(), {
      wrapper: Wrapper,
    });

    await act(async () => {
      result.current.mutate(10);
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(client.getQueryData(LAST_READ_POSITION_QUERY_KEY)).toBeUndefined();
    expect(mockKvMemory.get("last_read_page")).toBeUndefined();
    warnSpy.mockRestore();
  });

  it("reads and writes local storage while offline", async () => {
    onlineManager.setOnline(false);
    mockKvMemory.set("last_read_page", "14");

    const client = createProductionLikeClient();
    const Wrapper = createWrapper(client);

    const { result } = renderHook(
      () => ({
        read: useLastReadPosition(),
        update: useUpdateReadingProgress(),
      }),
      { wrapper: Wrapper },
    );

    await waitFor(() => {
      expect(result.current.read.isLoading).toBe(false);
      expect(result.current.read.lastRead).toEqual({ page_number: 14 });
    });

    await act(async () => {
      result.current.update.mutate(18);
    });

    await waitFor(() => {
      expect(mockKvMemory.get("last_read_page")).toBe("18");
      expect(result.current.read.lastRead).toEqual({ page_number: 18 });
    });
  });

  it("keeps isLoading true while surahs are still loading for a saved page", async () => {
    mockKvMemory.set("last_read_page", "5");
    mockSurahsState = { data: undefined, isLoading: true };

    const client = createProductionLikeClient();
    const Wrapper = createWrapper(client);

    const { result } = renderHook(() => useLastReadPosition(), {
      wrapper: Wrapper,
    });

    await waitFor(() => {
      expect(result.current.lastRead).toEqual({ page_number: 5 });
    });
    expect(result.current.isLoading).toBe(true);
  });
});
