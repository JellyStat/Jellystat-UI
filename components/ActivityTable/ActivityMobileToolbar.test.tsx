import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";

import type { LibrariesWithStats } from "@/lib/models/librariesWithStats";
import FilterItem from "../DataTableFilters/FilterItem";
import { ActivityMobileToolbar, type SortStatus } from "./ActivityMobileToolbar";

// The app's own i18n setup loads its strings on demand, which never settles here
jest.mock("@/lib/i18n", () => {
  const i18n = jest.requireActual("i18next");
  i18n.use(jest.requireActual("react-i18next").initReactI18next).init({
    lng: "en-US",
    defaultNS: "common",
    resources: { "en-US": { common: jest.requireActual("../../public/locales/en-US/common.json") } },
    interpolation: { escapeValue: false },
  });
  return { __esModule: true, default: i18n };
});

const libraries = [
  { id: "1", name: "Movies" },
  { id: "2", name: "Shows" },
] as LibrariesWithStats[];

const onPanelApply = jest.fn();
const onLibraryChange = jest.fn();

function Harness({ initial = [], initialLibraries = [] }: { initial?: FilterItem[]; initialLibraries?: string[] }) {
  const [filters, setFilters] = useState(initial);
  const [libraryIds, setLibraryIds] = useState(initialLibraries);
  const [sort, setSort] = useState<SortStatus>({ columnAccessor: "dateCreated", direction: "desc" });
  return (
    <ActivityMobileToolbar
      filters={filters}
      onFilterChange={(key, value) =>
        setFilters((prev) => [...prev.filter((f) => f.key !== key), ...(value ? [value] : [])])
      }
      onPanelApply={(next) => {
        onPanelApply(next);
        setFilters((prev) => [...prev.filter((f) => f.key === "fullName"), ...next]);
      }}
      onClearAll={() => {
        setFilters([]);
        setLibraryIds([]);
      }}
      libraries={libraries}
      libraryIds={libraryIds}
      onLibraryChange={(ids) => {
        onLibraryChange(ids);
        setLibraryIds(ids);
      }}
      sortStatus={sort}
      sortOptions={[
        { value: "dateCreated", label: "Date Created" },
        { value: "userName", label: "User" },
      ]}
      onSortChange={setSort}
    />
  );
}

const openFilters = () => {
  fireEvent.click(screen.getByRole("button", { name: /^Filter \(/ }));
  return within(screen.getByRole("dialog"));
};
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });
const apply = () => fireEvent.click(screen.getByRole("button", { name: "Apply" }));

beforeEach(() => {
  onPanelApply.mockClear();
  onLibraryChange.mockClear();
});

describe("ActivityMobileToolbar", () => {
  it("changes nothing until Apply is pressed", () => {
    render(<Harness />);
    const sheet = openFilters();
    type(sheet.getByRole("textbox", { name: "User", hidden: true }), "alex ");
    expect(onPanelApply).not.toHaveBeenCalled();
    apply();
    expect(onPanelApply).toHaveBeenCalledTimes(1);
    expect(onPanelApply).toHaveBeenCalledWith([new FilterItem("userName", "alex")]);
    expect(screen.getByText("alex")).toBeInTheDocument();
  });

  it("drops the changes when closed without applying", () => {
    render(<Harness initial={[new FilterItem("userName", "alex")]} />);
    fireEvent.click(openFilters().getByRole("button", { name: "Clear" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onPanelApply).not.toHaveBeenCalled();
    expect(screen.getByText("alex")).toBeInTheDocument();
  });

  it("clears everything except the title search", () => {
    render(
      <Harness initial={[new FilterItem("fullName", "scooby"), new FilterItem("userName", "alex")]} initialLibraries={["1"]} />,
    );
    fireEvent.click(openFilters().getByRole("button", { name: "Clear" }));
    apply();
    expect(onPanelApply).toHaveBeenCalledWith([]);
    expect(onLibraryChange).toHaveBeenCalledWith([]);
    expect(screen.getByRole("textbox")).toHaveValue("scooby");
  });

  it("filters transcodes through directPlay and takes playback time in seconds", () => {
    render(<Harness />);
    const sheet = openFilters();
    fireEvent.click(sheet.getByRole("tab", { name: "Transcode" }));
    // Plays comes first, then playback time
    type(sheet.getAllByLabelText("Min")[1], "600");
    apply();
    expect(onPanelApply).toHaveBeenCalledWith([
      new FilterItem("directPlay", false),
      new FilterItem("playDuration", { min: 600, max: null }),
    ]);
  });

  it("applies a date range picked in the calendar", () => {
    render(<Harness />);
    const sheet = openFilters();
    const day = (n: number) => sheet.getByText(String(n), { selector: "td:not([data-outside]) button" });
    fireEvent.click(day(10));
    fireEvent.click(day(20));
    apply();
    const [item] = onPanelApply.mock.calls[0][0] as FilterItem[];
    expect(item.key).toBe("dateCreated");
    expect((item.value as Date[]).map((d) => d.getDate())).toEqual([10, 20]);
  });

  it("treats every library selected as no library filter", () => {
    render(<Harness initialLibraries={["1"]} />);
    fireEvent.click(openFilters().getByRole("checkbox", { name: "Shows", hidden: true }));
    apply();
    expect(onLibraryChange).toHaveBeenCalledWith([]);
  });

  it("shows active filters as pills that can be removed", () => {
    render(
      <Harness
        initial={[
          new FilterItem("fullName", "scooby"),
          new FilterItem("userName", "alex"),
          new FilterItem("playCount", 5),
        ]}
      />,
    );
    expect(screen.getByRole("button", { name: "Filter (2)" })).toBeInTheDocument();
    expect(screen.getByText("Plays 5")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear: User" }));
    expect(screen.queryByText("alex")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue("scooby");
  });

  it("changes the sort column", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Sort: Date Created" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "User" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByRole("button", { name: "Sort: User" })).toBeInTheDocument();
  });
});
