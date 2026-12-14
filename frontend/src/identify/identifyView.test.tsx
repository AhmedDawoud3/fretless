import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "../App";
import { playSequence, playSteps } from "../audio";
import { type Reading, useMicrophone } from "../listen";
import { fullNeck, stubApi } from "../testApi";

vi.mock("../audio", () => ({
  playSteps: vi.fn(),
  playSequence: vi.fn(() => ({ stop: vi.fn(), done: Promise.resolve() })),
}));
vi.mock("../listen", async (original) => ({
  ...(await original<typeof import("../listen")>()),
  useMicrophone: vi.fn(),
}));

type Mic = ReturnType<typeof useMicrophone>;
let mic: Mic;
let now = 0;
const SILENT: Reading = { state: "silent" };
const steady = (steps: number): Reading => ({
  state: "steady",
  steps,
  frequency: 440,
  clarity: 0.95,
});

beforeEach(() => {
  now = 0;
  mic = { status: "idle", reading: SILENT, start: vi.fn(), stop: vi.fn() };
  vi.mocked(useMicrophone).mockImplementation(() => mic);
  vi.spyOn(performance, "now").mockImplementation(() => now);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.mocked(playSteps).mockClear();
  vi.mocked(playSequence).mockClear();
});

const positionX = (pos: number) => 230 + 1200 * (1 - 2 ** (-pos / 24));

function clickSpot(svg: HTMLElement, position: number) {
  svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1620, height: 480 }) as DOMRect;
  fireEvent.pointerDown(svg, { clientX: positionX(position), clientY: 175 });
}

async function openIdentify() {
  const fetchMock = stubApi(fullNeck);
  render(<App />);
  await screen.findByRole("button", { name: /Free play/ });
  fireEvent.click(screen.getByRole("button", { name: "Identify" }));
  await screen.findByText(/add at least 3 distinct notes/i);
  return fetchMock;
}

test("switches between Explore and Identify modes cleanly", async () => {
  await openIdentify();
  expect(screen.queryByRole("button", { name: /Free play/ })).toBeNull();
  expect(screen.getByRole("button", { name: "Listen on Oud" })).toBeDefined();

  fireEvent.click(screen.getByRole("button", { name: "Explore" }));
  expect(await screen.findByRole("button", { name: /Free play/ })).toBeDefined();
});

test("clicking 3 notes identifies scales, toggles spots/chips, and switches category filter", async () => {
  const fetchMock = await openIdentify();
  const svg = screen.getByRole("img", { name: /oud/i });

  clickSpot(svg, 0); // C
  expect(await screen.findByRole("button", { name: "Remove C" })).toBeDefined();
  expect(screen.getByText(/1 of 3 notes/)).toBeDefined();

  clickSpot(svg, 4); // D
  expect(screen.getByText(/2 of 3 notes/)).toBeDefined();

  clickSpot(svg, 7); // Ed
  expect(await screen.findByText(/Rast on C/)).toBeDefined();
  expect(screen.getByText(/Dorian on D/)).toBeDefined();

  const identifyCalls = () =>
    fetchMock.mock.calls.filter(([url]) => url === "/api/scales/identify");
  expect(identifyCalls()).toHaveLength(1);

  // Switch filter to Western -> re-queries with category: "western"
  fireEvent.click(screen.getByRole("button", { name: "Western" }));
  await waitFor(() => expect(identifyCalls()).toHaveLength(2));
  const lastBody = JSON.parse(String(identifyCalls()[1]?.[1]?.body ?? "{}"));
  expect(lastBody.category).toBe("western");
  expect(screen.queryByText(/Rast on C/)).toBeNull();
  expect(screen.getByText(/Dorian on D/)).toBeDefined();

  // Remove a chip drops below 3 notes and clears matches
  fireEvent.click(screen.getByRole("button", { name: "Remove C" }));
  await waitFor(() => expect(screen.queryByText(/Dorian on D/)).toBeNull());
  expect(screen.getByText(/2 of 3 notes/)).toBeDefined();

  // Toggle D off by clicking the same neck spot
  clickSpot(svg, 4);
  expect(screen.getByText(/1 of 3 notes/)).toBeDefined();
});

test("clicking a match previews its scale on the neck, Hear scale plays it, and Open in Explore switches mode", async () => {
  const fetchMock = await openIdentify();
  const svg = screen.getByRole("img", { name: /oud/i });

  clickSpot(svg, 0); // C
  clickSpot(svg, 2); // C# (outside Rast)
  clickSpot(svg, 4); // D
  clickSpot(svg, 7); // Ed

  const rastCard = await screen.findByRole("button", { name: /Rast on C/ });
  fireEvent.click(rastCard);

  // Preview lights full scale on the neck and marks C# as outside
  expect(rastCard.getAttribute("aria-pressed")).toBe("true");
  expect(within(svg).getByText("C♯ 1")).toBeDefined();
  const outsideMarkers = svg.querySelectorAll(".marker-outside");
  expect(outsideMarkers.length).toBeGreaterThan(0);

  // Clicking again clears the preview
  fireEvent.click(rastCard);
  expect(rastCard.getAttribute("aria-pressed")).toBe("false");
  expect(svg.querySelectorAll(".marker-outside").length).toBe(0);

  // Hear scale plays the match's playback sequence
  const hearButtons = screen.getAllByRole("button", { name: "Hear scale" });
  const firstHear = hearButtons[0];
  expect(firstHear).toBeDefined();
  if (firstHear) fireEvent.click(firstHear);
  expect(playSequence).toHaveBeenCalledTimes(1);

  // Open in Explore switches back and fetches the maqam scale
  fireEvent.click(screen.getByRole("button", { name: "Open in Explore" }));
  await waitFor(() =>
    expect(
      fetchMock.mock.calls.some(([url]) => url === "/api/maqamat/rast/scale?root=0&tuning=cc"),
    ).toBe(true),
  );
  expect(await screen.findByRole("button", { name: /Free play/ })).toBeDefined();
});

test("live microphone capture adds held notes and shows mic errors", async () => {
  const fetchMock = stubApi(fullNeck);
  const view = render(<App />);
  await screen.findByRole("button", { name: /Free play/ });
  fireEvent.click(screen.getByRole("button", { name: "Identify" }));

  // Switch mock mic to listening
  mic = { ...mic, status: "listening", reading: SILENT };
  view.rerender(<App />);
  expect(screen.getByText(/Listening/)).toBeDefined();

  const captureNote = (steps: number, startMs: number) => {
    now = startMs;
    mic = { ...mic, reading: steady(steps) };
    view.rerender(<App />);
    now = startMs + 200;
    mic = { ...mic, reading: steady(steps) };
    view.rerender(<App />);
  };

  captureNote(96, 100); // C
  captureNote(100, 500); // D
  captureNote(103, 900); // Ed

  expect(await screen.findByText(/Rast on C/)).toBeDefined();
  const identifyCall = fetchMock.mock.calls.find(([url]) => url === "/api/scales/identify");
  const payload = JSON.parse(String(identifyCall?.[1]?.body ?? "{}"));
  expect(payload.ordered).toBe(true);
  expect(payload.pitches).toEqual([96, 100, 103]);

  // Denied mic surfaces alert
  mic = { ...mic, status: "denied", reading: SILENT };
  view.rerender(<App />);
  expect(screen.getByRole("alert")).toBeDefined();
});
