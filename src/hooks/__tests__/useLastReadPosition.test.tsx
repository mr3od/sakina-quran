import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { act, render, screen, waitFor } from "@testing-library/react-native";
import { ContinueReadingCard } from "@/components/home/ContinueReadingCard";
import { useUpdateReadingProgress } from "../useUpdateReadingProgress";

const mockKvMemory = new Map<string, string>();
let mockSetItemError: Error | null = null;

jest.mock("expo-sqlite/kv-store", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockKvMemory.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      if (mockSetItemError) throw mockSetItemError;
      mockKvMemory.set(key, value);
    }),
    removeItem: jest.fn(async (key: string) => {
      mockKvMemory.delete(key);
    }),
  },
}));

jest.mock("@/hooks/useSurahs", () => ({
  useSurahs: () => ({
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
  }),
}));

jest.mock("expo-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock("@expo/vector-icons", () => ({
  Ionicons: () => null,
}));

jest.mock("uniwind", () => ({
  useCSSVariable: () => "#000000",
}));

i18n.load("en", {});
i18n.activate("en");

function ReaderHarness({ page }: { page: number }) {
  const { mutate } = useUpdateReadingProgress();
  React.useEffect(() => {
    mutate(page);
  }, [page, mutate]);
  return null;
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

describe("useLastReadPosition & ContinueReadingCard", () => {
  beforeEach(() => {
    mockKvMemory.clear();
    mockSetItemError = null;
    jest.clearAllMocks();
  });

  it("updates mounted ContinueReadingCard when reading progress changes", async () => {
    const client = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    const Wrapper = createWrapper(client);

    const { rerender } = render(
      <Wrapper>
        <ContinueReadingCard />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Start reading from page 1/i)).toBeTruthy();
    });

    // Keep ContinueReadingCard mounted (as in Android Stack/Tabs) while reader opens page 5
    rerender(
      <Wrapper>
        <ContinueReadingCard />
        <ReaderHarness page={5} />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(mockKvMemory.get("last_read_page")).toBe("5");
      expect(
        screen.getByLabelText(/Continue reading Al-Baqarah, page 5/i),
      ).toBeTruthy();
    });

    // Simulate swiping to page 12
    rerender(
      <Wrapper>
        <ContinueReadingCard />
        <ReaderHarness page={12} />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(mockKvMemory.get("last_read_page")).toBe("12");
      expect(
        screen.getByLabelText(/Continue reading Al-Baqarah, page 12/i),
      ).toBeTruthy();
    });
  });

  it("restores saved page on fresh mount", async () => {
    mockKvMemory.set("last_read_page", "25");
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const Wrapper = createWrapper(client);

    render(
      <Wrapper>
        <ContinueReadingCard />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(
        screen.getByLabelText(/Continue reading Al-Baqarah, page 25/i),
      ).toBeTruthy();
    });
  });

  it("rolls back optimistic update if KVStore write fails", async () => {
    mockKvMemory.set("last_read_page", "5");
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

    const client = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    const Wrapper = createWrapper(client);

    const { rerender } = render(
      <Wrapper>
        <ContinueReadingCard />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(
        screen.getByLabelText(/Continue reading Al-Baqarah, page 5/i),
      ).toBeTruthy();
    });

    mockSetItemError = new Error("disk full");

    await act(async () => {
      rerender(
        <Wrapper>
          <ContinueReadingCard />
          <ReaderHarness page={10} />
        </Wrapper>,
      );
    });

    await waitFor(() => {
      expect(mockKvMemory.get("last_read_page")).toBe("5");
      expect(
        screen.getByLabelText(/Continue reading Al-Baqarah, page 5/i),
      ).toBeTruthy();
    });

    warnSpy.mockRestore();
  });
});
